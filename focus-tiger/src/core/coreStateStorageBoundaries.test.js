/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FocusSession } from './FocusSession.js';
import {
  LOTUS_POND_STORAGE_KEY,
  LotusPondStore
} from './LotusPondStore.js';
import {
  DAILY_COMPLETION_STORAGE_KEY,
  DailyCompletionStore
} from './DailyCompletionStore.js';
import {
  FOCUS_SESSION_END_STORAGE_KEY,
  FocusSessionEndStore
} from './FocusSessionEndStore.js';
import {
  FOCUS_ESSENCE_STORAGE_KEY,
  FocusEssenceStore
} from './FocusEssenceStore.js';
import {
  DAILY_WISDOM_STORAGE_KEY,
  DailyWisdomStore
} from './DailyWisdomStore.js';
import {
  GROWTH_JOURNAL_MAX_ENTRIES,
  GROWTH_JOURNAL_STORAGE_KEY,
  appendGrowthJournalEntry,
  readGrowthJournalState
} from './growthJournal/growthJournalStore.js';
import {
  GROWTH_STATE_STORAGE_KEY,
  addAuthorizedGrowthGoal,
  grantGrowthGoalsConsent,
  normalizeGrowthStatePersisted,
  writeGrowthStatePersisted
} from './growthState/growthStateStore.js';
import { readGrowthStateV1 } from './growthState/growthStateV1.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  readGrowthJourneyFocusStage,
  writeGrowthJourneyFocusStage
} from './growthJourneyStage.js';

