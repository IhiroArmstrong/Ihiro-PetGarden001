/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { reconcileDailyCompletionAfterRestore } from './practiceBackup/practiceBackupDailyCompletionReconcile.js';
import {
  PREF_STATE_READ_STORAGE_KEY,
  describeHabitualHighlightConsent,
  noteFocusDurationChipChosen,
  readPrefStateReadLedger,
  resolveHabitualFocusMinutesFromPicks,
  setHabitualHighlightConsent
} from './prefStateResolver.js';
import {
  deleteLegacyReflectionSession,
  deletePresenceSession,
  deletePresenceSignalById
} from './presenceSignalsDelete.js';
import {
  PRESENCE_SIGNALS_STORAGE_KEY,
  appendPresenceSignal,
  freeTextRetentionCutoffMs,
  presenceSignalWindowBounds,
  summarizePresenceEmotionTags
} from './presenceSignalsGate.js';
import { REFLECTION_STORAGE_KEY } from './SessionEndFlow.js';
import { confirmProReturnQuery } from './proCheckout.js';
import {
  bindProductKeyboardShortcuts,
  resolveProductKeyboardAction
} from './productKeyboardShortcuts.js';
import {
  QUIET_TOGETHER_STORAGE_KEY,
  setQuietTogetherEnabled
} from './quietTogetherPreference.js';
import {
  isAtOrPastReminderTime,
  normalizeReminderPreference
} from './reminderPreference.js';
import {
  RECIPE_ANALYTICS_EVENTS,
  RITUAL_RECIPE_ANALYTICS_OPT_IN_STORAGE_KEY,
  readRecipeAnalyticsOptIn,
  sanitizeRecipeAnalyticsProps,
  setRecipeAnalyticsOptIn,
  trackRecipeEvent
} from './ritualRecipe/recipeAnalytics.js';
import {
  RITUAL_RECIPE_REJECT,
  migrateAndNormalizeRecipe
} from './ritualRecipe/ritualRecipeSchema.js';

function createMemStorage(seed = {}) {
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

function withMockGlobalLocalStorage(getterOrValue, fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    ...(typeof getterOrValue === 'function'
      ? { get: getterOrValue }
      : { value: getterOrValue, writable: true })
  });
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (desc) {
        Object.defineProperty(globalThis, 'localStorage', desc);
      } else {
        delete globalThis.localStorage;
      }
    });
}

