/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for session completion feedback, session chrome sync, observed
 * session duration, session-end system notification, presence end consumers and
 * presence shadow summary. Pure Node; runs on Node 20 and Node 24.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { triggerSessionCompletionFeedback } from './session-completion-feedback.js';
import { EMOTION_KEYS, CAPCUT_DISSOLVE_MS } from './EmotionController.js';
import {
  isHonestyPhaseBusy,
  isHonestyUiBusy,
  createSessionChromeSync
} from './sessionChromeSync.js';
import { SessionUiGate } from './SessionUiGate.js';
import { STATES } from './StateManager.js';
import {
  resolveObservedSessionMinutes,
  formatObservedSessionDurationLine,
  SESSION_END_DURATION_MIN_ELAPSED_SECONDS
} from './sessionEndObservedDuration.js';
import {
  shouldOfferSessionEndSystemNotification,
  ensureNotificationPermission,
  showSessionEndSystemNotification,
  maybeNotifySessionEndSystem,
  readSessionEndVisibilitySnapshot
} from './sessionEndSystemNotification.js';
import {
  selectPresenceEndConsumers,
  pickPresenceWhisperKey
} from './sessionPresenceConsumers.js';
import {
  SESSION_PRESENCE_RING_STORAGE_KEY,
  SESSION_PRESENCE_RING_MAX,
  SESSION_PRESENCE_LABELS,
  buildSessionPresenceSummary,
  estimateSessionPresence,
  snapshotFocusSessionForPresence,
  appendSessionPresenceSummary,
  readSessionPresenceRing,
  SessionPresenceCollector
} from './sessionPresenceSummary.js';
import { setLocale } from '../locales/i18n.js';
import { resetTasteLayerOverlayForTests } from './tasteLayerOverlay.js';

const PROTO_KEYS = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'];

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    }
  };
}

// ---------------------------------------------------------------------------
// session-completion-feedback
// ---------------------------------------------------------------------------

function feedbackHarness() {
  const played = [];
  const counts = { celebrate: 0, glow: 0 };
  const onComplete = () => {};
  return {
    played,
    counts,
    onComplete,
    deps: {
      emotionController: {
        playEmotion(key, options) {
          played.push({ key, options });
        }
      },
      startCelebrating() {
        counts.celebrate += 1;
      },
      startMilestoneGlow() {
        counts.glow += 1;
      },
      onComplete
    }
  };
}

test('completion feedback: milestone glow wins over STRUGGLING bias and prior celebration', () => {
  const h = feedbackHarness();
  const key = triggerSessionCompletionFeedback({
    ...h.deps,
    hasCelebratedToday: true,
    preferMilestoneGlow: true,
    lightCompleteBias: EMOTION_KEYS.MINDFUL_ACKNOWLEDGE,
    random: () => 0
  });
  assert.equal(key, EMOTION_KEYS.MILESTONE_GLOW);
  assert.equal(h.counts.glow, 1);
  assert.equal(h.counts.celebrate, 0);
  assert.deepEqual(h.played, []);
});

test('completion feedback: preferMilestoneGlow without a glow callback falls through safely', () => {
  const h = feedbackHarness();
  const first = triggerSessionCompletionFeedback({
    ...h.deps,
    startMilestoneGlow: undefined,
    hasCelebratedToday: false,
    preferMilestoneGlow: true
  });
  assert.equal(first, EMOTION_KEYS.CELEBRATING);
  assert.equal(h.counts.celebrate, 1);

  const later = triggerSessionCompletionFeedback({
    ...h.deps,
    startMilestoneGlow: 'not-a-function',
    hasCelebratedToday: true,
    preferMilestoneGlow: true,
    random: () => 0
  });
  assert.equal(later, EMOTION_KEYS.SESSION_COMPLETE);
  assert.equal(h.counts.glow, 0);
});

test('completion feedback: truthy non-boolean hasCelebratedToday counts as already celebrated', () => {
  const h = feedbackHarness();
  const key = triggerSessionCompletionFeedback({
    ...h.deps,
    hasCelebratedToday: undefined,
    random: () => 0
  });
  assert.equal(key, EMOTION_KEYS.CELEBRATING);
  const h2 = feedbackHarness();
  const key2 = triggerSessionCompletionFeedback({
    ...h2.deps,
    hasCelebratedToday: 1,
    random: () => 0
  });
  assert.equal(key2, EMOTION_KEYS.SESSION_COMPLETE);
  assert.equal(h2.counts.celebrate, 0);
});