function createFailingWriteStorage(seed = {}, failWrites = false) {
  const values = new Map(Object.entries(seed));
  let shouldFailWrite = failWrites;
  let shouldFailRead = false;
  return {
    getItem(key) {
      if (shouldFailRead) throw new Error('SecurityError');
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      if (shouldFailWrite) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
    setFailWrite(flag) {
      shouldFailWrite = flag;
    },
    setFailRead(flag) {
      shouldFailRead = flag;
    },
    _values: values
  };
}

describe('FocusSession timer and constructor boundaries', () => {
  it('sanitizes invalid constructor targetMinutes instead of poisoning focusLevel with NaN', () => {
    for (const bad of [NaN, 0, -10, Infinity, -Infinity, 'not-a-number']) {
      const session = new FocusSession(/** @type {any} */ (bad));
      assert.equal(session.targetMinutes, 25);
      let t = 1000;
      session.start({ now: () => t });
      t += 60_000;
      assert.ok(Number.isFinite(session.getFocusLevel()));
      assert.equal(session.resolveTimedAwardMinutes(), 25);
      const ext = session.extendTargetMinutes(5);
      assert.equal(ext.applied, true);
      assert.equal(ext.minutes, 30);
    }
  });

  it('does not inflate elapsed time when wall-clock steps backwards during pause', () => {
    let t = 1_000_000;
    const session = new FocusSession(25);
    session.start({ now: () => t });

    t += 5 * 60_000; // 5 min elapsed
    session.pause();
    assert.equal(session.getElapsedSeconds(), 300);

    // Wall clock steps backwards 10 minutes while paused (NTP / clock correction)
    t -= 10 * 60_000;
    session.resume();

    // Must not become negative pausedAccumulatedMs or jump ahead to completion
    assert.equal(session.pausedAccumulatedMs, 0);
    assert.equal(session.hasReachedTarget(), false);
    assert.equal(session.getElapsedSeconds(), 0);

    // Normal forward progress resumes cleanly
    t += 15 * 60_000; // back to startedAt + 10 min
    assert.equal(session.getElapsedSeconds(), 600);
    assert.equal(session.hasReachedTarget(), false);
  });

  it('handles sleep forward jump cleanly while paused vs running and guards non-finite clock', () => {
    let t = 1_000_000;
    const session = new FocusSession(10);
    session.start({ now: () => t });
    t += 2 * 60_000;
    session.pause();

    // 12 hours sleep while paused
    t += 12 * 60 * 60_000;
    session.resume();
    assert.equal(session.getElapsedSeconds(), 120);
    assert.equal(session.hasReachedTarget(), false);

    // 12 hours sleep while running: clamps focusLevel to 1 and award to targetMinutes
    t += 12 * 60 * 60_000;
    assert.equal(session.getFocusLevel(), 1);
    assert.equal(session.hasReachedTarget(), true);
    assert.equal(session.resolveTimedAwardMinutes(), 10);

    // Non-finite clock never returns NaN
    t = NaN;
    assert.equal(session.getElapsedSeconds(), 0);
  });
});

describe('Storage QuotaExceededError and corruption resilience', () => {
  it('LotusPondStore preserves in-memory minutes on QuotaExceededError and ignores corrupted JSON/arrays', () => {
    const storage = createFailingWriteStorage({
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify({ lifetimeMinutes: 100 })
    });
    const store = new LotusPondStore({
      storage,
      now: () => new Date(2026, 11, 18, 10, 0, 0)
    });
    assert.equal(store.getLifetimeMinutes(), 100);

    storage.setFailWrite(true);
    const res = store.addMinutes(25);
    assert.equal(res.nextMinutes, 125);
    // Subsequent reads and writes must NOT revert to stale storage (100)
    assert.equal(store.getLifetimeMinutes(), 125);
    assert.equal(store.addMinutes(15).nextMinutes, 140);
    assert.equal(store.getLifetimeMinutes(), 140);

    // Corrupted JSON/array in storage does not wipe memory once reload is called
    storage.setFailWrite(false);
    storage._values.set(LOTUS_POND_STORAGE_KEY, '[]');
    store.reloadFromStorage();
    assert.equal(store.getLifetimeMinutes(), 140);

    storage._values.set(LOTUS_POND_STORAGE_KEY, '{broken');
    store.reloadFromStorage();
    assert.equal(store.getLifetimeMinutes(), 140);

    // Non-finite / negative deltas are no-ops
    assert.equal(store.addMinutes(NaN).nextMinutes, 140);
    assert.equal(store.addMinutes(Infinity).nextMinutes, 140);
    assert.equal(store.addMinutes(-5).nextMinutes, 140);
  });

  it('DailyCompletionStore preserves runtime completions on QuotaExceededError and resets cleanly across midnight', () => {
    let now = new Date(2026, 11, 18, 23, 55, 0);
    const storage = createFailingWriteStorage({}, true);
    const store = new DailyCompletionStore({ storage, now: () => now });

    assert.ok(store.recordCompletion(20));
    store.markCelebratedToday();
    assert.equal(store.hasCompletedToday(), true);
    assert.equal(store.hasCelebratedToday(), true);
    assert.equal(store.getTodayTotalMinutes(), 20);

    // Cross midnight even while storage writes still fail
    now = new Date(2026, 11, 19, 0, 5, 0);
    assert.equal(store.hasCompletedToday(), false);
    assert.equal(store.hasCelebratedToday(), false);
    assert.equal(store.getTodayTotalMinutes(), 0);
  });

  it('FocusSessionEndStore preserves runtime timestamp on QuotaExceededError and ignores invalid persisted values', () => {
    const storage = createFailingWriteStorage(
      { [FOCUS_SESSION_END_STORAGE_KEY]: JSON.stringify({ lastEndedAt: -99 }) },
      false
    );
    const store = new FocusSessionEndStore({ storage });
    assert.equal(store.getLastEndedAt(), null);

    storage.setFailWrite(true);
    store.recordSessionEnded(1_700_000_000_000);
    assert.equal(store.getLastEndedAt(), 1_700_000_000_000);
  });

  it('FocusEssenceStore guards Infinity points and preserves essenceTotal across midnight under storage errors', () => {
    let now = new Date(2026, 11, 18, 23, 50, 0);
    const storage = createFailingWriteStorage();
    const store = new FocusEssenceStore({ storage, now: () => now });

    store.commitGrant({ points: 15 });
    store.commitGrant({ points: Infinity });
    store.commitGrant({ points: NaN });
    assert.equal(store.getTotal(), 15);

    // Simulate QuotaExceededError on next grant, then midnight rollover
    storage.setFailWrite(true);
    store.commitGrant({ points: 10 });
    assert.equal(store.getTotal(), 25);

    now = new Date(2026, 11, 19, 0, 10, 0);
    assert.equal(store.getTotal(), 25);

    // Simulate corrupted storage + SecurityError on next day rollover
    storage.setFailWrite(false);
    storage.setFailRead(true);
    now = new Date(2026, 11, 20, 0, 10, 0);
    assert.equal(store.getTotal(), 25);
  });

  it('DailyWisdomStore preserves same-day quote lock under QuotaExceededError and ignores array payload', () => {
    const storage = createFailingWriteStorage(
      { [DAILY_WISDOM_STORAGE_KEY]: '[]' },
      true
    );
    const store = new DailyWisdomStore({ storage });
    const pool = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }];
    const first = store.resolveQuoteId('2026-12-18', pool);
    assert.ok(first);
    assert.equal(store.resolveQuoteId('2026-12-18', pool), first);
  });

  it('growthJournalStore trims past 200 entries, handles QuotaExceededError, and guards invalid Date', () => {
    const storage = createFailingWriteStorage();
    for (let i = 0; i < GROWTH_JOURNAL_MAX_ENTRIES + 15; i++) {
      const r = appendGrowthJournalEntry(storage, {
        text: `entry-${i}`,
        source: 'diary',
        at: new Date('invalid')
      });
      assert.equal(r.ok, true);
    }
    const state = readGrowthJournalState(storage);
    assert.equal(state.entries.length, GROWTH_JOURNAL_MAX_ENTRIES);
    assert.equal(state.entries[0].text, 'entry-15');
    assert.equal(
      state.entries[state.entries.length - 1].text,
      `entry-${GROWTH_JOURNAL_MAX_ENTRIES + 14}`
    );

    // QuotaExceededError returns persist-failed without corrupting existing 200 entries
    storage.setFailWrite(true);
    const failed = appendGrowthJournalEntry(storage, { text: 'overflow-entry' });
    assert.deepEqual(failed, { ok: false, reason: 'persist-failed' });
    assert.equal(readGrowthJournalState(storage).entries.length, GROWTH_JOURNAL_MAX_ENTRIES);
    assert.ok(storage._values.has(GROWTH_JOURNAL_STORAGE_KEY));
  });
});

