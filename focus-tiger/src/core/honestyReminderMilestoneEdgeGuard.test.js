/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: alwaysOnTopBridge / HonestyBridgeCtaController /
 * HonestyCheckInController / InAppReminderBannerController /
 * MindfulReminderController / Milestone.
 *
 * Pure Node, compatible with Node 20 and Node 24. No storage key literals:
 * stores receive in-memory doubles only.
 */

import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  canUseAlwaysOnTop,
  readAlwaysOnTopEnabled,
  writeAlwaysOnTopEnabled
} from './alwaysOnTopBridge.js';
import {
  HonestyBridgeCtaController,
  shouldOfferHonestyBridge
} from './HonestyBridgeCtaController.js';
import {
  HonestyCheckInController,
  resolveHonestyBreathMs,
  focusLevelForHonestyMinutes,
  HONESTY_BREATH_MS,
  HONESTY_BREATH_MS_MIN
} from './HonestyCheckInController.js';
import {
  InAppReminderBannerController,
  isReminderBusySession,
  resolveBusySessionPolicy
} from './InAppReminderBannerController.js';
import {
  MindfulReminderController,
  ACTIVE_RECOVER_COOLDOWN_MS
} from './MindfulReminderController.js';
import { Milestone } from './Milestone.js';
import { DailyCompletionStore } from './DailyCompletionStore.js';
import { FocusSessionEndStore } from './FocusSessionEndStore.js';
import { StateManager, STATES } from './StateManager.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key)
  };
}

function createQuotaStorage() {
  return {
    getItem: () => null,
    setItem: () => {
      const err = new Error('quota');
      err.name = 'QuotaExceededError';
      throw err;
    },
    removeItem: () => {}
  };
}

// ---------------------------------------------------------------- alwaysOnTop

function desktopGlobal(overrides = {}) {
  const state = { value: false, sets: [] };
  const shell = {
    isDesktop: true,
    getAlwaysOnTop: async () => state.value,
    setAlwaysOnTop: async (v) => {
      state.sets.push(v);
      state.value = v === true;
      return state.value;
    },
    ...overrides
  };
  return { globalObj: { desktopShell: shell }, state };
}

test('alwaysOnTop: null / primitive / non-desktop globals degrade to off', async () => {
  for (const g of [null, undefined, 0, 'x', {}, { desktopShell: null }, { desktopShell: 3 }, { desktopShell: () => {} }]) {
    assert.equal(canUseAlwaysOnTop(g), false);
    assert.equal(await readAlwaysOnTopEnabled(g), false);
    assert.deepEqual(await writeAlwaysOnTopEnabled(true, g), { enabled: false, saved: false });
  }
  const web = { desktopShell: { isDesktop: false, getAlwaysOnTop: async () => true, setAlwaysOnTop: async () => true } };
  assert.equal(canUseAlwaysOnTop(web), false);
  assert.equal(await readAlwaysOnTopEnabled(web), false);
});

test('alwaysOnTop: desktopShell getter throwing SecurityError degrades to off', async () => {
  const g = {
    get desktopShell() {
      throw new Error('SecurityError');
    }
  };
  assert.equal(canUseAlwaysOnTop(g), false);
  assert.equal(await readAlwaysOnTopEnabled(g), false);
  assert.deepEqual(await writeAlwaysOnTopEnabled(true, g), { enabled: false, saved: false });
});

test('alwaysOnTop: IPC rejection on read/write is isolated', async () => {
  const r = desktopGlobal({
    getAlwaysOnTop: async () => {
      throw new Error('ipc read');
    }
  });
  assert.equal(await readAlwaysOnTopEnabled(r.globalObj), false);

  const w = desktopGlobal({
    setAlwaysOnTop: async () => {
      throw new Error('ipc write');
    }
  });
  assert.deepEqual(await writeAlwaysOnTopEnabled(true, w.globalObj), { enabled: false, saved: false });
  assert.deepEqual(await writeAlwaysOnTopEnabled(false, w.globalObj), { enabled: true, saved: false });

  const sync = desktopGlobal({
    setAlwaysOnTop: () => {
      throw new Error('sync throw');
    }
  });
  assert.deepEqual(await writeAlwaysOnTopEnabled(true, sync.globalObj), { enabled: false, saved: false });
});

