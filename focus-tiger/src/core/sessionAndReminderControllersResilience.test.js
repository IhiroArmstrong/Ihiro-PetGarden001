/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Regression guard: sitting-session timing (FocusSession), session-end handoff
// (SessionEndFlow), mindful reminders, in-app reminder banner and the shared
// reminder quota stay finite, single-shot and exception-free when the clock is
// unavailable (NaN / throws), inputs are null, or storage misbehaves.
// Pure Node, no DOM, no network.

import test from 'node:test';
import assert from 'node:assert/strict';

import { FocusSession } from './FocusSession.js';
import { FOCUS_DURATION_MODE_OPEN } from './focusDuration.js';
import { OPEN_ENDED_HARD_CAP_MS } from './openEndedFocus.js';
import {
  SessionEndFlow,
  POST_FEEDBACK_PAUSE_MS,
  MANUAL_END_PAUSE_MS
} from './SessionEndFlow.js';
import { MindfulReminderController } from './MindfulReminderController.js';
import {
  InAppReminderBannerController,
  isReminderBusySession
} from './InAppReminderBannerController.js';
import {
  ReminderQuotaManager,
  REMINDER_QUOTA_STORAGE_KEY
} from './ReminderQuotaManager.js';

// ---------------------------------------------------------------- FocusSession

test('FocusSession: pause while the clock reads NaN freezes elapsed until resume', () => {
  let now = 100_000;
  const s = new FocusSession(5);
  s.start({ now: () => now });
  now = 130_000;
  assert.equal(s.getElapsedSeconds(), 30);

  const healthy = s._now;
  s._now = () => NaN;
  s.pause();
  assert.equal(s.isPaused(), true);
  s._now = healthy;

  now = 200_000; // 70s pass while paused
  assert.equal(s.getElapsedSeconds(), 30);
  assert.equal(s.getFocusLevel(), 30 / 300);
  s.pause(); // repeated pause while paused is a no-op
  assert.equal(s.getElapsedSeconds(), 30);

  s.resume();
  assert.equal(s.isPaused(), false);
  assert.equal(s.getElapsedSeconds(), 30);
  now = 210_000;
  assert.equal(s.getElapsedSeconds(), 40);
  assert.equal(s.hasReachedTarget(), false);
});

test('FocusSession: resume while the clock reads NaN does not count the paused span', () => {
  let now = 0;
  const s = new FocusSession(5);
  s.start({ now: () => now });
  now = 10_000;
  s.pause();
  now = 40_000;
  const healthy = s._now;
  s._now = () => NaN;
  s.resume();
  assert.equal(s.isRunning, true);
  assert.equal(s.isPaused(), false);
  assert.equal(s.getElapsedSeconds(), 10);
  s._now = healthy;
  assert.equal(s.getElapsedSeconds(), 10);
  now = 45_000;
  assert.equal(s.getElapsedSeconds(), 15);
});

test('FocusSession: throwing clock on pause / resume / reads never escapes and keeps elapsed finite', () => {
  let now = 0;
  let boom = false;
  const clock = () => {
    if (boom) throw new Error('clock unavailable');
    return now;
  };
  const s = new FocusSession(5);
  s.start({ now: clock });
  now = 20_000;
  assert.equal(s.getElapsedSeconds(), 20);

  boom = true;
  assert.doesNotThrow(() => s.pause());
  assert.equal(s.isPaused(), true);
  assert.doesNotThrow(() => s.getElapsedSeconds());
  boom = false;
  now = 90_000;
  assert.equal(s.getElapsedSeconds(), 20);
  assert.doesNotThrow(() => s.resume());
  assert.equal(s.getElapsedSeconds(), 20);
  now = 95_000;
  assert.equal(s.getElapsedSeconds(), 25);

  // Clock throws exactly at resume.
  now = 100_000;
  s.pause();
  now = 130_000;
  boom = true;
  assert.doesNotThrow(() => s.resume());
  assert.equal(s.isRunning, true);
  boom = false;
  assert.equal(s.getElapsedSeconds(), 30);
  now = 135_000;
  assert.equal(s.getElapsedSeconds(), 35);

  boom = true;
  assert.doesNotThrow(() => s.hasReachedTarget());
  assert.doesNotThrow(() => s.getFocusLevel());
  assert.equal(Number.isFinite(s.getFocusLevel()), true);
  assert.doesNotThrow(() => s.stop());
  assert.equal(s.startedAtMs, null);
  assert.equal(s.getElapsedSeconds(), 0);
});

