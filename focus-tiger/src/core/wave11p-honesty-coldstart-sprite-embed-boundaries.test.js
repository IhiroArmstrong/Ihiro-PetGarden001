/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createColdStartGoalSessionRuntime } from './coldStartGoalSessionRuntime.js';
import { clearAllFocusTigerUserData } from './focusTigerUserDataClear.js';
import {
  createDiscoveryIdlePassTracker,
  normalizeDiscoveryIdlePass
} from './entrySignalDiscoveryIdlePass.js';
import {
  applyScenarioReset,
  detectFlowerWelcomeQuotaMismatch,
  getScenarioResetPlan
} from './debugScenarioReset.js';
import {
  SPRITE_OCCUPANCY,
  SPRITE_SOURCES,
  arbitrateSpriteChannel,
  normalizeSpriteChannelContext
} from './spriteChannelArbitration.js';
import {
  EVENING_PRACTICE_FACTS_CONSENT_KEY,
  EVENING_PRACTICE_FACTS_KEY,
  countLateEveningDaysInWindow,
  isQualifyingEveningEndLocalTime,
  normalizeEveningFactsState,
  setEveningPracticeFactsConsent
} from './eveningPracticeFacts.js';
import {
  queryPreferenceSheetPanel,
  releasePreferencePanelFromSheet,
  requestClosePreferencePanel,
  shouldEmbedPreferenceInSheet,
  wirePreferenceSheetEmbedClose
} from './preferenceSheetEmbed.js';
import {
  flushMonetizationFunnelUpload,
  resetMonetizationFunnelUploadThrottleForTests,
  sanitizeMonetizationFunnelEvents
} from './monetizationFunnelUpload.js';
import { setMonetizationFunnelOptIn } from './monetizationFunnelOptIn.js';

function withThrowingGlobalStorage(propName, fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, propName);
  Object.defineProperty(globalThis, propName, {
    configurable: true,
    get() {
      throw new DOMException('Storage access denied', 'SecurityError');
    }
  });
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (desc) {
        Object.defineProperty(globalThis, propName, desc);
      } else {
        delete globalThis[propName];
      }
    });
}

