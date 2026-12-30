/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Regression guards for #642 backup data protection (P1-1, P1-2, P1-3, P2-5):
// - growth-state.v1 and localSentences (growth-journal.v1) overwrite confirmation
// - per-store malformed-value rejection on local import & cloud restore
// - ft:practice-data-imported dispatch after successful cloud restore

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PRACTICE_DATA_IMPORTED_EVENT,
  hasLocalPracticeData,
  importPracticeSnapshotAtomic,
  validatePracticeImportPayload
} from './practiceBackupLocalIo.js';
import {
  PRACTICE_BACKUP_STORE_KEYS,
  isPracticeBackupStoreEmpty,
  isPracticeBackupWhitelistCompletelyEmpty,
  parsePracticeBackupCloudSnapshotClient,
  serializePracticeBackupCloudSnapshot,
  serializePracticeBackupSnapshot
} from './practiceBackupSnapshot.js';
import {
  enablePracticeBackupOptIn,
  maybeRestorePracticeBackupOnBoot,
  pullAndMergePracticeBackup
} from './practiceBackupSync.js';
import { LOCAL_SENTENCE_STORAGE_KEY } from '../localSentence/localSentencePolicy.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from '../customRitual/customRitualStore.js';
import { GROWTH_STATE_STORAGE_KEY } from '../growthState/growthStateStore.js';
import { GROWTH_JOURNEY_FOCUS_STAGE_KEY } from '../growthJourneyStage.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    dump: () => JSON.stringify([...map.entries()].sort())
  };
}

function emptyLocalSnapshot() {
  return serializePracticeBackupSnapshot(memStorage());
}

function emptyCloudSnapshot() {
  return serializePracticeBackupCloudSnapshot(memStorage());
}

