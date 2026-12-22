/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for the awaken check-in / intervention orchestrators,
// mindful & in-app reminder controllers and the Honesty check-in / bridge
// controllers. Pure Node, no DOM, no network.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decideAwakenMidCheckIn,
  decideAwakenEndCheckIn,
  awakenCheckInCopyIsForbidden,
  AWAKEN_CHECKIN_MID_DAILY_MAX
} from './AwakenCheckInOrchestrator.js';
import {
  InterventionOrchestrator,
  decideAwakenInvite,
  AWAKEN_STATES,
  AWAKEN_COOLDOWN_MS,
  AWAKEN_HOUR_MS
} from './InterventionOrchestrator.js';
import { MindfulReminderController } from './MindfulReminderController.js';
import {
  InAppReminderBannerController,
  isReminderBusySession
} from './InAppReminderBannerController.js';
import { HonestyCheckInController } from './HonestyCheckInController.js';
import { HonestyBridgeCtaController } from './HonestyBridgeCtaController.js';
import { DailyCompletionStore } from './DailyCompletionStore.js';
import { FocusSessionEndStore } from './FocusSessionEndStore.js';
import { StateManager, STATES } from './StateManager.js';

// ---------- helpers ----------

function memStorage() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: (k) => values.delete(k)
  };
}

function honestyUi() {
  return {
    handlers: {},
    phase: 'hidden',
    breathStarts: 0,
    hide() {
      this.phase = 'hidden';
    },
    hideIdleEntry() {},
    showIdleEntry() {},
    showDurationChoices() {
      this.phase = 'duration';
    },
    startBreathGuide() {
      this.breathStarts += 1;
      this.phase = 'breath';
    }
  };
}

function honestySetup(extra = {}) {
  const storage = memStorage();
  const now = () => new Date(2026, 6, 16, 12);
  const store = new DailyCompletionStore({ storage, now });
  const focusSessionEndStore = new FocusSessionEndStore({ storage, now });
  const stateManager = new StateManager();
  const ui = honestyUi();
  const calls = { complete: [], practice: [], recorded: [], notify: 0, notifyRecorded: 0 };
  const controller = new HonestyCheckInController({
    store,
    focusSessionEndStore,
    stateManager,
    emotionController: { playEmotion() {} },
    ui,
    notifyUser: () => {
      calls.notify += 1;
    },
    notifyRecorded: () => {
      calls.notifyRecorded += 1;
    },
    onCheckInComplete: (d) => calls.complete.push(d),
    onPracticeDay: (d) => calls.practice.push(d),
    onSessionRecorded: (d) => calls.recorded.push(d),
    now,
    ...extra
  });
  stateManager.setState(STATES.IDLE);
  return { controller, store, stateManager, ui, calls };
}

function mindfulSetup({ now = () => Date.now() } = {}) {
  const shown = [];
  const quotaManager = { tryConsume: () => true };
  const emotionController = {
    getCurrentEmotionKey: () => 'idle',
    playEmotion() {}
  };
  const controller = new MindfulReminderController({
    quotaManager,
    emotionController,
    toast: {
      show(m) {
        shown.push(m);
        return true;
      }
    },
    getCopy: (k) => k,
    random: () => 0,
    now
  });
  return { controller, shown };
}

function bridgeSetup(overrides = {}) {
  const log = [];
  const ui = {
    handlers: {},
    show: () => log.push('show'),
    hide: () => log.push('hide')
  };
  const c = new HonestyBridgeCtaController({
    ui,
    onAccept: () => log.push('accept'),
    onDecline: () => log.push('decline'),
    onShown: () => log.push('shown'),
    onHidden: () => log.push('hidden'),
    trackEvent: (e) => log.push(e),
    schedule: () => 1,
    cancelSchedule: () => {},
    ...overrides
  });
  return { c, ui, log };
}

// ---------- AwakenCheckInOrchestrator ----------