test('alwaysOnTop: missing setter reports not saved; non-true replies read as off', async () => {
  const noSetter = desktopGlobal({ setAlwaysOnTop: undefined });
  assert.equal(canUseAlwaysOnTop(noSetter.globalObj), true);
  assert.deepEqual(await writeAlwaysOnTopEnabled(true, noSetter.globalObj), { enabled: false, saved: false });

  const weird = desktopGlobal({
    getAlwaysOnTop: async () => 1,
    setAlwaysOnTop: async () => 'true'
  });
  assert.equal(await readAlwaysOnTopEnabled(weird.globalObj), false);
  assert.deepEqual(await writeAlwaysOnTopEnabled(true, weird.globalObj), { enabled: false, saved: true });
});

test('alwaysOnTop: repeated same-value writes are idempotent; truthy input coerced', async () => {
  const d = desktopGlobal();
  assert.deepEqual(await writeAlwaysOnTopEnabled(1, d.globalObj), { enabled: true, saved: true });
  assert.deepEqual(await writeAlwaysOnTopEnabled('yes', d.globalObj), { enabled: true, saved: true });
  assert.deepEqual(await writeAlwaysOnTopEnabled(true, d.globalObj), { enabled: true, saved: true });
  assert.equal(await readAlwaysOnTopEnabled(d.globalObj), true);
  assert.deepEqual(await writeAlwaysOnTopEnabled(0, d.globalObj), { enabled: false, saved: true });
  assert.deepEqual(await writeAlwaysOnTopEnabled(null, d.globalObj), { enabled: false, saved: true });
  assert.deepEqual(d.state.sets, [true, true, true, false, false]);
});

test('alwaysOnTop: concurrent writes settle on the last resolved value without throwing', async () => {
  const d = desktopGlobal();
  const results = await Promise.all([
    writeAlwaysOnTopEnabled(true, d.globalObj),
    writeAlwaysOnTopEnabled(false, d.globalObj),
    writeAlwaysOnTopEnabled(true, d.globalObj)
  ]);
  for (const r of results) assert.equal(r.saved, true);
  assert.equal(typeof (await readAlwaysOnTopEnabled(d.globalObj)), 'boolean');
});

// ---------------------------------------------------------- HonestyBridgeCta

function bridgeUi() {
  return {
    handlers: {},
    shows: 0,
    hides: 0,
    show() {
      this.shows += 1;
    },
    hide() {
      this.hides += 1;
    }
  };
}

test('honesty bridge: shouldOfferHonestyBridge only treats strict true as busy', () => {
  assert.equal(shouldOfferHonestyBridge(), true);
  assert.equal(shouldOfferHonestyBridge({}), true);
  assert.equal(shouldOfferHonestyBridge({ busy: true }), false);
  assert.equal(shouldOfferHonestyBridge({ busy: 'yes' }), true);
  assert.equal(shouldOfferHonestyBridge({ busy: 1 }), true);
});

test('honesty bridge: answers before reveal and repeated reveal are safe', () => {
  const ui = bridgeUi();
  const events = [];
  let accepted = 0;
  let declined = 0;
  const c = new HonestyBridgeCtaController({
    ui,
    onAccept: () => {
      accepted += 1;
    },
    onDecline: () => {
      declined += 1;
    },
    trackEvent: (e) => events.push(e)
  });
  ui.handlers.onYes();
  ui.handlers.onNo();
  assert.equal(accepted, 0);
  assert.equal(declined, 0);

  c.onHonestyCheckInComplete();
  c.onHonestyCheckInComplete();
  assert.equal(c.isVisible(), true);
  assert.equal(ui.shows, 2);
  ui.handlers.onYes();
  ui.handlers.onYes();
  ui.handlers.onNo();
  assert.equal(accepted, 1);
  assert.equal(declined, 0);
  assert.equal(c.isVisible(), false);
  assert.deepEqual(events, [
    'dormant_bridge_shown',
    'dormant_bridge_shown',
    'dormant_bridge_accepted'
  ]);
});

