/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 10-X: quota / no-op write failures must not drop just-written ledger rows.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SESSION_DURATION_OFFER_STORAGE_KEY,
  beginCoPracticeTimedSession,
  clearSessionDurationOfferRecords,
  completeCoPracticeTimedSession,
  countCoPracticeBJoinDaySketches,
  endCoPracticeTimedSessionActive,
  readSessionDurationOfferRows
} from './coPracticeSessionJoinLedger.js';
import {
  INVITE_OUTCOME_STORAGE_KEY,
  clearInviteOutcomeRecords,
  readInviteOutcomeRecords,
  recordInviteOutcome
} from './inviteOutcomeStore.js';
import {
  DAILY_NOTICING_STORAGE_KEY,
  readDailyNoticingForDate,
  readDailyNoticingHistory,
  writeDailyNoticingDayRecord
} from './dailyNoticing/dailyNoticingMemory.js';
import {
  readJourneyLogExtended,
  syncJourneyPracticeMemories
} from './journeyPracticeMemory.js';
import { PRACTICE_BASELINE_SOURCE_IDS } from './practiceAggregate.js';

function createStorage() {
  const data = new Map();
  const storage = {
    failWrite: false,
    getItem(k) {
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      if (storage.failWrite) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      data.set(k, String(v));
    },
    removeItem(k) {
      data.delete(k);
    }
  };
  return storage;
}

function withLocalStorage(storage, run) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage
  });
  try {
    run();
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
}

describe('Wave 10-X ledger / memory quota boundaries', () => {
  it('co-practice: completion that failed to persist survives and is not reported as saved', () => {
    const storage = createStorage();
    withLocalStorage(storage, () => {
      clearSessionDurationOfferRecords();
      clearInviteOutcomeRecords();
      const id = beginCoPracticeTimedSession({ offeredDefaultMinutes: 25 });
      recordInviteOutcome('away', 'accepted', Date.now(), undefined, id);
      storage.failWrite = true;
      assert.equal(
        completeCoPracticeTimedSession({ actualCompletedMinutes: 25 }),
        false
      );
      assert.equal(readSessionDurationOfferRows()[0].actualCompletedMinutes, 25);
      assert.equal(countCoPracticeBJoinDaySketches(), 1);
      storage.failWrite = false;
      const id2 = beginCoPracticeTimedSession({ offeredDefaultMinutes: 25 });
      assert.equal(
        completeCoPracticeTimedSession({ actualCompletedMinutes: 25 }),
        true
      );
      const persisted = JSON.parse(
        storage.getItem(SESSION_DURATION_OFFER_STORAGE_KEY)
      );
      assert.deepEqual(
        persisted.map((row) => [row.sessionId, row.actualCompletedMinutes]),
        [
          [id, 25],
          [id2, 25]
        ]
      );
    });
  });

  it('co-practice: session opened while writes fail can still be completed later', () => {
    const storage = createStorage();
    withLocalStorage(storage, () => {
      clearSessionDurationOfferRecords();
      storage.failWrite = true;
      const id = beginCoPracticeTimedSession({ offeredDefaultMinutes: 15 });
      storage.failWrite = false;
      assert.equal(
        completeCoPracticeTimedSession({ actualCompletedMinutes: 15 }),
        true
      );
      const rows = readSessionDurationOfferRows();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].sessionId, id);
      assert.equal(rows[0].actualCompletedMinutes, 15);
      endCoPracticeTimedSessionActive();
    });
  });

  it('co-practice / invite: failed forget reports false instead of success', () => {
    const storage = createStorage();
    withLocalStorage(storage, () => {
      clearSessionDurationOfferRecords();
      clearInviteOutcomeRecords();
      beginCoPracticeTimedSession({ offeredDefaultMinutes: 20 });
      endCoPracticeTimedSessionActive();
      recordInviteOutcome('away', 'accepted', 1);
      storage.failWrite = true;
      assert.equal(clearSessionDurationOfferRecords(), false);
      assert.equal(clearInviteOutcomeRecords(), false);
      storage.failWrite = false;
      assert.equal(clearSessionDurationOfferRecords(), true);
      assert.equal(clearInviteOutcomeRecords(), true);
    });
  });

  it('invite outcomes: record that failed to persist is kept and saved by the next successful record', () => {
    const storage = createStorage();
    withLocalStorage(storage, () => {
      clearInviteOutcomeRecords();
      recordInviteOutcome('away', 'accepted', 1);
      storage.failWrite = true;
      assert.equal(recordInviteOutcome('extend', 'accepted', 2), false);
      storage.failWrite = false;
      assert.equal(recordInviteOutcome('long-sit', 'dismissed', 3), true);
      assert.deepEqual(
        JSON.parse(storage.getItem(INVITE_OUTCOME_STORAGE_KEY)).map(
          (row) => row.ts
        ),
        [1, 2, 3]
      );
      assert.deepEqual(
        readInviteOutcomeRecords().map((row) => row.ts),
        [1, 2, 3]
      );
    });
  });

  it('daily noticing: day record that failed to persist is kept for the next day write', () => {
    const storage = createStorage();
    writeDailyNoticingDayRecord(storage, {
      dateKey: '2026-12-17',
      promptIds: ['a']
    });
    storage.failWrite = true;
    writeDailyNoticingDayRecord(storage, {
      dateKey: '2026-12-18',
      promptIds: ['b']
    });
    assert.deepEqual(readDailyNoticingForDate(storage, '2026-12-18'), {
      dateKey: '2026-12-18',
      promptIds: ['b']
    });
    storage.failWrite = false;
    writeDailyNoticingDayRecord(storage, {
      dateKey: '2026-12-19',
      promptIds: ['c']
    });
    assert.deepEqual(
      JSON.parse(storage.getItem(DAILY_NOTICING_STORAGE_KEY)).map(
        (row) => row.dateKey
      ),
      ['2026-12-17', '2026-12-18', '2026-12-19']
    );
    assert.equal(readDailyNoticingHistory(storage).length, 3);
  });

  it('journey memories: sourcesSeen lost to a failed write is kept for the next sync', () => {
    const storage = createStorage();
    const [first, second] = PRACTICE_BASELINE_SOURCE_IDS;
    const deps = (keys) => ({
      practiceDaysStore: { getPracticedDateKeys: () => keys },
      lotusPondStore: { getLifetimeMinutes: () => 0 }
    });
    syncJourneyPracticeMemories(storage, {
      sourceId: first,
      ...deps(['2026-12-17']),
      now: () => new Date('2026-12-17T10:00:00')
    });
    storage.failWrite = true;
    syncJourneyPracticeMemories(storage, {
      sourceId: second,
      ...deps(['2026-12-17', '2026-12-18']),
      now: () => new Date('2026-12-18T10:00:00')
    });
    assert.deepEqual(readJourneyLogExtended(storage).sourcesSeen, [
      first,
      second
    ]);
    storage.failWrite = false;
    syncJourneyPracticeMemories(storage, {
      sourceId: first,
      ...deps(['2026-12-17', '2026-12-18', '2026-12-19']),
      now: () => new Date('2026-12-19T10:00:00')
    });
    const state = readJourneyLogExtended(storage);
    assert.deepEqual(state.sourcesSeen, [first, second]);
    assert.ok(state.memories.some((m) => m.id === 'practice-variety'));
  });
});