test('Awaken mid check-in: repeated identical triggers are idempotent decisions', () => {
  const input = { focusing: true, mutationCandidate: true, midCountToday: 0 };
  const a = decideAwakenMidCheckIn(input);
  const b = decideAwakenMidCheckIn(input);
  assert.deepEqual(a, { show: true, phase: 'mid' });
  assert.deepEqual(b, a);
  // once visible, a concurrent second trigger is denied (slot taken)
  assert.deepEqual(
    decideAwakenMidCheckIn({ ...input, checkInVisible: true }),
    { show: false, reason: 'already-visible' }
  );
});

test('Awaken mid check-in: daily cap boundary and non-finite explicit counts', () => {
  const base = { focusing: true, mutationCandidate: true };
  assert.equal(
    decideAwakenMidCheckIn({ ...base, midCountToday: AWAKEN_CHECKIN_MID_DAILY_MAX - 1 }).show,
    true
  );
  assert.equal(
    decideAwakenMidCheckIn({ ...base, midCountToday: AWAKEN_CHECKIN_MID_DAILY_MAX }).reason,
    'daily-cap'
  );
  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, 'x', null]) {
    const d = decideAwakenMidCheckIn({ ...base, midCountToday: bad });
    assert.equal(typeof d.show, 'boolean', String(bad));
  }
});

test('Awaken mid check-in: priority of deny reasons and empty input', () => {
  assert.equal(decideAwakenMidCheckIn().reason, 'not-focusing');
  assert.equal(decideAwakenMidCheckIn({ focusing: true }).reason, 'no-mutation');
  assert.equal(
    decideAwakenMidCheckIn({ focusing: true, inviteVisible: true, checkInVisible: true }).reason,
    'invite-visible'
  );
});

test('Awaken end check-in: offered-once per session and reflection gating', () => {
  assert.equal(decideAwakenEndCheckIn().reason, 'reflection-closed');
  assert.deepEqual(decideAwakenEndCheckIn({ reflectionOpen: true }), { show: true, phase: 'end' });
  assert.equal(
    decideAwakenEndCheckIn({ reflectionOpen: true, endOfferedForSession: true }).reason,
    'already-offered'
  );
  assert.equal(
    decideAwakenEndCheckIn({ reflectionOpen: true, checkInVisible: true }).reason,
    'already-visible'
  );
});

test('Awaken forbidden copy check tolerates non-string input', () => {
  for (const v of [undefined, null, 0, {}, []]) {
    assert.equal(awakenCheckInCopyIsForbidden(v), false);
  }
  assert.equal(awakenCheckInCopyIsForbidden('your score'), true);
});

// ---------- InterventionOrchestrator ----------

const awayOk = {
  focusing: true,
  displayEligible: true,
  refocusSlotConsumed: true
};

test('Intervention decide: repeated decide calls do not consume the hour slot by themselves', () => {
  let now = 1_000_000;
  const o = new InterventionOrchestrator({ now: () => now });
  o.startSession('here-and-now');
  assert.equal(o.decide(awayOk).show, true);
  assert.equal(o.decide(awayOk).show, true);
  assert.equal(o.hourCount, 0);
});

test('Intervention: shown invite starts cooldown and hour cap; second invite blocked', () => {
  let now = 1_000_000;
  const o = new InterventionOrchestrator({ now: () => now });
  o.startSession('here-and-now');
  assert.equal(o.decide(awayOk).show, true);
  o.noteInviteShown();
  now += 1000;
  assert.equal(o.decide({ ...awayOk, inviteVisible: true }).reason, 'already-visible');
  assert.equal(o.decide(awayOk).show, false);
  now += AWAKEN_COOLDOWN_MS;
  assert.equal(o.decide(awayOk).reason, 'hour-cap');
  now += AWAKEN_HOUR_MS;
  assert.equal(o.decide(awayOk).show, true);
});