test('honesty bridge: hide() is idempotent for onHidden; cancelPending clears stale timer', () => {
  const ui = bridgeUi();
  let hidden = 0;
  const cancelled = [];
  const c = new HonestyBridgeCtaController({
    ui,
    onAccept: () => {},
    onHidden: () => {
      hidden += 1;
    },
    cancelSchedule: (id) => cancelled.push(id)
  });
  c.hide();
  assert.equal(hidden, 0);
  c.onHonestyCheckInComplete();
  c._pendingTimer = 42;
  c.hide();
  c.hide();
  assert.equal(hidden, 1);
  assert.deepEqual(cancelled, [42]);
  assert.equal(c._pendingTimer, null);
  assert.equal(c.isVisible(), false);
});

test('honesty bridge: omitted optional callbacks fall back to no-op defaults', () => {
  const ui = bridgeUi();
  const c = new HonestyBridgeCtaController({ ui, onAccept: () => {} });
  for (const k of ['onDecline', 'onShown', 'onHidden', 'trackEvent']) {
    assert.equal(typeof c[k], 'function');
  }
  c.onHonestyCheckInComplete();
  ui.handlers.onNo();
  assert.equal(c.isVisible(), false);
  c.onHonestyCheckInComplete();
  c.hide();
  assert.equal(c.isVisible(), false);
});

test('honesty bridge: optional store markShown is called on reveal', () => {
  const ui = bridgeUi();
  let marked = 0;
  const c = new HonestyBridgeCtaController({
    ui,
    store: {
      markShown() {
        marked += 1;
      }
    },
    onAccept: () => {}
  });
  c.onHonestyCheckInComplete();
  assert.equal(marked, 1);
  assert.equal(ui.shows, 1);
});

// ------------------------------------------------------- HonestyCheckIn

function honestyUi() {
  return {
    handlers: {},
    phase: 'hidden',
    breaths: [],
    idleShown: 0,
    hide() {
      this.phase = 'hidden';
    },
    hideIdleEntry() {},
    showIdleEntry() {
      this.idleShown += 1;
    },
    showPrompt() {
      this.phase = 'prompt';
    },
    showDurationChoices() {
      this.phase = 'duration';
    },
    startBreathGuide(ms) {
      this.phase = 'breath';
      this.breaths.push(ms);
    },
    showThanks() {
      this.phase = 'thanks';
    }
  };
}

function honestySetup({ storage = createStorage(), extra = {} } = {}) {
  const now = () => new Date(2026, 11, 22, 12);
  const store = new DailyCompletionStore({ storage, now });
  const focusSessionEndStore = new FocusSessionEndStore({ storage, now });
  const stateManager = new StateManager();
  const ui = honestyUi();
  const hooks = { complete: [], practice: [], recorded: [], notify: 0, recordedToast: 0 };
  const controller = new HonestyCheckInController({
    store,
    focusSessionEndStore,
    stateManager,
    emotionController: { playEmotion() {} },
    ui,
    onCheckInComplete: (d) => hooks.complete.push(d),
    onPracticeDay: (d) => hooks.practice.push(d),
    onSessionRecorded: (d) => hooks.recorded.push(d),
    notifyUser: () => {
      hooks.notify += 1;
    },
    notifyRecorded: () => {
      hooks.recordedToast += 1;
    },
    now,
    ...extra
  });
  return { controller, store, stateManager, ui, hooks };
}

const savedLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
afterEach(() => {
  if (savedLocation) Object.defineProperty(globalThis, 'location', savedLocation);
  else delete globalThis.location;
});

test('honesty breath ms: malformed search strings fall back or clamp', () => {
  for (const s of [undefined, null, 42, {}, '?honestyBreathMs=NaN', '?honestyBreathMs=Infinity', '?honestyBreathMs=-Infinity']) {
    const v = resolveHonestyBreathMs(s ?? '');
    assert.ok(Number.isFinite(v));
    assert.ok(v >= HONESTY_BREATH_MS_MIN && v <= HONESTY_BREATH_MS);
  }
  assert.equal(resolveHonestyBreathMs('?honestyBreathMs=-20'), HONESTY_BREATH_MS_MIN);
  assert.equal(resolveHonestyBreathMs('?honestyBreathMs=501.6'), 502);
});

