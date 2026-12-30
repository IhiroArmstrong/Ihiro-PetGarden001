/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { MONETIZATION_FUNNEL_STORAGE_KEY } from './monetizationIntentFunnel.js';
import {
  buildMonetizationFunnelUploadPayload,
  flushMonetizationFunnelUpload,
  resetMonetizationFunnelUploadThrottleForTests
} from './monetizationFunnelUpload.js';
import { setMonetizationFunnelOptIn } from './monetizationFunnelOptIn.js';
import {
  FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
  consumeFreeLocalAiTrial
} from './freeLocalAiTrialCounter.js';
import { DailyCompletionStore } from './DailyCompletionStore.js';
import { PracticeDaysStore } from './PracticeDaysStore.js';
import { RetentionFunnelStore } from './RetentionTelemetry.js';
import { syncMonetizationFunnelLocalAiTrialUsage } from './monetizationFunnelSteps34Callsites.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

const storage = memoryStorage();
Object.defineProperty(globalThis, 'localStorage', {
  value: storage,
  configurable: true,
  writable: true
});

beforeEach(() => {
  for (const k of [
    MONETIZATION_FUNNEL_STORAGE_KEY,
    FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
    'focus-tiger.retention-funnel.v1',
    'focus-tiger.daily-completions.v1',
    'focus-tiger.practice-days.v1',
    'samatia.unrelated-test-key'
  ]) {
    storage.removeItem(k);
  }
});

function counts() {
  const raw = storage.getItem(MONETIZATION_FUNNEL_STORAGE_KEY);
  return raw ? JSON.parse(raw).counts : {};
}

function milestoneEvents() {
  const raw = storage.getItem(MONETIZATION_FUNNEL_STORAGE_KEY);
  const rows = raw ? JSON.parse(raw).events : [];
  return rows.filter((e) =>
    [
      'app_first_launch',
      'first_practice_complete',
      'local_ai_trial_used',
      'local_ai_trial_exhausted'
    ].includes(e.name)
  );
}

function launch() {
  new RetentionFunnelStore({ storage, track: () => {} }).noteAppOpen();
}

/** Simulate the Electron main process burning a trial via localStorage.setItem. */
function burnTrialLikeMainProcess() {
  const prev = JSON.parse(
    storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY) || '{"used":0,"optedIn":true}'
  );
  const used = Math.min(3, (prev.used || 0) + 1);
  globalThis.localStorage.setItem(
    FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
    JSON.stringify({ used, optedIn: true })
  );
}