describe('P1-1: growth-state.v1 emptiness & overwrite confirmation guard', () => {
  it('treats non-empty growth-state.v1 goals as local data requiring overwrite confirmation', () => {
    const withGoal = memStorage({
      [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({
        v: 1,
        goalsConsentAt: 1700000000000,
        goals: [{ id: 'g1', text: 'Sit daily', status: 'active', createdAt: 1700000000000 }],
        derivedSuppress: { adaptation: false }
      })
    });
    assert.equal(isPracticeBackupStoreEmpty(withGoal, GROWTH_STATE_STORAGE_KEY), false);
    assert.equal(isPracticeBackupWhitelistCompletelyEmpty(withGoal), false);
    assert.equal(hasLocalPracticeData(withGoal), true);
    assert.equal(hasLocalPracticeData(withGoal, emptyLocalSnapshot()), true);

    const emptyGoals = memStorage({
      [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({
        v: 1,
        goalsConsentAt: null,
        goals: [],
        derivedSuppress: { adaptation: false }
      })
    });
    assert.equal(isPracticeBackupStoreEmpty(emptyGoals, GROWTH_STATE_STORAGE_KEY), true);
    assert.equal(hasLocalPracticeData(emptyGoals, emptyLocalSnapshot()), false);
  });

  it('has a non-empty detection branch for every PRACTICE_BACKUP_STORE_KEYS entry', () => {
    const nonEmptySamples = {
      'focus-tiger.journey-log.v1': JSON.stringify({ entries: [{ id: '1' }] }),
      'focus-tiger.practice-days.v1': JSON.stringify({ days: ['2026-12-26'] }),
      'focus-tiger.milestone-glow.v1': JSON.stringify({ records: [{ id: 'm1' }] }),
      'focus-tiger.entitlement-ownership.v1': JSON.stringify({ owned: { a: true } }),
      'focus-tiger.ritual-completions.v1': JSON.stringify({ entries: [{ id: 'r1' }] }),
      'focus-tiger.mustard-seed-seal.v1': JSON.stringify({ revealed: true }),
      'focus-tiger.presence-signals.v1': JSON.stringify({ entries: [{ at: '2026-12-26' }] }),
      'focus-tiger.presence-freetext-l3-consent.v1': 'granted',
      'focus-tiger.reflections.v1': JSON.stringify([{ text: 'calm' }]),
      'focus-tiger.locale.v1': 'en',
      'focus-tiger.reminder-preference.v1': JSON.stringify({ hour: 9, minute: 0 }),
      'focus-tiger.companion-mode.v1': 'gentle',
      'focus-tiger.ambient-pref.v1': JSON.stringify({ sound: 'rain' }),
      'focus-tiger.session-cues.v1': JSON.stringify({ chime: true }),
      'focus-tiger.system-tts-pref.v1': JSON.stringify({ enabled: true }),
      'focus-tiger.contemplative-archive-seals.v1': JSON.stringify({ revealedEntryIds: ['e1'] }),
      'focus-tiger.lotus-pond.v1': JSON.stringify({ lifetimeMinutes: 15 }),
      'focus-tiger.tip-jar.v1': JSON.stringify({ badgeIds: ['b1'] }),
      'focus-tiger.sanctuary-entitlement.v1': JSON.stringify({ unlocked: true }),
      'focus-tiger.focus-coins.v1': JSON.stringify({ balance: 10 }),
      'focus-tiger.focus-duration-pref.v1': JSON.stringify({ minutes: 25 }),
      'focus-tiger.intentions.v1': JSON.stringify([{ text: 'breathe' }]),
      'focus-tiger.quiet-together.v1': JSON.stringify({ enabled: true }),
      'focus-tiger.focus-circle.v1': JSON.stringify({ circleId: 'c1', memberId: 'm1' }),
      'focus-tiger.focus-circle-witness-responded.v1': JSON.stringify(['w1']),
      'focus-tiger.focus-circle-passive-share.v1': JSON.stringify({ sharePassiveMarks: true }),
      'focus-tiger.focus-circle-was-here-mark.v1': JSON.stringify({ dayKey: '2026-12-26' }),
      'focus-tiger.focus-circle-identity.v1': JSON.stringify({ nickname: 'Tiger' }),
      'focus-tiger.focus-circle-identity-hidden.v1': JSON.stringify({ hidden: true }),
      'focus-tiger.focus-essence.v1': JSON.stringify({ essenceTotal: 5 }),
      'focus-tiger.stable-prefs.v1': JSON.stringify({ focusAwaitingVote: true }),
      'focus-tiger.menu-favorites.v1': JSON.stringify({ itemIds: ['sit'] }),
      'focus-tiger.growth-state.v1': JSON.stringify({ goals: [{ id: 'g1', text: 'Sit' }] }),
      'focus-tiger.last-home-practice.v1': JSON.stringify({ kind: 'sit' }),
      'focus-tiger.in-app-notifications.v1': JSON.stringify({ items: [{ id: 'n1' }] }),
      'focus-tiger.custom-rituals.v1': JSON.stringify({ schemaVersion: 1, rituals: [{ id: 'c1' }] }),
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: JSON.stringify({ focusStage: 'begin' }),
      'focus-tiger.practice-imprint.v1': JSON.stringify({
        awardedIds: ['imprint-minutes-600'],
        revealedIds: ['imprint-minutes-600'],
        awardedAt: { 'imprint-minutes-600': '2026-12-01T08:00:00.000Z' }
      }),
      'focus-tiger.reflection-moments.v1': JSON.stringify({
        optInEnabled: false,
        observations: [],
        nextSeq: 1,
        moments: [{ id: 'confide-reflection-1', text: 'I realized a quiet walk helps me.', userConfirmed: true }],
        nextMomentSeq: 2
      }),
      'focus-tiger.quiet-moments.v1': JSON.stringify({ version: 1, enabled: true }),
      'focus-tiger.apple-focus.v1': JSON.stringify({ version: 1, enabled: true, mode: 'work' }),
      'focus-tiger.quiet-wisdom-collection.v1': JSON.stringify([
        { id: 'qw-1', text: 'I can pause and listen.', createdAt: '2026-12-29T08:00:00.000Z', aspect: '4:5' }
      ]),
      'focus-tiger.clarity-moments.v1': JSON.stringify([
        { id: 'cm-1', practiceType: 'sit', createdAt: '2026-12-30T08:00:00.000Z', beforeText: 'Busy', afterText: 'Calm' }
      ]),
      'focus-tiger.clarity-moments-prompt-pref.v1': JSON.stringify({ paused: false }),
      'focus-tiger.quiet-reflection.v1': JSON.stringify({
        weeks: { '2026-W53': { line: 'Steady week' } }
      }),
      'focus-tiger.daily-noticing.v1': JSON.stringify([
        { date: '2026-12-30', note: 'Morning light' }
      ]),
      'focus-tiger.quiet-room-desk-ornaments.v1': JSON.stringify({ teaCup: true }),
      'focus-tiger.work-end-preference.v1': JSON.stringify({ enabled: true, hour: 18, minute: 30 })
    };
    for (const key of PRACTICE_BACKUP_STORE_KEYS) {
      assert.ok(key in nonEmptySamples, `missing sample for whitelist key: ${key}`);
      const s = memStorage({ [key]: nonEmptySamples[key] });
      assert.equal(
        isPracticeBackupStoreEmpty(s, key),
        false,
        `expected ${key} to be detected as non-empty`
      );
    }
  });
});

describe('P1-2: localSentences (growth-journal.v1) overwrite confirmation guard', () => {
  it('requires overwrite confirmation when only journal entries exist and import carries localSentences', () => {
    const journalOnly = memStorage({
      [LOCAL_SENTENCE_STORAGE_KEY]: JSON.stringify({
        entries: [{ at: '2026-12-26T00:00:00.000Z', source: 'diary', text: 'Quiet morning' }]
      })
    });
    const importWithEmptyJournal = emptyLocalSnapshot();
    assert.equal(hasLocalPracticeData(journalOnly), true);
    assert.equal(hasLocalPracticeData(journalOnly, importWithEmptyJournal), true);

    const legacyWithoutJournal = { ...importWithEmptyJournal };
    delete legacyWithoutJournal.localSentences;
    assert.equal(hasLocalPracticeData(journalOnly, legacyWithoutJournal), false);

    const emptyJournal = memStorage({
      [LOCAL_SENTENCE_STORAGE_KEY]: JSON.stringify({ entries: [] })
    });
    assert.equal(hasLocalPracticeData(emptyJournal, importWithEmptyJournal), false);
  });
});

describe('P1-3: malformed per-store values rejected on local import & cloud restore', () => {
  it('rejects malformed store shapes and localSentences in validatePracticeImportPayload', () => {
    const malformedCases = [
      ['custom-rituals string', (s) => { s.stores[CUSTOM_RITUAL_STORAGE_KEY] = 'garbage'; }],
      ['custom-rituals schema too high', (s) => { s.stores[CUSTOM_RITUAL_STORAGE_KEY] = { schemaVersion: 99, rituals: [] }; }],
      ['custom-rituals rituals non-array', (s) => { s.stores[CUSTOM_RITUAL_STORAGE_KEY] = { schemaVersion: 1, rituals: 'bad' }; }],
      ['localSentences entries string', (s) => { s.localSentences = { entries: 'garbage' }; }],
      ['localSentences string', (s) => { s.localSentences = 'garbage'; }],
      ['journey-log string', (s) => { s.stores['focus-tiger.journey-log.v1'] = 'garbage'; }],
      ['journey-log entries non-array', (s) => { s.stores['focus-tiger.journey-log.v1'] = { entries: 'bad' }; }],
      ['reflections string', (s) => { s.stores['focus-tiger.reflections.v1'] = 'garbage'; }],
      ['intentions string', (s) => { s.stores['focus-tiger.intentions.v1'] = 'garbage'; }],
      ['practice-days string', (s) => { s.stores['focus-tiger.practice-days.v1'] = 'garbage'; }],
      ['growth-state string', (s) => { s.stores[GROWTH_STATE_STORAGE_KEY] = 'garbage'; }],
      ['menu-favorites string', (s) => { s.stores['focus-tiger.menu-favorites.v1'] = 'garbage'; }],
      ['locale non-string', (s) => { s.stores['focus-tiger.locale.v1'] = { lang: 'en' }; }]
    ];

    for (const [label, mutate] of malformedCases) {
      const snap = emptyLocalSnapshot();
      mutate(snap);
      const res = validatePracticeImportPayload(JSON.stringify(snap));
      assert.equal(res.ok, false, `expected reject for ${label}`);
      assert.equal(res.messageKey, 'LOCAL_DATA_IMPORT_ERR_FORMAT', `expected format key for ${label}`);
    }
  });

  it('rejects malformed store in direct importPracticeSnapshotAtomic and preserves pre-import data', async () => {
    const existing = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({ entries: [{ id: 'keep-1', minutes: 10 }] }),
      [CUSTOM_RITUAL_STORAGE_KEY]: JSON.stringify({ schemaVersion: 1, rituals: [{ id: 'r1' }] }),
      [LOCAL_SENTENCE_STORAGE_KEY]: JSON.stringify({
        entries: [{ at: '2026-12-26T00:00:00.000Z', source: 'diary', text: 'Keep me' }]
      })
    });
    const before = existing.dump();

    const badStoreSnap = emptyLocalSnapshot();
    badStoreSnap.stores['focus-tiger.journey-log.v1'] = 'garbage';
    const r1 = await importPracticeSnapshotAtomic(existing, badStoreSnap);
    assert.equal(r1.ok, false);
    assert.match(r1.reason, /^invalid_store:/);
    assert.equal(existing.dump(), before);

    const badJournalSnap = emptyLocalSnapshot();
    badJournalSnap.localSentences = { entries: 'garbage' };
    const r2 = await importPracticeSnapshotAtomic(existing, badJournalSnap);
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, 'invalid_local_sentences');
    assert.equal(existing.dump(), before);
  });

  it('rejects malformed cloud journey-log and leaves local data untouched on pullAndMergePracticeBackup', async () => {
    const badCloud = emptyCloudSnapshot();
    badCloud.stores['focus-tiger.journey-log.v1'] = 'garbage';
    const parsed = parsePracticeBackupCloudSnapshotClient(badCloud);
    assert.equal(parsed.ok, false);
    assert.equal(parsed.reason, 'invalid_store:focus-tiger.journey-log.v1');

    const storage = memStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({ entries: [{ id: 'local-1', minutes: 15 }] })
    });
    enablePracticeBackupOptIn(storage, { email: 'u@example.com', deviceToken: 'tok-1' });
    const beforeLog = storage.getItem('focus-tiger.journey-log.v1');

    const res = await pullAndMergePracticeBackup({
      storage,
      postJson: async () => ({ snapshot: badCloud })
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'invalid_store:focus-tiger.journey-log.v1');
    assert.equal(storage.getItem('focus-tiger.journey-log.v1'), beforeLog);
  });
});