test('honesty focus level: non-finite / negative minutes map to lowest level', () => {
  for (const m of [NaN, undefined, null, -10, 'abc']) {
    assert.equal(focusLevelForHonestyMinutes(m), 0.3);
  }
  assert.equal(focusLevelForHonestyMinutes(Infinity), 1);
  assert.equal(focusLevelForHonestyMinutes(30), 1);
  assert.equal(focusLevelForHonestyMinutes(29.9), 0.7);
});

test('honesty ctor: invalid breathMs falls back to default or clamps to minimum', () => {
  assert.equal(honestySetup({ extra: { breathMs: NaN } }).controller.breathMs, HONESTY_BREATH_MS);
  assert.equal(honestySetup({ extra: { breathMs: Infinity } }).controller.breathMs, HONESTY_BREATH_MS);
  assert.equal(honestySetup({ extra: { breathMs: -5 } }).controller.breathMs, HONESTY_BREATH_MS_MIN);
});

test('honesty: malformed duration selections never record and reopen choices', () => {
  for (const mins of [NaN, -5, 0, Infinity, '20', null, undefined]) {
    const { controller, store, ui, hooks } = honestySetup();
    controller.openDurationChoices();
    ui.handlers.onDurationSelect(mins);
    assert.equal(ui.phase, 'breath');
    ui.handlers.onBreathComplete();
    assert.equal(store.getTodaySessions().length, 0, String(mins));
    assert.equal(hooks.complete.length, 0);
    assert.equal(hooks.notify, 1);
    assert.equal(hooks.recordedToast, 0);
    assert.equal(ui.phase, 'duration');
  }
});

test('honesty: quota failure while recording still completes flow in memory', () => {
  const { controller, store, ui, hooks } = honestySetup({ storage: createQuotaStorage() });
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(20);
  ui.handlers.onBreathComplete();
  assert.equal(hooks.complete.length, 1);
  assert.equal(hooks.complete[0].durationMinutes, 20);
  assert.equal(hooks.recordedToast, 1);
  assert.equal(store.getTodaySessions().length, 1);
});

test('honesty: duplicate duration click during breath is ignored', () => {
  const { controller, ui } = honestySetup();
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(10);
  ui.handlers.onDurationSelect(30);
  assert.deepEqual(ui.breaths, [HONESTY_BREATH_MS]);
  ui.handlers.onBreathComplete();
  assert.equal(controller._pendingMinutes, null);
});

test('honesty: breath guide uses constructor breathMs when location is absent; endCheckInFlow resets flags', () => {
  delete globalThis.location;
  const { controller, ui } = honestySetup({ extra: { breathMs: 1500 } });
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(10);
  assert.deepEqual(ui.breaths, [1500]);
  ui.handlers.onBreathComplete();
  assert.equal(controller._checkInFlowOpen, true);
  controller.endCheckInFlow();
  assert.equal(controller._checkInFlowOpen, false);
  assert.equal(controller._busy, false);
  controller.syncIdleEntry();
  assert.equal(ui.idleShown, 1);
});

test('honesty: applyDormantSessionDelta is blocked while check-in flow is open', () => {
  const { controller, stateManager } = honestySetup();
  controller.openDurationChoices();
  controller.applyDormantSessionDelta('enter-dormant');
  assert.notEqual(stateManager.state, STATES.DORMANT);
  controller.endCheckInFlow();
  controller.applyDormantSessionDelta('enter-dormant');
  assert.equal(stateManager.state, STATES.DORMANT);
  controller.applyDormantSessionDelta('leave-dormant');
  assert.equal(stateManager.state, STATES.IDLE);
  controller.applyDormantSessionDelta('stay');
  assert.equal(stateManager.state, STATES.IDLE);
});

// ----------------------------------------------------- InAppReminderBanner