describe('funnel steps 3-4 callsites (wired through RetentionFunnelStore.noteAppOpen)', () => {
  it('app_first_launch: recorded once across repeated launches', () => {
    launch();
    assert.equal(counts().app_first_launch, 1);
    launch();
    launch();
    assert.equal(counts().app_first_launch, 1);
    assert.equal(
      milestoneEvents().filter((e) => e.name === 'app_first_launch').length,
      1
    );
  });

  it('first_practice_complete: not before any practice, once across repeated completions', () => {
    launch();
    assert.equal(counts().first_practice_complete, undefined);
    const daily = new DailyCompletionStore({ storage });
    const days = new PracticeDaysStore({ storage });
    assert.equal(daily.recordCompletion(0), null);
    days.markToday(0);
    days.markToday();
    assert.equal(counts().first_practice_complete, undefined);
    assert.ok(daily.recordCompletion(1));
    assert.equal(counts().first_practice_complete, 1);
    daily.recordCompletion(10);
    days.markToday(1);
    days.markToday(5);
    launch();
    daily.recordCompletion(2);
    assert.equal(counts().first_practice_complete, 1);
  });

  it('first_practice_complete: micro ritual / guided path via PracticeDaysStore.markToday', () => {
    launch();
    new PracticeDaysStore({ storage }).markToday(1);
    assert.equal(counts().first_practice_complete, 1);
    new PracticeDaysStore({ storage }).markToday(3);
    assert.equal(counts().first_practice_complete, 1);
  });

  it('practice completion keeps working and returns the original entry', () => {
    launch();
    const entry = new DailyCompletionStore({ storage }).recordCompletion(7);
    assert.equal(entry.durationMinutes, 7);
  });

  it('local AI trials: used on 1st/2nd/3rd, exhausted on the 3rd, no spam afterwards', () => {
    launch();
    burnTrialLikeMainProcess();
    assert.equal(counts().local_ai_trial_used, 1);
    assert.equal(counts().local_ai_trial_exhausted, undefined);
    burnTrialLikeMainProcess();
    assert.equal(counts().local_ai_trial_used, 2);
    assert.equal(counts().local_ai_trial_exhausted, undefined);
    burnTrialLikeMainProcess();
    assert.equal(counts().local_ai_trial_used, 3);
    assert.equal(counts().local_ai_trial_exhausted, 1);
    burnTrialLikeMainProcess();
    globalThis.localStorage.setItem(
      FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
      JSON.stringify({ used: 3, optedIn: true })
    );
    launch();
    assert.equal(counts().local_ai_trial_used, 3);
    assert.equal(counts().local_ai_trial_exhausted, 1);
  });

  it('local AI trials: renderer consumeFreeLocalAiTrial path is counted too', () => {
    launch();
    consumeFreeLocalAiTrial(globalThis.localStorage);
    assert.equal(counts().local_ai_trial_used, 1);
  });

  it('unrelated storage writes do not touch trial counts', () => {
    launch();
    globalThis.localStorage.setItem('samatia.unrelated-test-key', '{"used":3}');
    assert.equal(counts().local_ai_trial_used, undefined);
  });

  it('launch catches up trials burned before this launch', () => {
    storage.setItem(
      FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
      JSON.stringify({ used: 3, optedIn: true })
    );
    launch();
    assert.equal(counts().local_ai_trial_used, 3);
    assert.equal(counts().local_ai_trial_exhausted, 1);
    launch();
    assert.equal(counts().local_ai_trial_used, 3);
    assert.equal(counts().local_ai_trial_exhausted, 1);
  });

  it('sync helper is idempotent', () => {
    consumeFreeLocalAiTrial(storage);
    consumeFreeLocalAiTrial(storage);
    syncMonetizationFunnelLocalAiTrialUsage({ storage });
    syncMonetizationFunnelLocalAiTrialUsage({ storage });
    assert.equal(counts().local_ai_trial_used, 2);
  });

  it('zero PII: milestone events store only name, timestamp and null dimensions', () => {
    launch();
    new DailyCompletionStore({ storage }).recordCompletion(3);
    for (let i = 0; i < 3; i += 1) burnTrialLikeMainProcess();
    const rows = milestoneEvents();
    assert.deepEqual(
      rows.map((e) => e.name).sort(),
      [
        'app_first_launch',
        'first_practice_complete',
        'local_ai_trial_exhausted',
        'local_ai_trial_used',
        'local_ai_trial_used',
        'local_ai_trial_used'
      ]
    );
    for (const e of rows) {
      assert.deepEqual(Object.keys(e).sort(), ['at', 'layout', 'name', 'source', 'track']);
      assert.equal(e.track, null);
      assert.equal(e.source, null);
      assert.equal(e.layout, null);
    }
    for (const k of Object.keys(counts())) {
      if (k.startsWith('app_') || k.startsWith('first_') || k.startsWith('local_ai')) {
        assert.ok(!k.includes(':'), k);
      }
    }
  });

  it('opt-in off: local anonymous counts only, nothing uploaded; opt-in on: anonymous payload', async () => {
    launch();
    new DailyCompletionStore({ storage }).recordCompletion(3);
    burnTrialLikeMainProcess();
    assert.equal(buildMonetizationFunnelUploadPayload({ storage }), null);
    resetMonetizationFunnelUploadThrottleForTests();
    let posted = 0;
    const off = await flushMonetizationFunnelUpload({
      storage,
      force: true,
      getBaseUrl: () => 'https://example.invalid',
      postJson: async () => {
        posted += 1;
      }
    });
    assert.equal(off.ok, false);
    assert.equal(off.reason, 'opt_in_disabled');
    assert.equal(posted, 0);

    setMonetizationFunnelOptIn(storage, true);
    const payload = buildMonetizationFunnelUploadPayload({ storage });
    assert.ok(payload);
    assert.equal(payload.counts.app_first_launch, 1);
    assert.equal(payload.counts.first_practice_complete, 1);
    assert.equal(payload.counts.local_ai_trial_used, 1);
    for (const e of payload.events) {
      if (e.name.includes('launch') || e.name.includes('practice') || e.name.includes('trial')) {
        assert.equal(e.track, null);
        assert.equal(e.source, null);
        assert.equal(e.layout, null);
      }
    }
  });

  it('first_sit_complete: not before any practice, recorded once with the first completion', () => {
    launch();
    assert.equal(counts().first_sit_complete, undefined);
    const daily = new DailyCompletionStore({ storage });
    assert.equal(daily.recordCompletion(0), null);
    assert.equal(counts().first_sit_complete, undefined);
    assert.ok(daily.recordCompletion(5));
    assert.equal(counts().first_sit_complete, 1);
    assert.equal(counts().first_practice_complete, 1);
    daily.recordCompletion(10);
    new PracticeDaysStore({ storage }).markToday(3);
    launch();
    daily.recordCompletion(2);
    assert.equal(counts().first_sit_complete, 1);
    const rows = JSON.parse(storage.getItem(MONETIZATION_FUNNEL_STORAGE_KEY)).events.filter(
      (e) => e.name === 'first_sit_complete'
    );
    assert.equal(rows.length, 1);
    assert.deepEqual(Object.keys(rows[0]).sort(), ['at', 'layout', 'name', 'source', 'track']);
    assert.equal(rows[0].track, null);
    assert.equal(rows[0].source, null);
    assert.equal(rows[0].layout, null);
  });

  it('first_sit_complete: PracticeDaysStore.markToday path records it once', () => {
    launch();
    new PracticeDaysStore({ storage }).markToday(1);
    assert.equal(counts().first_sit_complete, 1);
    new PracticeDaysStore({ storage }).markToday(3);
    assert.equal(counts().first_sit_complete, 1);
  });

  it('first_sit_complete: backfilled once at launch when first_practice_complete was recorded earlier', () => {
    storage.setItem(
      MONETIZATION_FUNNEL_STORAGE_KEY,
      JSON.stringify({
        counts: { app_first_launch: 1, first_practice_complete: 1 },
        events: [
          { at: '2026-12-01T00:00:00.000Z', name: 'first_practice_complete', track: null, source: null, layout: null }
        ]
      })
    );
    launch();
    assert.equal(counts().first_sit_complete, 1);
    launch();
    new DailyCompletionStore({ storage }).recordCompletion(4);
    assert.equal(counts().first_sit_complete, 1);
    assert.equal(counts().first_practice_complete, 1);
  });

  it('first_sit_complete: launch without any practice does not record it; survives reload from storage', () => {
    launch();
    assert.equal(counts().first_sit_complete, undefined);
    new DailyCompletionStore({ storage }).recordCompletion(3);
    const reloaded = JSON.parse(storage.getItem(MONETIZATION_FUNNEL_STORAGE_KEY));
    assert.equal(reloaded.counts.first_sit_complete, 1);
  });

  it('first_sit_complete: opt-in off uploads nothing; opt-in on includes the anonymous count', async () => {
    launch();
    new DailyCompletionStore({ storage }).recordCompletion(3);
    setMonetizationFunnelOptIn(storage, false);
    assert.equal(buildMonetizationFunnelUploadPayload({ storage }), null);
    setMonetizationFunnelOptIn(storage, true);
    const payload = buildMonetizationFunnelUploadPayload({ storage });
    assert.ok(payload);
    assert.equal(payload.counts.first_sit_complete, 1);
    setMonetizationFunnelOptIn(storage, false);
  });
});