test('completion feedback: unknown or prototype-key bias is ignored', () => {
  for (const bias of [...PROTO_KEYS, 'celebrating', '', 0, {}, null]) {
    const h = feedbackHarness();
    const key = triggerSessionCompletionFeedback({
      ...h.deps,
      hasCelebratedToday: true,
      lightCompleteBias: bias,
      random: () => 0
    });
    assert.equal(typeof key, 'string', String(bias));
    assert.equal(h.played.length, 1);
    assert.equal(h.played[0].key, key);
    assert.notEqual(key, EMOTION_KEYS.CELEBRATING);
    assert.ok(!String(key).includes('native code'));
  }
});

test('completion feedback: non-finite / out-of-range random still picks one light key with dissolve', () => {
  for (const r of [NaN, Infinity, -Infinity, -1, 1, 2, undefined]) {
    const h = feedbackHarness();
    const key = triggerSessionCompletionFeedback({
      ...h.deps,
      hasCelebratedToday: true,
      random: () => r
    });
    assert.equal(typeof key, 'string', String(r));
    assert.ok(key.length > 0);
    assert.equal(h.played.length, 1);
    assert.equal(h.played[0].options.onComplete, h.onComplete);
    assert.equal(h.played[0].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
    assert.equal(h.counts.celebrate, 0);
  }
});

test('completion feedback: repeated calls are independent and never double-fire one call', () => {
  const h = feedbackHarness();
  for (let i = 0; i < 3; i += 1) {
    triggerSessionCompletionFeedback({ ...h.deps, hasCelebratedToday: true, random: () => 0 });
  }
  assert.equal(h.played.length, 3);
  assert.equal(h.counts.celebrate, 0);
});

// ---------------------------------------------------------------------------
// sessionChromeSync
// ---------------------------------------------------------------------------

function chromeHarness(overrides = {}) {
  const sessionUiGate = new SessionUiGate();
  const log = [];
  const flags = {
    bridgeVisible: false,
    arrivalOpen: false,
    reflectionOpen: false,
    microOpen: false,
    ritualOpen: false,
    pickerOpen: false,
    mustardOpen: false,
    growthActive: false,
    honestyPhase: 'hidden',
    companionOpen: false
  };
  const stateManager = { state: STATES.IDLE };
  const projections = [];
  const deps = {
    getHonestyBridge: () => ({ isVisible: () => flags.bridgeVisible }),
    getArrivalPractice: () => ({ isOpen: () => flags.arrivalOpen }),
    getReflectionMoment: () => ({ isOpen: () => flags.reflectionOpen }),
    getMicroRitualUI: () => ({
      isOpen: () => flags.microOpen,
      hideIdleEntry() {
        log.push('microHide');
      }
    }),
    getRitualFlowUI: () => ({ isOpen: () => flags.ritualOpen }),
    getFocusDurationPicker: () => ({ isOpen: () => flags.pickerOpen }),
    getMustardSeedSealUI: () => ({ isOpen: () => flags.mustardOpen }),
    isGrowthCardOverlayActive: () => flags.growthActive,
    honestyCheckInUI: {
      get phase() {
        return flags.honestyPhase;
      },
      hideIdleEntry() {
        log.push('honestyHide');
      }
    },
    honestyCheckIn: {
      syncIdleEntry() {
        log.push('honestyShow');
      }
    },
    companionModePicker: {
      setHonestyBridgeActive(v) {
        log.push(['bridge', v]);
      },
      setPostSessionOverlayActive(v) {
        log.push(['overlay', v]);
      },
      setOptionSelectEnabled(v) {
        log.push(['option', v]);
      },
      setArrivalReady(v) {
        log.push(['ready', v]);
      },
      setArrivalActive(v) {
        log.push(['arrivalActive', v]);
      },
      isOpen: () => flags.companionOpen
    },
    idleChrome: {
      applyShellProjection(p) {
        projections.push(p);
      },
      wide: { setSuppressed() {} }
    },
    stateManager,
    sessionUiGate,
    syncInAppReminderBanner() {
      log.push('banner');
    },
    ...overrides
  };
  return { sync: createSessionChromeSync(deps), flags, log, projections, sessionUiGate, stateManager };
}

test('chrome sync: honesty busy helpers reject prototype keys and non-strings', () => {
  for (const p of [...PROTO_KEYS, '', 0, 1, {}, [], true]) {
    assert.equal(isHonestyPhaseBusy(p), false, String(p));
  }
  assert.equal(isHonestyUiBusy(undefined), false);
  assert.equal(isHonestyUiBusy(''), false);
  assert.equal(isHonestyUiBusy('constructor'), true);
});

test('chrome sync: repeated resync is idempotent (same gate + projection each time)', () => {
  const h = chromeHarness();
  h.flags.reflectionOpen = true;
  h.sync.resyncSessionChrome();
  const firstProjection = h.projections[0];
  const firstOverlay = h.sessionUiGate.postSessionOverlayActive;
  h.sync.resyncSessionChrome();
  h.sync.resyncSessionChrome();
  assert.equal(h.projections.length, 3);
  assert.deepEqual(h.projections[1], firstProjection);
  assert.deepEqual(h.projections[2], firstProjection);
  assert.equal(h.sessionUiGate.postSessionOverlayActive, firstOverlay);
  assert.equal(firstOverlay, true);
  assert.equal(h.log.filter((x) => x === 'banner').length, 3);
});

test('chrome sync: null optional UIs (ritual / picker / mustard / micro) are tolerated', () => {
  const h = chromeHarness({
    getMicroRitualUI: () => null,
    getRitualFlowUI: () => null,
    getFocusDurationPicker: () => undefined,
    getMustardSeedSealUI: () => null,
    getHonestyBridge: () => null
  });
  h.sync.resyncSessionChrome();
  h.sync.syncHonestyIdleEntry();
  h.sync.syncMicroRitualIdleEntry();
  assert.equal(h.sessionUiGate.postSessionOverlayActive, false);
  assert.ok(h.log.includes('honestyShow'));
  assert.deepEqual(h.sync.getPostSessionOverlaySources().map((s) => s()), [
    false,
    false,
    false,
    false,
    false,
    false,
    false
  ]);
});

test('chrome sync: growth card / ritual flow / duration picker each mark the post-session overlay', () => {
  for (const flag of ['growthActive', 'ritualOpen', 'pickerOpen']) {
    const h = chromeHarness();
    h.flags[flag] = true;
    h.sync.resyncSessionChrome();
    assert.equal(h.sessionUiGate.postSessionOverlayActive, true, flag);
  }
});

test('chrome sync: completionPending disables options and Sit/Rise button', () => {
  let focusEnabled = null;
  const h = chromeHarness({
    setFocusButtonEnabled: (v) => {
      focusEnabled = v;
    }
  });
  h.sync.resyncSessionChrome();
  assert.equal(focusEnabled, true);
  h.sessionUiGate.setCompletionPending(true);
  h.sync.resyncSessionChrome();
  assert.equal(focusEnabled, false);
  assert.ok(h.log.some((x) => Array.isArray(x) && x[0] === 'option' && x[1] === false));
});

test('chrome sync: FOCUSING hides the Honesty idle entry', () => {
  const h = chromeHarness();
  h.stateManager.state = STATES.FOCUSING;
  h.sync.syncHonestyIdleEntry();
  assert.ok(h.log.includes('honestyHide'));
  assert.ok(!h.log.includes('honestyShow'));
});

test('chrome sync: legacy narrow/wide shells are driven when idleChrome is absent', () => {
  const calls = [];
  const shell = (name) => ({
    setIdle(v) {
      calls.push([name, 'idle', v]);
    },
    setSuppressed(v, opts) {
      calls.push([name, 'suppressed', v, Boolean(opts?.keepQuickStart)]);
    }
  });
  const h = chromeHarness({
    idleChrome: undefined,
    narrowIdleShell: shell('narrow'),
    wideIdleMoreMenu: shell('wide')
  });
  h.flags.arrivalOpen = true;
  h.sync.resyncSessionChrome();
  h.sync.syncHonestyIdleEntry();
  assert.ok(calls.some((c) => c[0] === 'narrow' && c[1] === 'suppressed' && c[2] === true && c[3] === true));
  assert.ok(calls.some((c) => c[0] === 'wide' && c[1] === 'suppressed' && c[2] === true && c[3] === true));
});

test('chrome sync: syncArrivalGateReady mirrors ready flag to gate and picker, idempotently', () => {
  const h = chromeHarness();
  h.sync.syncArrivalGateReady(true);
  h.sync.syncArrivalGateReady(true);
  assert.equal(h.sessionUiGate.arrivalGateReady, true);
  h.sync.syncArrivalGateReady(false);
  assert.equal(h.sessionUiGate.arrivalGateReady, false);
  assert.deepEqual(
    h.log.filter((x) => Array.isArray(x) && x[0] === 'ready').map((x) => x[1]),
    [true, true, false]
  );
});

test('chrome sync: overlay sources read live state on every call', () => {
  const h = chromeHarness();
  const sources = h.sync.getPostSessionOverlaySources();
  assert.equal(sources.some((s) => s()), false);
  h.flags.mustardOpen = true;
  assert.equal(sources.some((s) => s()), true);
});

// ---------------------------------------------------------------------------
// sessionEndObservedDuration
// ---------------------------------------------------------------------------

test('observed duration: non-finite, negative, nullish and non-numeric inputs yield null', () => {
  for (const v of [NaN, Infinity, -Infinity, -1, -0.5, undefined, null, 'abc', {}, [], true, false, 0]) {
    assert.equal(resolveObservedSessionMinutes(v), null, String(v));
    assert.equal(formatObservedSessionDurationLine(v), null, String(v));
  }
});

test('observed duration: numeric strings coerce; just below the floor stays null', () => {
  assert.equal(resolveObservedSessionMinutes('60'), 1);
  assert.equal(
    resolveObservedSessionMinutes(SESSION_END_DURATION_MIN_ELAPSED_SECONDS - 0.001),
    null
  );
  assert.equal(resolveObservedSessionMinutes([120]), 2);
});

test('observed duration: 24h open-ended cap formats a finite whole-minute line', () => {
  resetTasteLayerOverlayForTests();
  setLocale('en');
  assert.equal(resolveObservedSessionMinutes(24 * 60 * 60), 1440);
  const line = formatObservedSessionDurationLine(24 * 60 * 60);
  assert.equal(typeof line, 'string');
  assert.match(line, /1440/);
  assert.doesNotMatch(line, /NaN|Infinity|\{/);
});

test('observed duration: zh / ja lines interpolate minutes without leftover slots', () => {
  resetTasteLayerOverlayForTests();
  try {
    for (const locale of ['zh', 'ja']) {
      setLocale(locale);
      const line = formatObservedSessionDurationLine(25 * 60);
      assert.equal(typeof line, 'string', locale);
      assert.match(line, /25/, locale);
      assert.doesNotMatch(line, /\{minutes\}|NaN/, locale);
    }
  } finally {
    setLocale('en');
  }
});

// ---------------------------------------------------------------------------
// sessionEndSystemNotification
// ---------------------------------------------------------------------------

test('system notification: offer only on strict boolean hidden flags', () => {
  assert.equal(shouldOfferSessionEndSystemNotification({}), false);
  assert.equal(shouldOfferSessionEndSystemNotification({ documentHidden: 1, shellHidden: 'true' }), false);
  assert.equal(shouldOfferSessionEndSystemNotification({ documentHidden: true, shellHidden: true }), true);
});

test('system notification: permission — missing API, settled states, odd results, sync throw', async () => {
  assert.equal(await ensureNotificationPermission({}), 'unsupported');
  assert.equal(await ensureNotificationPermission({ Notification: { permission: 'granted' } }), 'granted');
  assert.equal(await ensureNotificationPermission({ Notification: { permission: 'denied' } }), 'denied');
  assert.equal(await ensureNotificationPermission({ Notification: { permission: 'default' } }), 'default');
  assert.equal(
    await ensureNotificationPermission({
      Notification: { permission: 'default', requestPermission: async () => 'granted' }
    }),
    'granted'
  );
  assert.equal(
    await ensureNotificationPermission({
      Notification: { permission: 'default', requestPermission: async () => 'weird' }
    }),
    'default'
  );
  assert.equal(
    await ensureNotificationPermission({
      Notification: {
        permission: 'default',
        requestPermission: () => {
          throw new Error('sync');
        }
      }
    }),
    'denied'
  );
  assert.equal(
    await ensureNotificationPermission({
      Notification: {
        permission: 'default',
        requestPermission: async () => {
          throw new Error('async');
        }
      }
    }),
    'denied'
  );
});

test('system notification: desktop shell path resolves true on success, false on IPC rejection', async () => {
  const seen = [];
  assert.equal(
    await showSessionEndSystemNotification(
      { title: 'T', body: 'B' },
      {
        desktopShell: {
          async showSessionEndNotification(p) {
            seen.push(p);
            return true;
          }
        }
      }
    ),
    true
  );
  assert.deepEqual(seen, [{ title: 'T', body: 'B' }]);
  assert.equal(
    await showSessionEndSystemNotification(
      { title: 'T', body: 'B' },
      {
        desktopShell: {
          showSessionEndNotification() {
            throw new Error('sync ipc');
          }
        }
      }
    ),
    false
  );
});

test('system notification: web path needs API + granted permission; ctor throw is isolated', async () => {
  const made = [];
  function N(title, opts) {
    made.push([title, opts]);
  }
  assert.equal(
    await showSessionEndSystemNotification(
      { title: 'T', body: 'B' },
      { desktopShell: null, NotificationCtor: undefined }
    ),
    false
  );
  for (const perm of ['denied', 'default', 'unsupported']) {
    assert.equal(
      await showSessionEndSystemNotification(
        { title: 'T', body: 'B' },
        { desktopShell: null, NotificationCtor: N, requestPermission: async () => perm }
      ),
      false,
      perm
    );
  }
  assert.equal(made.length, 0);
  assert.equal(
    await showSessionEndSystemNotification(
      { title: 'T', body: 'B' },
      { desktopShell: null, NotificationCtor: N, requestPermission: async () => 'granted' }
    ),
    true
  );
  assert.deepEqual(made, [['T', { body: 'B', silent: false }]]);
  function Bad() {
    throw new TypeError('illegal constructor');
  }
  assert.equal(
    await showSessionEndSystemNotification(
      { title: 'T', body: 'B' },
      { desktopShell: null, NotificationCtor: Bad, requestPermission: async () => 'granted' }
    ),
    false
  );
  assert.equal(
    await showSessionEndSystemNotification(null, {
      desktopShell: null,
      NotificationCtor: N,
      requestPermission: async () => 'granted'
    }),
    false
  );
});

test('system notification: throwing desktopShell getter degrades without rejecting', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'desktopShell');
  Object.defineProperty(globalThis, 'desktopShell', {
    configurable: true,
    get() {
      throw new Error('bridge getter');
    }
  });
  try {
    const ok = await showSessionEndSystemNotification({ title: 'T', body: 'B' });
    assert.equal(ok, false);
    const snap = await readSessionEndVisibilitySnapshot(async () => ({ hidden: true }));
    assert.deepEqual(snap, { documentHidden: false, shellHidden: false });
  } finally {
    if (had) Object.defineProperty(globalThis, 'desktopShell', had);
    else delete globalThis.desktopShell;
  }
});