const CAND = { shouldShow: true, messageKey: 'reminder.gentle_waiting' };

test('banner: null / undefined / malformed candidates hide without throwing', () => {
  const c = new InAppReminderBannerController();
  for (const cand of [null, undefined, {}, { shouldShow: false, messageKey: 'x' }, { shouldShow: 0 }]) {
    assert.deepEqual(c.resolve(cand), { action: 'hide', messageKey: null });
  }
  assert.deepEqual(c.resolve(), { action: 'hide', messageKey: null });
});

test('banner: busy detection tolerates missing ctx and unknown states', () => {
  assert.equal(isReminderBusySession(), false);
  assert.equal(isReminderBusySession({ state: 'IDLE' }), false);
  assert.equal(isReminderBusySession({ state: 'focusing' }), false);
  assert.equal(isReminderBusySession({ state: 'FOCUSING' }), true);
  assert.equal(isReminderBusySession({ microRitualOpen: true }), true);
  assert.equal(resolveBusySessionPolicy(), 'hide');
  assert.equal(resolveBusySessionPolicy('constructor'), 'hide');
  assert.equal(resolveBusySessionPolicy('__proto__'), 'hide');
  assert.equal(resolveBusySessionPolicy('defer'), 'defer');
});

test('banner: repeated resolves are idempotent; dismiss is permanent for page session until reset', () => {
  const c = new InAppReminderBannerController();
  const a = c.resolve(CAND);
  const b = c.resolve(CAND);
  assert.deepEqual(a, { action: 'show', messageKey: CAND.messageKey });
  assert.deepEqual(b, a);
  c.dismiss();
  c.dismiss();
  assert.equal(c.resolve(CAND).action, 'hide');
  assert.equal(c.resolve(CAND, { isBusySession: true }).action, 'hide');
  c.resetPageSession();
  assert.equal(c.resolve(CAND).action, 'show');
});

test('banner: defer policy pending is dropped when candidate becomes ineligible', () => {
  const c = new InAppReminderBannerController({ busyPolicy: 'defer' });
  assert.deepEqual(c.resolve(CAND, { isBusySession: true }), { action: 'hide', messageKey: null, deferred: true });
  assert.equal(c.pendingAfterSession, true);
  assert.equal(c.resolve({ shouldShow: false }).action, 'hide');
  assert.equal(c.pendingAfterSession, false);
  assert.equal(c.resolve(CAND).action, 'show');
});

test('banner: suppress policy never queues while busy', () => {
  const c = new InAppReminderBannerController({ busyPolicy: 'weird' });
  assert.equal(c.resolve(CAND, { isBusySession: true }).action, 'hide');
  assert.equal(c.pendingAfterSession, false);
  assert.equal(c.resolve(CAND).action, 'show');
});

// ------------------------------------------------------- MindfulReminder

function mindfulSetup({ quota = 10, now } = {}) {
  const shown = [];
  const emotions = [];
  let remaining = quota;
  const emotionController = {
    current: 'idle',
    getCurrentEmotionKey() {
      return this.current;
    },
    playEmotion(key, options) {
      emotions.push({ key, options });
    }
  };
  const controller = new MindfulReminderController({
    quotaManager: {
      tryConsume() {
        if (remaining <= 0) return false;
        remaining -= 1;
        return true;
      }
    },
    emotionController,
    toast: {
      show(message) {
        shown.push(message);
        return true;
      }
    },
    getCopy: (key) => key,
    random: () => 0,
    ...(now ? { now } : {})
  });
  return { controller, emotionController, emotions, shown };
}

test('mindful: update before start / after stop / non-finite or negative delta is ignored', () => {
  const { controller, shown } = mindfulSetup();
  controller.update(5000);
  assert.equal(controller.sessionElapsedSeconds, 0);
  controller.startSession();
  for (const d of [NaN, Infinity, -Infinity, -1, undefined, '10']) controller.update(d);
  assert.equal(controller.sessionElapsedSeconds, 0);
  assert.equal(controller.activeStretchSeconds, 0);
  controller.update(30);
  assert.equal(controller.sessionElapsedSeconds, 30);
  controller.stopSession();
  controller.stopSession();
  controller.update(5000);
  assert.equal(controller.sessionElapsedSeconds, 30);
  assert.equal(shown.length, 0);
});