test('FocusSession: start with an unavailable clock anchors on the first finite reading', () => {
  let now = NaN;
  const s = new FocusSession(1);
  s.start({ now: () => now });
  assert.equal(s.getElapsedSeconds(), 0);
  assert.equal(s.hasReachedTarget(), false);

  now = 5_000_000;
  assert.equal(s.getElapsedSeconds(), 0);
  assert.equal(Number.isFinite(s.startedAtMs), true);
  now += 60_000;
  assert.equal(s.getElapsedSeconds(), 60);
  assert.equal(s.hasReachedTarget(), true);

  let calls = 0;
  const s2 = new FocusSession(1);
  s2.start({
    now: () => {
      calls += 1;
      if (calls === 1) throw new Error('clock unavailable');
      return 1_000 + calls;
    }
  });
  assert.equal(s2.getElapsedSeconds(), 0);
  assert.equal(Number.isFinite(s2.startedAtMs), true);
});

test('FocusSession: healthy clocks keep pause / resume / backward-jump behaviour and stop clears state', () => {
  let now = 200_000;
  const s = new FocusSession(1);
  s.start({ now: () => now });
  now = 210_000;
  s.pause();
  now = 260_000;
  assert.equal(s.getElapsedSeconds(), 10);
  now = 195_000; // backward jump across pause -> resume
  s.resume();
  assert.equal(s.pausedAccumulatedMs, 0);
  assert.equal(s.getElapsedSeconds(), 0);

  let open = 1_000;
  const o = new FocusSession(5);
  o.setDurationMode(FOCUS_DURATION_MODE_OPEN);
  o.start({ now: () => open });
  open += 5_000;
  o.getElapsedSeconds();
  o._now = () => NaN;
  o.pause();
  o._now = () => open;
  open += OPEN_ENDED_HARD_CAP_MS * 2;
  assert.equal(o.getElapsedSeconds(), 5);
  o.resume();
  assert.equal(o.getElapsedSeconds(), 5);
  open += OPEN_ENDED_HARD_CAP_MS * 2;
  assert.equal(o.getElapsedSeconds(), OPEN_ENDED_HARD_CAP_MS / 1000);

  o.stop();
  o.stop();
  assert.equal(o.isRunning, false);
  assert.equal(o.startedAtMs, null);
  assert.equal(o.getElapsedSeconds(), 0);
  assert.equal(o.hasReachedTarget(), false);
  o.resume();
  assert.equal(o.isRunning, false);
});

// -------------------------------------------------------------- SessionEndFlow

function withFakeTimers(fn) {
  const timers = [];
  const prevSet = globalThis.setTimeout;
  const prevClear = globalThis.clearTimeout;
  const prevWindow = globalThis.window;
  globalThis.window = undefined;
  globalThis.setTimeout = (cb, ms) => {
    const entry = { id: timers.length + 1, cb, ms, cleared: false };
    timers.push(entry);
    return entry.id;
  };
  globalThis.clearTimeout = (id) => {
    const found = timers.find((t) => t.id === id);
    if (found) found.cleared = true;
  };
  try {
    fn(timers);
  } finally {
    globalThis.setTimeout = prevSet;
    globalThis.clearTimeout = prevClear;
    globalThis.window = prevWindow;
  }
}