test('system notification: maybeNotify is a no-op while visible and never throws synchronously', () => {
  assert.doesNotThrow(() => maybeNotifySessionEndSystem({ documentHidden: false, shellHidden: false }));
  assert.doesNotThrow(() => maybeNotifySessionEndSystem({}));
  assert.doesNotThrow(() => maybeNotifySessionEndSystem({ documentHidden: true, shellHidden: false }));
});

test('system notification: visibility snapshot reads shell only on desktop runtime', async () => {
  const hadShell = Object.getOwnPropertyDescriptor(globalThis, 'desktopShell');
  const hadDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: true } });
    delete globalThis.desktopShell;
    let called = 0;
    const web = await readSessionEndVisibilitySnapshot(async () => {
      called += 1;
      return { hidden: true };
    });
    assert.deepEqual(web, { documentHidden: true, shellHidden: false });
    assert.equal(called, 0);

    globalThis.desktopShell = { isDesktop: true };
    assert.deepEqual(await readSessionEndVisibilitySnapshot(async () => ({ hidden: true })), {
      documentHidden: true,
      shellHidden: true
    });
    assert.deepEqual(await readSessionEndVisibilitySnapshot(async () => ({ hidden: 'yes' })), {
      documentHidden: true,
      shellHidden: false
    });
    assert.deepEqual(
      await readSessionEndVisibilitySnapshot(async () => {
        throw new Error('ipc');
      }),
      { documentHidden: true, shellHidden: false }
    );
    assert.deepEqual(await readSessionEndVisibilitySnapshot(null), {
      documentHidden: true,
      shellHidden: false
    });
  } finally {
    if (hadShell) Object.defineProperty(globalThis, 'desktopShell', hadShell);
    else delete globalThis.desktopShell;
    if (hadDoc) Object.defineProperty(globalThis, 'document', hadDoc);
    else delete globalThis.document;
  }
});