test('mindful: mindful reminder fires once per session; restart resets the flag', () => {
  const { controller, shown } = mindfulSetup();
  controller.startSession();
  controller.update(1200);
  controller.update(10);
  controller.update(600);
  assert.equal(shown.filter((m) => m === 'MINDFUL_FOCUS_MILESTONE').length, 1);
  controller.stopSession();
  controller.startSession();
  controller.update(1200);
  assert.equal(shown.filter((m) => m === 'MINDFUL_FOCUS_MILESTONE').length, 2);
});

test('mindful: quota exhausted silently drops reminder without throwing', () => {
  const { controller, shown } = mindfulSetup({ quota: 0 });
  controller.startSession();
  controller.update(1200);
  assert.equal(shown.length, 0);
  assert.equal(controller.mindfulHandledThisSession, true);
});

test('mindful: wall-clock reader returning non-finite values does not poison elapsed', () => {
  const { controller } = mindfulSetup();
  let elapsed = NaN;
  controller.startSession({ getSessionElapsedSeconds: () => elapsed });
  controller.update(10);
  assert.equal(controller.sessionElapsedSeconds, 0);
  elapsed = -3;
  controller.update(10);
  assert.equal(controller.sessionElapsedSeconds, 0);
  elapsed = 25;
  controller.update(10);
  assert.equal(controller.sessionElapsedSeconds, 25);
});

test('mindful: attention return ignored when inactive; empty event only counts candidate', () => {
  const { controller } = mindfulSetup();
  controller.handleAttentionReturn({ displayEligible: true });
  assert.deepEqual(controller.getSessionStats(), { candidateDepartureCount: 0, refocusHandledThisSession: 0 });
  controller.startSession();
  controller.handleAttentionReturn({});
  assert.deepEqual(controller.getSessionStats(), { candidateDepartureCount: 1, refocusHandledThisSession: 0 });
  controller.handleAttentionReturn({ displayEligible: true });
  controller.handleAttentionReturn({ displayEligible: true });
  assert.equal(controller.getSessionStats().refocusHandledThisSession, 1);
});

test('mindful: active Recover unavailable when inactive; cooldown uses injected clock', () => {
  let t = 1_000_000;
  const { controller } = mindfulSetup({ now: () => t });
  assert.equal(controller.triggerActiveRecover().reason, 'inactive');
  assert.equal(controller.acknowledgeActiveRecoverCooldownTap().reason, 'inactive');
  controller.startSession();
  assert.equal(controller.isActiveRecoverAvailable(), true);
  const r = controller.triggerActiveRecover();
  assert.equal(r.ok, true);
  const again = controller.triggerActiveRecover();
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'cooldown');
  assert.ok(again.remainingMs > 0 && again.remainingMs <= ACTIVE_RECOVER_COOLDOWN_MS);
  t += ACTIVE_RECOVER_COOLDOWN_MS;
  assert.equal(controller.isActiveRecoverAvailable(), true);
});

test('mindful: non-finite clock leaves recover cooldown bounded', () => {
  let t = 1_000_000;
  const { controller } = mindfulSetup({ now: () => t });
  controller.startSession();
  controller.triggerActiveRecover();
  t = NaN;
  const rem = controller.getActiveRecoverCooldownRemainingMs();
  assert.ok(Number.isFinite(rem));
  assert.equal(rem, 0);
});

// ------------------------------------------------------------ Milestone

test('milestone skeleton: getters return 0 and recordSession is a no-op for any input', () => {
  const m = new Milestone(null);
  for (const v of [undefined, NaN, Infinity, -10, 'constructor', '__proto__']) {
    assert.equal(m.recordSession(v), undefined);
  }
  assert.equal(m.getStreakDays(), 0);
  assert.equal(m.getTotalMinutes(), 0);
  const storage = createStorage();
  const m2 = new Milestone(storage);
  assert.equal(m2.storage, storage);
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'), false);
});