describe('P2-5: cloud restore dispatches ft:practice-data-imported when writes occur', () => {
  it('dispatches ft:practice-data-imported on pullAndMergePracticeBackup when data is restored', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, { email: 'u@example.com', deviceToken: 'tok-2' });

    const cloudSnap = emptyCloudSnapshot();
    cloudSnap.stores['focus-tiger.practice-days.v1'] = { days: ['2026-12-26'] };
    cloudSnap.stores['focus-tiger.lotus-pond.v1'] = { lifetimeMinutes: 25 };

    const target = new EventTarget();
    let count = 0;
    target.addEventListener(PRACTICE_DATA_IMPORTED_EVENT, () => {
      count += 1;
    });

    const res = await pullAndMergePracticeBackup({
      storage,
      eventTarget: target,
      postJson: async () => ({ snapshot: cloudSnap })
    });
    assert.equal(res.ok, true);
    assert.equal(count, 1);
  });

  it('dispatches ft:practice-data-imported on maybeRestorePracticeBackupOnBoot when data is restored', async () => {
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, { email: 'u@example.com', deviceToken: 'tok-3' });

    const cloudSnap = emptyCloudSnapshot();
    cloudSnap.stores['focus-tiger.practice-days.v1'] = { days: ['2026-12-26'] };

    const target = new EventTarget();
    let count = 0;
    target.addEventListener(PRACTICE_DATA_IMPORTED_EVENT, () => {
      count += 1;
    });

    const res = await maybeRestorePracticeBackupOnBoot({
      storage,
      eventTarget: target,
      postJson: async () => ({ snapshot: cloudSnap })
    });
    assert.equal(res.ok, true);
    assert.equal(count, 1);
  });
});