// ---------------------------------------------------------------------------
// sessionPresenceConsumers
// ---------------------------------------------------------------------------

test('presence consumers: prototype / unknown / non-string labels map to the neutral default', () => {
  for (const label of [...PROTO_KEYS, 'UNKNOWN', 'SETTLED', 'drifting', '', 0, {}, [], true]) {
    const c = selectPresenceEndConsumers(label);
    assert.deepEqual([...c.whisperKeys], ['reflect'], String(label));
    assert.deepEqual([...c.cawPools], [], String(label));
    assert.equal(c.lightCompleteBias, null, String(label));
    assert.equal(pickPresenceWhisperKey(label), 'reflect', String(label));
  }
});

test('presence consumers: results are frozen and stable across calls', () => {
  const a = selectPresenceEndConsumers(SESSION_PRESENCE_LABELS.DRIFTING);
  const b = selectPresenceEndConsumers(SESSION_PRESENCE_LABELS.DRIFTING);
  assert.deepEqual(a, b);
  assert.ok(Object.isFrozen(a.whisperKeys));
  assert.ok(Object.isFrozen(a.cawPools));
  assert.throws(() => {
    a.whisperKeys.push('focus');
  }, TypeError);
});

test('presence consumers: unplayable first choice falls through; none playable falls back to reflect', () => {
  assert.equal(
    pickPresenceWhisperKey(SESSION_PRESENCE_LABELS.DRIFTING, { isPlayable: (k) => k !== 'arrive' }),
    'reflect'
  );
  assert.equal(
    pickPresenceWhisperKey(SESSION_PRESENCE_LABELS.STRUGGLING, { isPlayable: () => false }),
    'reflect'
  );
  assert.equal(
    pickPresenceWhisperKey(SESSION_PRESENCE_LABELS.STRUGGLING, { isPlayable: (k) => k === 'recover' }),
    'recover'
  );
  assert.equal(
    pickPresenceWhisperKey(SESSION_PRESENCE_LABELS.DRIFTING, { isPlayable: 'nope' }),
    'arrive'
  );
});