describe('Wave 11-P boundary regressions', () => {
  it('coldStartGoalSessionRuntime rejects non-finite or non-positive minutes and invalid mode', () => {
    let directStarts = 0;
    let microStarts = 0;
    const runtime = createColdStartGoalSessionRuntime({
      reflectionMoment: { isOpen: () => false },
      bootHonestyCompanion: {
        microRitualUI: {
          isOpen: () => false,
          selectDurationAndStart: () => {
            microStarts += 1;
          }
        },
        arrivalPractice: { isOpen: () => false, hide: () => {} },
        honestyCheckInUI: { hide: () => {} },
        companionModePicker: { hide: () => {}, commitStoredMode: () => {} }
      },
      focusDurationPicker: { isOpen: () => false, hide: () => {} },
      honestyBridge: { isVisible: () => false, hide: () => {} },
      mindfulToast: { show: () => {} },
      t: (k) => k,
      closeGrowthOverlayCards: () => {},
      sessionEndFlow: { cancelPending: () => {} },
      setPendingFocusDurationMode: () => {},
      focusSession: { setTargetMinutes: () => {} },
      setFocusStableAwaitingVoteExplicit: () => {},
      localStorage: null,
      sessionStorage: null,
      bootSessionChrome: {
        syncArrivalGateReady: () => {},
        postChooseChrome: { pending: false }
      },
      bootAmbientHints: { pendingChoose: null, onboardingHints: null },
      beginFocusWithMode: () => {
        directStarts += 1;
      },
      beginMicroRitualChrome: () => {},
      resyncSessionChrome: () => {},
      syncOnboardingAutoHints: () => {}
    });

    runtime.beginDirectSit('stay', Number.NaN);
    runtime.beginDirectSit('stay', Number.POSITIVE_INFINITY);
    runtime.beginDirectSit('stay', 0);
    runtime.beginDirectSit('stay', -10);
    runtime.beginDirectSit('invalid-mode', 15);
    assert.equal(directStarts, 0);

    runtime.beginMicroRitualMinutes(Number.NaN);
    runtime.beginMicroRitualMinutes(Number.POSITIVE_INFINITY);
    runtime.beginMicroRitualMinutes(0);
    runtime.beginMicroRitualMinutes(-3);
    assert.equal(microStarts, 0);
  });

  it('clearAllFocusTigerUserData survives SecurityError on default localStorage and still clears sessionStorage and inputRhythm', async () => {
    const removedSession = [];
    const sessionStorage = {
      removeItem(key) {
        removedSession.push(key);
      }
    };
    let rhythmCleared = 0;
    const globalObj = {
      desktopShell: {
        isDesktop: true,
        platform: 'darwin',
        getInputRhythm: async () => ({ enabled: false }),
        clearInputRhythm: async () => {
          rhythmCleared += 1;
          return { enabled: false };
        }
      }
    };
    Object.defineProperty(globalObj, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Denied', 'SecurityError');
      }
    });

    await withThrowingGlobalStorage('localStorage', async () => {
      const res = await clearAllFocusTigerUserData({
        sessionStorage,
        globalObj
      });
      assert.deepEqual(res.clearedLocalKeys, []);
      assert.equal(res.inputRhythmCleared, true);
      assert.ok(removedSession.length > 0);
      assert.equal(rhythmCleared, 1);
    });
  });

  it('entrySignalDiscoveryIdlePass rejects non-finite streak and lastVisitGen / idleVisitGen', () => {
    const norm = normalizeDiscoveryIdlePass({
      winnerId: 'hint-a',
      streak: Number.POSITIVE_INFINITY,
      lastVisitGen: Number.NaN
    });
    assert.equal(norm.streak, 0);
    assert.equal(norm.lastVisitGen, -1);

    const writes = [];
    const tracker = createDiscoveryIdlePassTracker(
      () => ({}),
      (v) => writes.push({ ...v })
    );
    assert.equal(tracker.noteIdleVisit('hint-a', Number.NaN), 0);
    assert.equal(tracker.noteIdleVisit('hint-a', Number.POSITIVE_INFINITY), 0);
    assert.equal(tracker.getSnapshot().streak, 0);
    assert.equal(tracker.getSnapshot().lastVisitGen, -1);
  });

  it('debugScenarioReset blocks prototype keys and survives SecurityError on default storage', async () => {
    assert.throws(
      () => getScenarioResetPlan('toString'),
      /Unknown scenario reset id/
    );
    assert.throws(
      () => getScenarioResetPlan('constructor'),
      /Unknown scenario reset id/
    );

    await withThrowingGlobalStorage('localStorage', async () => {
      assert.equal(detectFlowerWelcomeQuotaMismatch(), null);
      const removedSession = [];
      const plan = applyScenarioReset('day1-flower-card', {
        sessionStorage: {
          removeItem(k) {
            removedSession.push(k);
          }
        }
      });
      assert.equal(plan.id, 'day1-flower-card');
      assert.ok(removedSession.length > 0);
    });
  });

  it('spriteChannelArbitration handles null context, Invalid Date, and non-finite idleMs', () => {
    const nullCtx = normalizeSpriteChannelContext(null);
    assert.ok(Number.isFinite(nullCtx.now.getTime()));

    const badCtx = normalizeSpriteChannelContext({
      now: new Date('invalid'),
      idleMs: Number.POSITIVE_INFINITY
    });
    assert.ok(Number.isFinite(badCtx.now.getTime()));
    assert.ok(Number.isFinite(badCtx.idleMs));

    const dec = arbitrateSpriteChannel(null);
    assert.equal(dec.occupy, SPRITE_OCCUPANCY.KEEP);

    const vis = arbitrateSpriteChannel({
      intent: SPRITE_OCCUPANCY.DORMANT_ENTER,
      source: SPRITE_SOURCES.VISIBILITY,
      context: {
        hiddenMs: 3 * 60 * 60 * 1000,
        idleMs: Number.POSITIVE_INFINITY,
        lateNight: true
      }
    });
    assert.equal(vis.occupy, SPRITE_OCCUPANCY.DORMANT_ENTER);
  });

  it('eveningPracticeFacts validates hour/minute bounds, calendar dates, null state, and disable cleanup', () => {
    assert.equal(isQualifyingEveningEndLocalTime(0, 90), false);
    assert.equal(isQualifyingEveningEndLocalTime(2, -30), false);
    assert.equal(isQualifyingEveningEndLocalTime(2, 65), false);
    assert.equal(isQualifyingEveningEndLocalTime(2, 30), true);

    const normalized = normalizeEveningFactsState({
      entries: [
        { date: '2026-02-31', endHour: 2, endMinute: 15 },
        { date: '2026-02-28', endHour: 2, endMinute: 15 }
      ]
    });
    assert.equal(normalized.entries.length, 1);
    assert.equal(normalized.entries[0].date, '2026-02-28');

    assert.equal(countLateEveningDaysInWindow(null, '2026-02-28'), 0);
    assert.equal(countLateEveningDaysInWindow(normalized, '2026-02-31'), 0);

    const removed = [];
    const partialFailStorage = {
      removeItem(k) {
        removed.push(k);
        if (k === EVENING_PRACTICE_FACTS_CONSENT_KEY) {
          throw new Error('consent remove failed');
        }
      }
    };
    const disabledOk = setEveningPracticeFactsConsent(partialFailStorage, false);
    assert.equal(disabledOk, false);
    assert.ok(removed.includes(EVENING_PRACTICE_FACTS_KEY));
  });

  it('preferenceSheetEmbed blocks prototype keys, unwires close listener cleanly, and guards headless DOM', () => {
    assert.equal(shouldEmbedPreferenceInSheet('toString'), false);
    assert.equal(shouldEmbedPreferenceInSheet('constructor'), false);
    assert.equal(queryPreferenceSheetPanel('toString'), null);

    const listeners = new Map();
    const panel = {
      dataset: { prefSheetEmbed: '1' },
      parentNode: null,
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      dispatchEvent(ev) {
        for (const fn of listeners.get(ev.type) ?? []) fn(ev);
      }
    };

    let firstCount = 0;
    let secondCount = 0;
    const unwire1 = wirePreferenceSheetEmbedClose(panel, () => {
      firstCount += 1;
    });
    assert.equal(typeof unwire1, 'function');
    panel.dispatchEvent({ type: 'ft-pref-embed-close' });
    assert.equal(firstCount, 1);

    const unwire2 = wirePreferenceSheetEmbedClose(panel, () => {
      secondCount += 1;
    });
    assert.equal(listeners.get('ft-pref-embed-close').size, 1);
    panel.dispatchEvent({ type: 'ft-pref-embed-close' });
    assert.equal(firstCount, 1);
    assert.equal(secondCount, 1);

    unwire2();
    assert.equal(listeners.get('ft-pref-embed-close').size, 0);
    assert.equal(panel.dataset.ftPrefEmbedCloseWired, undefined);
    panel.dispatchEvent({ type: 'ft-pref-embed-close' });
    assert.equal(secondCount, 1);

    // Headless releasePreferencePanelFromSheet without document must not throw
    assert.doesNotThrow(() => releasePreferencePanelFromSheet(panel));
    assert.equal(panel.dataset.prefSheetEmbed, undefined);
  });

  it('monetizationFunnelUpload handles max <= 0 / NaN, SecurityError on default storage, and invalid Date', async () => {
    const sampleEvents = [
      {
        at: '2026-08-20T00:00:00Z',
        name: 'support_open',
        track: null,
        source: 'fab',
        layout: 'tea-first'
      }
    ];
    assert.deepEqual(sanitizeMonetizationFunnelEvents(sampleEvents, 0), []);
    assert.deepEqual(sanitizeMonetizationFunnelEvents(sampleEvents, -5), []);
    assert.deepEqual(sanitizeMonetizationFunnelEvents(sampleEvents, Number.NaN), []);

    resetMonetizationFunnelUploadThrottleForTests();
    await withThrowingGlobalStorage('localStorage', async () => {
      const res = await flushMonetizationFunnelUpload({ force: true });
      assert.equal(res.ok, false);
      assert.equal(res.reason, 'opt_in_disabled');
    });

    resetMonetizationFunnelUploadThrottleForTests();
    const map = new Map();
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
    setMonetizationFunnelOptIn(storage, true);
    const badDateRes = await flushMonetizationFunnelUpload({
      storage,
      force: true,
      now: () => new Date('invalid'),
      getBaseUrl: () => 'https://example.test',
      postJson: async () => ({ ok: true })
    });
    assert.equal(badDateRes.ok, true);
  });
});