test('Intervention: wall-clock regression does not lock cooldown or hour window forever', () => {
  let now = 10_000_000;
  const o = new InterventionOrchestrator({ now: () => now });
  o.startSession('here-and-now');
  o.noteInviteShown();
  now -= 60 * 60 * 1000; // clock jumps back an hour
  const d = o.decide(awayOk);
  assert.equal(d.show, true, JSON.stringify(d));
});

test('Intervention: non-finite clock values do not throw or poison state', () => {
  let now = Number.NaN;
  const o = new InterventionOrchestrator({ now: () => now });
  o.startSession('here-and-now');
  o.noteInviteShown();
  now = 5_000_000;
  const d = o.decide(awayOk);
  assert.equal(typeof d.show, 'boolean');
});

test('Intervention decideAwakenInvite: abnormal inputs deny safely', () => {
  assert.equal(decideAwakenInvite().reason, 'not-focusing');
  assert.equal(decideAwakenInvite({ ...awayOk, now: Number.NaN }).show, true);
  assert.equal(decideAwakenInvite({ ...awayOk, hourCount: Number.NaN }).show, true);
  assert.equal(
    decideAwakenInvite({ ...awayOk, kind: 'extend' }).reason,
    'here-and-now-no-extend'
  );
});

test('Intervention: stopSession resets state and extend hold', () => {
  const o = new InterventionOrchestrator({ now: () => 1 });
  o.startSession('flow');
  o.markExtendOffered();
  o.stopSession();
  assert.equal(o.state, AWAKEN_STATES.NEUTRAL);
  assert.equal(o.extendOfferedThisTarget, false);
  o.startSession('flow');
  assert.equal(o.extendOfferedThisTarget, false);
});

// ---------- MindfulReminderController ----------

test('Mindful: update after stopSession is a no-op (no late reminders)', () => {
  const { controller, shown } = mindfulSetup();
  controller.startSession();
  controller.stopSession();
  controller.update(10 * 60 * 60);
  assert.deepEqual(shown, []);
  controller.handleAttentionReturn({ durationMs: 120_000, displayEligible: true });
  assert.equal(controller.getSessionStats().candidateDepartureCount, 0);
});

test('Mindful: mindful milestone fires once per session even with huge deltas', () => {
  const { controller, shown } = mindfulSetup();
  controller.startSession();
  controller.update(20 * 60);
  controller.update(20 * 60);
  controller.update(1);
  assert.equal(shown.filter((m) => m === 'MINDFUL_FOCUS_MILESTONE').length, 1);
});

test('Mindful: repeated startSession resets per-session flags without leaking stretch state unexpectedly', () => {
  const { controller, shown } = mindfulSetup();
  controller.startSession();
  controller.update(20 * 60);
  controller.startSession();
  controller.update(20 * 60);
  assert.equal(shown.filter((m) => m === 'MINDFUL_FOCUS_MILESTONE').length, 2);
});

test('Mindful: negative / NaN / Infinity deltas never change elapsed', () => {
  const { controller } = mindfulSetup();
  controller.startSession();
  for (const d of [-1, Number.NaN, Number.POSITIVE_INFINITY, undefined]) controller.update(d);
  assert.equal(controller.sessionElapsedSeconds, 0);
  assert.equal(Number.isFinite(controller.activeStretchSeconds), true);
});

test('Mindful: active Recover rapid double trigger is blocked by cooldown', () => {
  let now = 1_000_000;
  const { controller } = mindfulSetup({ now: () => now });
  controller.startSession();
  assert.equal(controller.triggerActiveRecover().ok, true);
  assert.equal(controller.triggerActiveRecover().reason, 'cooldown');
  controller.stopSession();
  assert.equal(controller.triggerActiveRecover().reason, 'inactive');
});