// ---------------------------------------------------------------------------
// sessionPresenceSummary
// ---------------------------------------------------------------------------

test('presence summary: empty / non-array leave streams give zero leave stats', () => {
  for (const leaves of [[], null, undefined, 'nope', {}, 5]) {
    const s = buildSessionPresenceSummary({ actualSeconds: 600, leaveDurationsSeconds: leaves });
    assert.equal(s.leaveCount, 0);
    assert.equal(s.leaveTotalSeconds, 0);
    assert.equal(s.leaveLongestSeconds, 0);
  }
});

test('presence summary: non-finite / non-positive leaves and prototype companion modes are filtered', () => {
  const s = buildSessionPresenceSummary({
    companionMode: 'constructor',
    actualSeconds: 'abc',
    leaveDurationsSeconds: [NaN, Infinity, -Infinity, -5, 0, '30', null, 25, 40.4],
    pauseCount: -3
  });
  assert.equal(s.companionMode, 'stay');
  assert.equal(s.actualSeconds, 0);
  assert.equal(s.leaveCount, 2);
  assert.equal(s.leaveTotalSeconds, 65);
  assert.equal(s.leaveLongestSeconds, 40);
  assert.equal(s.pauseCount, 0);
  for (const mode of ['__proto__', 'toString', '', null, 7]) {
    assert.equal(buildSessionPresenceSummary({ companionMode: mode }).companionMode, 'stay');
  }
  assert.equal(buildSessionPresenceSummary({ companionMode: 'stepAway' }).companionMode, 'stepAway');
});