describe('growthStateStore & readGrowthStateV1 boundaries and stage floor', () => {
  it('writeGrowthStatePersisted and addAuthorizedGrowthGoal accurately report QuotaExceededError', () => {
    const previous = globalThis.localStorage;
    const storage = createFailingWriteStorage();
    globalThis.localStorage = /** @type {any} */ (storage);
    try {
      assert.equal(grantGrowthGoalsConsent(), true);
      storage.setFailWrite(true);
      assert.equal(
        writeGrowthStatePersisted(normalizeGrowthStatePersisted(null)),
        false
      );
      const res = addAuthorizedGrowthGoal('Stay steady');
      assert.deepEqual(res, { ok: false, reason: 'persist-failed' });
    } finally {
      globalThis.localStorage = previous;
    }
  });

  it('readGrowthStateV1 guards Infinity/NaN minutes, invalid Date, and enforces persisted stage floor', () => {
    const storage = createFailingWriteStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'steady' }),
      [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({
        v: 1,
        goalsConsentAt: 1700000000000,
        goals: [
          {
            id: 'g1',
            text: 'Breathe',
            status: 'active',
            createdAt: Infinity
          }
        ],
        derivedSuppress: { adaptation: false }
      })
    });

    // Infinity minutes must NOT jump to 'integrated' or emit Infinity
    const infSnap = readGrowthStateV1({
      eligibleMinutes: Infinity,
      lifetimeMinutes: Infinity,
      storage,
      now: new Date('invalid')
    });
    assert.equal(infSnap.journey.eligibleMinutes, 0);
    assert.equal(infSnap.journey.lifetimeMinutes, 0);
    // Persisted floor 'steady' is honored even when eligibleMinutes is 0 and stageFloor omitted
    assert.equal(infSnap.journey.stageId, 'steady');
    assert.ok(!Number.isNaN(Date.parse(infSnap.generatedAt)));
    // Custom storage is honored for authorizedGoals and Infinity createdAt sanitized to 0
    assert.equal(infSnap.authorizedGoals.length, 1);
    assert.equal(infSnap.authorizedGoals[0].createdAt, 0);

    // Corrupted stageFloor string never regresses below computed stage
    const badFloorSnap = readGrowthStateV1({
      eligibleMinutes: 400,
      lifetimeMinutes: 400,
      stageFloor: 'invalid-stage-name',
      storage
    });
    assert.equal(badFloorSnap.journey.stageId, 'practice');
  });

  it('Your Focus writes stay independent of the persisted stage floor', () => {
    const storage = createFailingWriteStorage({
      [GROWTH_JOURNEY_STAGE_FLOOR_KEY]: JSON.stringify({ highestStage: 'integrated' })
    });
    assert.equal(writeGrowthJourneyFocusStage(storage, 'begin'), 'begin');
    assert.equal(readGrowthJourneyFocusStage(storage), 'begin');
    assert.equal(
      JSON.parse(storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY)).focusStage,
      'begin'
    );
  });
});