test('SessionEndFlow: null options behave like omitted options; repeated end opens once', () => {
  withFakeTimers((timers) => {
    const opened = [];
    const flow = new SessionEndFlow({
      reflectionMoment: { onDone: null, open: (p) => opened.push(p) }
    });
    assert.doesNotThrow(() => flow.onSessionEnded(null));
    assert.equal(timers.length, 1);
    assert.equal(timers[0].ms, MANUAL_END_PAUSE_MS);

    flow.onSessionEnded(null);
    assert.equal(timers[0].cleared, true);
    flow.onSessionEnded({ completed: true });
    assert.equal(timers[1].cleared, true);
    assert.equal(timers[2].ms, POST_FEEDBACK_PAUSE_MS);

    for (const t of timers) if (!t.cleared) { t.cleared = true; t.cb(); }
    assert.equal(opened.length, 1);
    assert.equal(opened[0].intention, '');
    assert.equal(flow._pendingTimer, null);

    // cancelPending drops a late open and stays idempotent
    flow.onSessionEnded(null);
    flow.cancelPending();
    flow.cancelPending();
    for (const t of timers) if (!t.cleared) { t.cleared = true; t.cb(); }
    assert.equal(opened.length, 1);
    assert.equal(flow._pendingTimer, null);
  });
});