test('Mindful: stretch onStretchDue returning true suppresses stretch toast', () => {
  const shown = [];
  const c = new MindfulReminderController({
    quotaManager: { tryConsume: () => true },
    emotionController: { getCurrentEmotionKey: () => 'idle', playEmotion() {} },
    toast: { show: (m) => (shown.push(m), true) },
    getCopy: (k) => k,
    random: () => 0,
    onStretchDue: () => true
  });
  c.startSession();
  c.update(2 * 60 * 60);
  assert.equal(shown.includes('STRETCH_REMINDER'), false);
});

// ---------- InAppReminderBannerController ----------

test('Banner: dismiss is sticky across repeated resolves and overlapping busy flips', () => {
  const c = new InAppReminderBannerController();
  const cand = { shouldShow: true, messageKey: 'K' };
  assert.equal(c.resolve(cand).action, 'show');
  c.dismiss();
  c.dismiss();
  for (const busy of [false, true, false, true, false]) {
    assert.equal(c.resolve(cand, { isBusySession: busy }).action, 'hide');
  }
  c.resetPageSession();
  assert.equal(c.resolve(cand).action, 'show');
});

test('Banner: malformed candidates hide safely', () => {
  const c = new InAppReminderBannerController();
  // Producer (evaluateInAppReminderBanner) always yields a boolean shouldShow.
  for (const cand of [undefined, null, {}, { shouldShow: false, messageKey: 'K' }]) {
    const d = c.resolve(cand);
    assert.equal(d.action, 'hide', JSON.stringify(cand));
  }
});

test('Banner: defer policy pending is dropped when candidate becomes ineligible', () => {
  const c = new InAppReminderBannerController({ busyPolicy: 'defer' });
  const cand = { shouldShow: true, messageKey: 'K' };
  assert.equal(c.resolve(cand, { isBusySession: true }).deferred, true);
  assert.equal(c.resolve({ shouldShow: false }, { isBusySession: false }).action, 'hide');
  assert.equal(c.pendingAfterSession, false);
  assert.equal(c.resolve(cand).action, 'show');
});

test('Banner: suppress busy never queues a deferred show', () => {
  const c = new InAppReminderBannerController();
  const cand = { shouldShow: true, messageKey: 'K' };
  c.resolve(cand, { isBusySession: true });
  c.resolve(cand, { isBusySession: true });
  assert.equal(c.pendingAfterSession, false);
  assert.equal(isReminderBusySession({ state: 'IDLE' }), false);
  assert.equal(isReminderBusySession({ state: 'IDLE', microRitualOpen: true }), true);
});

// ---------- HonestyCheckInController ----------

test('Honesty: rapid double duration select starts only one breath guide', () => {
  const { controller, ui } = honestySetup();
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(10);
  ui.handlers.onDurationSelect(20);
  assert.equal(ui.breathStarts, 1);
  assert.equal(controller._pendingMinutes, 10);
});

test('Honesty: duplicate breath-complete callback records only once', () => {
  const { controller, store, ui, calls } = honestySetup();
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(20);
  ui.handlers.onBreathComplete();
  const warn = console.warn;
  console.warn = () => {};
  try {
    ui.handlers.onBreathComplete();
  } finally {
    console.warn = warn;
  }
  assert.equal(store.getTodaySessions().length, 1);
  assert.equal(calls.complete.length, 1);
});

test('Honesty: after recording, flow stays locked until endCheckInFlow; then re-entry works', () => {
  const { controller, store, ui } = honestySetup();
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(10);
  ui.handlers.onBreathComplete();
  assert.equal(controller._busy, true);
  ui.handlers.onIdleEntryClick();
  ui.handlers.onDurationSelect(30);
  assert.equal(ui.breathStarts, 1);
  controller.endCheckInFlow();
  controller.endCheckInFlow();
  assert.equal(controller._busy, false);
  controller.openDurationChoices();
  ui.handlers.onDurationSelect(30);
  ui.handlers.onBreathComplete();
  assert.equal(store.getTodaySessions().length, 2);
});