test('presence summary: negative actual seconds clamp to 0; fractional values floor', () => {
  assert.equal(buildSessionPresenceSummary({ actualSeconds: -10 }).actualSeconds, 0);
  assert.equal(buildSessionPresenceSummary({ actualSeconds: 61.9 }).actualSeconds, 61);
  assert.equal(buildSessionPresenceSummary({ actualSeconds: Infinity }).actualSeconds, Infinity);
});

test('presence summary: estimator handles null summary, prototype mode and threshold boundaries', () => {
  assert.equal(estimateSessionPresence(null), SESSION_PRESENCE_LABELS.UNKNOWN);
  assert.equal(estimateSessionPresence(undefined), SESSION_PRESENCE_LABELS.UNKNOWN);
  assert.equal(estimateSessionPresence({}), SESSION_PRESENCE_LABELS.UNKNOWN);
  assert.equal(
    estimateSessionPresence({ actualSeconds: 59, leaveCount: 0, pauseCount: 0 }),
    SESSION_PRESENCE_LABELS.UNKNOWN
  );
  assert.equal(
    estimateSessionPresence({ actualSeconds: 60, leaveCount: 0, pauseCount: 0, companionMode: 'stay' }),
    SESSION_PRESENCE_LABELS.SETTLED
  );
  assert.equal(
    estimateSessionPresence({ actualSeconds: 600, leaveCount: 3, companionMode: 'constructor' }),
    SESSION_PRESENCE_LABELS.DRIFTING
  );
  assert.equal(
    estimateSessionPresence({ actualSeconds: 600, leaveCount: 5, companionMode: 'acrossTools' }),
    SESSION_PRESENCE_LABELS.SETTLED
  );
  assert.equal(
    estimateSessionPresence({ actualSeconds: 600, pauseCount: 3, leaveCount: 0 }),
    SESSION_PRESENCE_LABELS.STRUGGLING
  );
  assert.equal(
    estimateSessionPresence({ actualSeconds: NaN, leaveCount: NaN }),
    SESSION_PRESENCE_LABELS.UNKNOWN
  );
});