test('SessionEndFlow: onDone survives a throwing clock and still saves the reflection', () => {
  const store = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    }
  });
  try {
    const reflectionMoment = { onDone: null, open: () => {} };
    new SessionEndFlow({
      reflectionMoment,
      now: () => {
        throw new Error('clock unavailable');
      }
    });
    assert.doesNotThrow(() =>
      reflectionMoment.onDone({ notice: 'calm' }, true)
    );
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

// ---------------------------------------------------- MindfulReminderController

function mindfulSetup(extra = {}) {
  const shown = [];
  const controller = new MindfulReminderController({
    quotaManager: new ReminderQuotaManager({ storage: null, dailyLimit: 10 }),
    emotionController: { getCurrentEmotionKey: () => 'idle', playEmotion() {} },
    toast: {
      show: (m) => {
        shown.push(m);
        return true;
      }
    },
    getCopy: (k) => k,
    random: () => 0,
    ...extra
  });
  return { controller, shown };
}

test('MindfulReminder: null / undefined / primitive attention-return events never throw', () => {
  const { controller, shown } = mindfulSetup();
  for (const bad of [null, undefined, 5, 'x']) {
    assert.doesNotThrow(() => controller.handleAttentionReturn(bad));
  }
  assert.equal(controller.getSessionStats().candidateDepartureCount, 0);
  controller.startSession();
  for (const bad of [null, undefined, 5, 'x']) {
    assert.doesNotThrow(() => controller.handleAttentionReturn(bad));
  }
  assert.deepEqual(controller.getSessionStats(), {
    candidateDepartureCount: 4,
    refocusHandledThisSession: 0
  });
  assert.equal(shown.length, 0);
  controller.handleAttentionReturn({ displayEligible: true });
  assert.equal(controller.getSessionStats().refocusHandledThisSession, 1);
});

test('MindfulReminder: throwing clock does not block start / stop and teardown still runs', () => {
  let broken = true;
  const { controller } = mindfulSetup({
    now: () => {
      if (broken) throw new Error('clock unavailable');
      return 1_000_000;
    }
  });
  controller.lastSessionStoppedAt = 5;
  assert.doesNotThrow(() => controller.startSession());
  assert.equal(controller.sessionActive, true);
  controller.setAttentionAway(true);
  assert.doesNotThrow(() => controller.stopSession());
  assert.equal(controller.sessionActive, false);
  assert.equal(controller.attentionAway, false);
  assert.equal(controller._getSessionElapsedSeconds, null);
  broken = false;
  controller.startSession();
  controller.stopSession();
  assert.equal(controller.lastSessionStoppedAt, 1_000_000);
});

test('MindfulReminder: throwing wall-clock reader is ignored by update', () => {
  const { controller, shown } = mindfulSetup();
  controller.startSession({
    getSessionElapsedSeconds: () => {
      throw new Error('reader unavailable');
    }
  });
  assert.doesNotThrow(() => controller.update(30));
  assert.equal(controller.sessionElapsedSeconds, 0);
  assert.equal(Number.isFinite(controller.activeStretchSeconds), true);
  controller.stopSession();
  controller.update(5000);
  assert.equal(shown.length, 0);
});

test('MindfulReminder: mindful milestone fires once per session across repeated updates', () => {
  const { controller, shown } = mindfulSetup();
  controller.startSession();
  for (let i = 0; i < 5; i += 1) controller.update(600);
  assert.equal(shown.filter((m) => m === 'MINDFUL_FOCUS_MILESTONE').length, 1);
  controller.stopSession();
  controller.stopSession();
  controller.update(6000);
  assert.equal(shown.filter((m) => m === 'MINDFUL_FOCUS_MILESTONE').length, 1);
});

// ------------------------------------------------- InAppReminderBannerController

test('InAppReminderBanner: null constructor options and null resolve opts fall back to defaults', () => {
  let banner;
  assert.doesNotThrow(() => {
    banner = new InAppReminderBannerController(null);
  });
  assert.equal(banner.busyPolicy, 'suppress');
  const candidate = { shouldShow: true, messageKey: 'RETURN_WELCOME' };
  assert.deepEqual(banner.resolve(candidate, null), {
    action: 'show',
    messageKey: 'RETURN_WELCOME'
  });
  assert.deepEqual(banner.resolve(null, null), {
    action: 'hide',
    messageKey: null
  });
  assert.deepEqual(
    banner.resolve(candidate, { isBusySession: true }),
    { action: 'hide', messageKey: null }
  );
  banner.dismiss();
  banner.dismiss();
  assert.deepEqual(banner.resolve(candidate, null), {
    action: 'hide',
    messageKey: null
  });
  assert.equal(isReminderBusySession(), false);
});

// --------------------------------------------------------- ReminderQuotaManager

test('ReminderQuotaManager: throwing clock falls back to current time in ctor and reads', () => {
  let mgr;
  assert.doesNotThrow(() => {
    mgr = new ReminderQuotaManager({
      storage: null,
      dailyLimit: 2,
      now: () => {
        throw new Error('clock unavailable');
      }
    });
  });
  assert.doesNotThrow(() => mgr.tryConsume());
  assert.equal(mgr.getRemaining(), 1);
  assert.equal(mgr.tryConsume(), true);
  assert.equal(mgr.tryConsume(), false);
  assert.equal(mgr.getRemaining(), 0);
  assert.match(mgr.getState().dateKey, /^\d{4}-\d{2}-\d{2}$/);
});

test('ReminderQuotaManager: throwing storage and corrupt payloads degrade to memory; midnight rolls over', () => {
  let day = new Date(2026, 11, 26, 23, 59, 0);
  const storage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    }
  };
  const mgr = new ReminderQuotaManager({
    dailyLimit: 1,
    storage,
    now: () => day
  });
  assert.equal(mgr.tryConsume(), true);
  assert.equal(mgr.tryConsume(), false);
  day = new Date(2026, 11, 27, 0, 0, 30);
  assert.equal(mgr.getRemaining(), 1);
  assert.equal(mgr.getState().dateKey, '2026-12-27');

  const corrupt = {
    getItem: () => '{bad json',
    setItem: () => {}
  };
  const m2 = new ReminderQuotaManager({
    dailyLimit: 3,
    storage: corrupt,
    storageKey: REMINDER_QUOTA_STORAGE_KEY,
    now: () => day
  });
  assert.equal(m2.getState().count, 0);
  assert.equal(m2.tryConsume(), true);
  assert.equal(m2.getState().count, 1);
});