test('Honesty: invalid duration values abort without recording', () => {
  for (const bad of [Number.NaN, -5, 0, 'abc', undefined]) {
    const { controller, store, ui } = honestySetup();
    controller.openDurationChoices();
    ui.handlers.onDurationSelect(bad);
    const warn = console.warn;
    console.warn = () => {};
    try {
      ui.handlers.onBreathComplete();
    } finally {
      console.warn = warn;
    }
    assert.equal(store.getTodaySessions().length, 0, String(bad));
    assert.equal(controller._busy, false, String(bad));
  }
});

test('Honesty: duration select ignored while FOCUSING; dormant sync ignored mid-flow', () => {
  const { controller, stateManager, ui } = honestySetup();
  controller.openDurationChoices();
  stateManager.setState(STATES.FOCUSING);
  ui.handlers.onDurationSelect(10);
  assert.equal(ui.breathStarts, 0);
  stateManager.setState(STATES.IDLE);
  ui.handlers.onDurationSelect(10);
  controller.syncDormantState({ forceDormant: true });
  assert.notEqual(stateManager.state, STATES.DORMANT);
});

// ---------- HonestyBridgeCtaController ----------

test('Bridge: repeated completion calls keep a single visible bridge; answers fire once', () => {
  const { c, ui, log } = bridgeSetup();
  c.onHonestyCheckInComplete();
  c.onHonestyCheckInComplete();
  assert.equal(c.isVisible(), true);
  ui.handlers.onYes();
  ui.handlers.onYes();
  ui.handlers.onNo();
  assert.equal(log.filter((x) => x === 'accept').length, 1);
  assert.equal(log.filter((x) => x === 'decline').length, 0);
  assert.equal(log.filter((x) => x === 'hidden').length, 1);
  assert.equal(c.isVisible(), false);
});

test('Bridge: answer before reveal is ignored; hide when not visible does not fire onHidden', () => {
  const { c, ui, log } = bridgeSetup();
  ui.handlers.onYes();
  ui.handlers.onNo();
  assert.deepEqual(log, []);
  c.hide();
  // ui.hide() is idempotent; controller must not report a hidden transition
  assert.equal(log.includes('hidden'), false);
  assert.equal(log.includes('accept') || log.includes('decline'), false);
  assert.equal(c.isVisible(), false);
});

test('Bridge: cancelPending while visible does not dismiss; later answer still works once', () => {
  const { c, ui, log } = bridgeSetup();
  c.onHonestyCheckInComplete();
  c.cancelPending();
  assert.equal(c.isVisible(), true);
  ui.handlers.onNo();
  assert.equal(log.filter((x) => x === 'decline').length, 1);
});

test('Honesty: re-entrant onCheckInComplete that reopens choices does not double record', () => {
  let ctl;
  let reopened = 0;
  const setup = honestySetup({
    onCheckInComplete: () => {
      reopened += 1;
      ctl.openDurationChoices({ force: true });
    }
  });
  ctl = setup.controller;
  ctl.openDurationChoices();
  setup.ui.handlers.onDurationSelect(10);
  setup.ui.handlers.onBreathComplete();
  assert.equal(reopened, 1);
  assert.equal(setup.store.getTodaySessions().length, 1);
});

test('Bridge: hide after reveal fires onHidden once; re-offer after hide works', () => {
  const { c, log } = bridgeSetup();
  c.onHonestyCheckInComplete();
  c.hide();
  c.hide();
  assert.equal(log.filter((x) => x === 'hidden').length, 1);
  c.onHonestyCheckInComplete();
  assert.equal(c.isVisible(), true);
});

test('Bridge: throwing onAccept does not leave bridge visible or re-answerable', () => {
  const { c, ui, log } = bridgeSetup({
    onAccept: () => {
      throw new Error('boom');
    }
  });
  c.onHonestyCheckInComplete();
  assert.throws(() => ui.handlers.onYes(), /boom/);
  assert.equal(c.isVisible(), false);
  ui.handlers.onYes();
  assert.equal(log.filter((x) => x === 'hidden').length, 1);
});