test('presence summary: snapshot tolerates missing session methods', () => {
  assert.deepEqual(snapshotFocusSessionForPresence({}, { endedEarly: 1 }), {
    companionMode: undefined,
    plannedMinutes: undefined,
    actualSeconds: 0,
    durationMode: undefined,
    endedEarly: true
  });
  const nan = snapshotFocusSessionForPresence(
    { getElapsedSeconds: () => NaN, isOpenEnded: () => false, targetMinutes: 25 },
    { endedEarly: false }
  );
  assert.ok(Number.isNaN(nan.actualSeconds));
  assert.equal(buildSessionPresenceSummary(nan).actualSeconds, 0);
});

test('presence summary: ring read survives corrupt JSON, non-array JSON and throwing storage', () => {
  const corrupt = memoryStorage({ [SESSION_PRESENCE_RING_STORAGE_KEY]: '{bad json' });
  assert.deepEqual(readSessionPresenceRing(corrupt), []);
  const obj = memoryStorage({ [SESSION_PRESENCE_RING_STORAGE_KEY]: '{"a":1}' });
  assert.deepEqual(readSessionPresenceRing(obj), []);
  const throwing = {
    getItem() {
      throw new Error('denied');
    }
  };
  assert.deepEqual(readSessionPresenceRing(throwing), []);
  assert.deepEqual(readSessionPresenceRing(null), []);
});

test('presence summary: append ignores foreign keys, null summary and quota failures', () => {
  const s = memoryStorage();
  appendSessionPresenceSummary({ a: 1 }, s, 'synthetic.other-ring');
  assert.equal(s.map.size, 0);
  appendSessionPresenceSummary(null, s);
  appendSessionPresenceSummary('str', s);
  assert.equal(s.map.size, 0);
  appendSessionPresenceSummary({ a: 1 }, null);
  const quota = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('QuotaExceededError');
    }
  };
  assert.doesNotThrow(() => appendSessionPresenceSummary({ a: 1 }, quota));
});