describe('Wave 11-J boundary regressions', () => {
  it('reconcileDailyCompletionAfterRestore rejects invalid Date and quota write failure', () => {
    const invalidDateRes = reconcileDailyCompletionAfterRestore(
      createMemStorage(),
      new Date('invalid')
    );
    assert.equal(invalidDateRes.reconciled, false);
    assert.equal(invalidDateRes.reason, 'invalid_date');

    const now = new Date('2026-08-26T12:00:00+08:00');
    const throwingWriteStorage = {
      getItem: (k) =>
        k === 'focus-tiger.practice-days.v1'
          ? JSON.stringify({ days: [{ date: '2026-08-26', totalMinutes: 15 }] })
          : null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {}
    };
    const res = reconcileDailyCompletionAfterRestore(throwingWriteStorage, now);
    assert.equal(res.reconciled, false);
    assert.equal(res.reason, 'write_failed');
  });

  it('prefStateResolver respects explicit null storage, guards non-finite timestamps, and ignores null picks', async () => {
    const globalStore = createMemStorage({
      [PREF_STATE_READ_STORAGE_KEY]: JSON.stringify({
        qualifyingManualPicks: [
          { minutes: 25, at: 1 },
          { minutes: 25, at: 2 },
          { minutes: 25, at: 3 }
        ]
      })
    });
    await withMockGlobalLocalStorage(globalStore, () => {
      assert.deepEqual(readPrefStateReadLedger(null).qualifyingManualPicks, []);
    });

    assert.equal(resolveHabitualFocusMinutesFromPicks([null, undefined, {}]), null);

    const store = createMemStorage({
      [PREF_STATE_READ_STORAGE_KEY]: JSON.stringify({
        qualifyingManualPicks: [
          { minutes: 25, at: 1 },
          { minutes: 25, at: 2 },
          { minutes: 25, at: 3 }
        ]
      })
    });
    assert.equal(setHabitualHighlightConsent('accepted', store, Infinity), true);
    assert.equal(readPrefStateReadLedger(store).habitualHighlightConsent?.choice, 'accepted');

    noteFocusDurationChipChosen({ minutes: 45, storage: store, at: Infinity });
    assert.equal(readPrefStateReadLedger(store).qualifyingManualPicks.at(-1)?.minutes, 45);

    const consentView = describeHabitualHighlightConsent(
      {
        qualifyingManualPicks: [null, { minutes: 25, at: 20 }],
        habitualHighlightConsent: { minutes: 25, choice: 'rejected', at: 10 }
      },
      25
    );
    assert.equal(consentView.skipHabitualHighlight, true);
  });

  it('presenceSignalsDelete reports failure when storage.setItem throws QuotaExceededError', () => {
    const nowIso = new Date().toISOString();
    const createdAt = Date.now();
    const seed = {
      [PRESENCE_SIGNALS_STORAGE_KEY]: JSON.stringify({
        entries: [
          { id: 's1', at: nowIso, source: 'arrival_notice', emotionTag: 'calm', presenceSessionId: 'ps-1' },
          { id: 's2', at: nowIso, source: 'arrival_notice', emotionTag: 'okay' },
          { id: 's3', at: nowIso, source: 'reflection_q1', emotionTag: 'calm' }
        ]
      }),
      [REFLECTION_STORAGE_KEY]: JSON.stringify([
        { createdAt, presenceSessionId: 'ps-1', answers: {} },
        { createdAt: createdAt - 100, answers: {} }
      ])
    };
    const readonlyStorage = {
      getItem: (k) => seed[k] ?? null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {}
    };

    const r1 = deletePresenceSession(readonlyStorage, 'ps-1');
    assert.equal(r1.ok, false);
    assert.equal(r1.reason, 'storage_write_failed');

    const r2 = deletePresenceSignalById(readonlyStorage, 's2');
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, 'storage_write_failed');

    const r3 = deleteLegacyReflectionSession(readonlyStorage, createdAt - 100);
    assert.equal(r3.ok, false);
    assert.equal(r3.reason, 'storage_write_failed');
  });

  it('presenceSignalsGate blocks prototype-chain tags, non-finite day windows, and invalid source appends', () => {
    const summary = summarizePresenceEmotionTags([
      null,
      { emotionTag: 'toString' },
      { emotionTag: 'constructor' },
      { emotionTag: 'calm' }
    ]);
    assert.equal(summary.totalTagged, 1);
    assert.deepEqual(summary.counts, { calm: 1 });

    const ref = new Date('2026-08-26T12:00:00Z');
    assert.equal(Number.isFinite(freeTextRetentionCutoffMs(ref, Infinity)), true);
    const bounds = presenceSignalWindowBounds(ref, Infinity);
    assert.equal(Number.isFinite(bounds.startMs), true);
    assert.equal(Number.isFinite(bounds.endMs), true);

    const store = createMemStorage();
    const bad = appendPresenceSignal(store, {
      source: /** @type {any} */ ('invalid_source'),
      emotionTag: 'calm'
    });
    assert.equal(bad, null);
  });

  it('confirmProReturnQuery survives SecurityError on globalThis.localStorage', async () => {
    await withMockGlobalLocalStorage(
      () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
      async () => {
        const res = await confirmProReturnQuery({
          getSearch: () => '?pro=cancel',
          replaceUrl: () => {}
        });
        assert.deepEqual(res, { consumed: true, unlocked: false, outcome: 'cancel' });
      }
    );
  });

  it('productKeyboardShortcuts handles first Space at t=0, non-finite debounceMs, missing document, and null gates', () => {
    assert.equal(resolveProductKeyboardAction(null, null), null);

    // Missing document should not throw
    const prevDoc = globalThis.document;
    delete globalThis.document;
    try {
      const unbind = bindProductKeyboardShortcuts({
        getGates: () => ({ spaceIdleAllowed: true }),
        onSpaceIdle: () => {},
        onSpaceFocusToggle: () => {},
        onConfideShortcut: () => {}
      });
      assert.equal(typeof unbind, 'function');
      unbind();
    } finally {
      if (prevDoc !== undefined) globalThis.document = prevDoc;
    }

    // First Space press at now() === 0 must NOT be dropped by debounce; Infinity debounce falls back
    const listeners = [];
    globalThis.document = {
      addEventListener: (_type, fn) => listeners.push(fn),
      removeEventListener: (_type, fn) => {
        const idx = listeners.indexOf(fn);
        if (idx >= 0) listeners.splice(idx, 1);
      }
    };
    try {
      let idleCalls = 0;
      const unbind = bindProductKeyboardShortcuts({
        getGates: () => ({ spaceIdleAllowed: true }),
        onSpaceIdle: () => {
          idleCalls += 1;
        },
        onSpaceFocusToggle: () => {},
        onConfideShortcut: () => {},
        debounceMs: Infinity,
        now: () => 0
      });
      listeners[0]({
        code: 'Space',
        key: ' ',
        defaultPrevented: false,
        repeat: false,
        target: null,
        preventDefault: () => {}
      });
      assert.equal(idleCalls, 1);
      unbind();
      unbind(); // idempotent
      assert.equal(listeners.length, 0);
    } finally {
      if (prevDoc !== undefined) globalThis.document = prevDoc;
      else delete globalThis.document;
    }
  });

  it('quietTogetherPreference respects explicit null storage without writing globalThis.localStorage', async () => {
    const globalStore = createMemStorage();
    await withMockGlobalLocalStorage(globalStore, () => {
      const next = setQuietTogetherEnabled(null, false, { dispatch: () => {} });
      assert.deepEqual(next, { enabled: false });
      assert.equal(globalStore.getItem(QUIET_TOGETHER_STORAGE_KEY), null);
    });
  });

  it('reminderPreference rejects null/boolean/empty-string/array coercion and guards invalid Date', () => {
    assert.equal(normalizeReminderPreference({ hour: null, minute: null }), null);
    assert.equal(normalizeReminderPreference({ hour: '', minute: false }), null);
    assert.equal(normalizeReminderPreference({ hour: true, minute: 0 }), null);
    assert.equal(normalizeReminderPreference(Object.assign([], { hour: 9, minute: 0 })), null);
    assert.equal(isAtOrPastReminderTime(new Date('invalid'), { hour: 9, minute: 0 }), false);
    assert.equal(isAtOrPastReminderTime(new Date(), null), false);
  });

  it('recipeAnalytics respects explicit null storage, filters non-string fields_changed, and isolates throwing sink', async () => {
    const globalStore = createMemStorage({
      [RITUAL_RECIPE_ANALYTICS_OPT_IN_STORAGE_KEY]: JSON.stringify({
        enabled: true,
        consentedAt: '2026-01-01T00:00:00Z'
      })
    });
    await withMockGlobalLocalStorage(globalStore, () => {
      assert.equal(readRecipeAnalyticsOptIn(null).enabled, false);
      setRecipeAnalyticsOptIn(false, null);
      assert.equal(readRecipeAnalyticsOptIn(globalStore).enabled, true);
    });

    const sanitized = sanitizeRecipeAnalyticsProps(RECIPE_ANALYTICS_EVENTS.EDITED, {
      fields_changed: [['prompt'], 'sound', Object.create(null)]
    });
    assert.deepEqual(sanitized.fields_changed, ['sound']);

    const store = createMemStorage();
    setRecipeAnalyticsOptIn(true, store);
    const ok = trackRecipeEvent(
      RECIPE_ANALYTICS_EVENTS.SESSION_STARTED,
      { source: 'default' },
      {
        storage: store,
        sink: () => {
          throw new Error('sink_boom');
        }
      }
    );
    assert.equal(ok, false);
  });

  it('ritualRecipeSchema rejects null/zero/negative/non-integer schemaVersion and non-object moments', () => {
    const base = {
      schemaVersion: 1,
      title: 'Evening',
      moments: {
        arrive: { promptId: null },
        focus: { durationSec: 600, mode: 'fixed', promptId: null },
        recover: { cooldownSec: 180 },
        transition: { promptId: null },
        reflect: { promptId: null }
      }
    };
    for (const badVersion of [null, '', false, 0, -1, 0.5]) {
      const r = migrateAndNormalizeRecipe({ ...base, schemaVersion: badVersion });
      assert.equal(r.ok, false, `expected reject for schemaVersion=${String(badVersion)}`);
      assert.equal(r.reason, RITUAL_RECIPE_REJECT.STRUCTURE);
    }

    const badMoment = migrateAndNormalizeRecipe({
      ...base,
      moments: { ...base.moments, arrive: true }
    });
    assert.equal(badMoment.ok, false);
    assert.equal(badMoment.reason, RITUAL_RECIPE_REJECT.STRUCTURE);
  });
});