test('presence summary: append after corrupt ring rewrites a valid array and caps at max', () => {
  const s = memoryStorage({ [SESSION_PRESENCE_RING_STORAGE_KEY]: 'garbage' });
  appendSessionPresenceSummary({ n: 0 }, s);
  assert.deepEqual(readSessionPresenceRing(s), [{ n: 0 }]);
  for (let i = 1; i <= SESSION_PRESENCE_RING_MAX + 5; i += 1) {
    appendSessionPresenceSummary({ n: i }, s);
  }
  const ring = readSessionPresenceRing(s);
  assert.equal(ring.length, SESSION_PRESENCE_RING_MAX);
  assert.equal(ring[ring.length - 1].n, SESSION_PRESENCE_RING_MAX + 5);
});

test('presence summary: collector ignores events before begin and after finalize', () => {
  const s = memoryStorage();
  const c = new SessionPresenceCollector({ storage: s, now: () => 0, log: () => {} });
  c.noteLeave(60_000);
  c.noteUserPause();
  c.noteExtended();
  assert.equal(c.peek({ actualSeconds: 600 }), null);
  assert.equal(c.finalize({ actualSeconds: 600 }), null);
  assert.equal(s.map.size, 0);

  c.begin();
  c.noteLeave(60_000);
  const summary = c.finalize({ actualSeconds: 600 });
  assert.equal(summary.leaveCount, 1);
  assert.equal(c.finalize({ actualSeconds: 600 }), null);
  assert.equal(readSessionPresenceRing(s).length, 1);
  assert.equal(c.takePendingLabel(), SESSION_PRESENCE_LABELS.SETTLED);
  assert.equal(c.takePendingLabel(), null);
});

test('presence summary: backward clock during open away does not count a negative leave', () => {
  let now = 100_000;
  const c = new SessionPresenceCollector({ storage: memoryStorage(), now: () => now, log: () => {} });
  c.begin();
  c.noteAwayStart();
  c.noteAwayStart();
  now = 10_000;
  assert.equal(c.peek({ actualSeconds: 600 }).leaveCount, 0);
  now = 100_000 + 19_999;
  assert.equal(c.peek({ actualSeconds: 600 }).leaveCount, 0);
  now = 100_000 + 20_000;
  assert.equal(c.peek({ actualSeconds: 600 }).leaveCount, 1);
});

test('presence summary: non-finite leave durations and throwing log never break finalize', () => {
  const s = memoryStorage();
  const c = new SessionPresenceCollector({
    storage: s,
    now: () => 0,
    log: () => {
      throw new Error('log failed');
    }
  });
  c.begin();
  for (const ms of [NaN, Infinity, undefined, null, '99999', -50_000, 19_999]) c.noteLeave(ms);
  c.noteLeave(25_000);
  assert.throws(() => c.finalize({ actualSeconds: 600 }), /log failed/);
});

test('presence summary: resume clears an open away (tray hide) without counting it', () => {
  let now = 0;
  const c = new SessionPresenceCollector({ storage: memoryStorage(), now: () => now, log: () => {} });
  c.begin();
  c.noteAwayStart();
  now = 120_000;
  c.noteAwayResume();
  assert.equal(c.peek({ actualSeconds: 600 }).leaveCount, 0);
  c.noteUserPause();
  c.noteUserPause();
  c.noteExtended();
  const p = c.peek({ actualSeconds: 600 });
  assert.equal(p.pauseCount, 2);
  assert.equal(p.extended, true);
});

test('presence summary: begin resets pending label and memory from a previous sit', () => {
  const c = new SessionPresenceCollector({ storage: memoryStorage(), now: () => 0, log: () => {} });
  c.begin();
  c.noteUserPause();
  c.finalize({ actualSeconds: 600, endedEarly: true });
  c.begin();
  assert.equal(c.takePendingLabel(), null);
  const p = c.peek({ actualSeconds: 600 });
  assert.equal(p.pauseCount, 0);
  assert.equal(p.endedEarly, false);
});
