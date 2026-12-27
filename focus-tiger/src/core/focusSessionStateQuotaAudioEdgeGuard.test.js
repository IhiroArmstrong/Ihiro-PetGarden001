/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  COMPANION_MODE_ACROSS_TOOLS,
  COMPANION_MODE_STAY,
  COMPANION_MODE_STEP_AWAY,
  DEMO_SESSION_MINUTES_DEFAULT,
  FocusSession,
  canBeginFocusOnCompanionModeSelect,
  isValidCompanionMode,
  resolveCompanionHintClick,
  resolveDemoSessionMinutes,
  resolveRiseClickDuringFocus,
  shouldAutoStartFocusAfterArrivalNod,
  shouldBeginFocusAfterArrivalReady,
  shouldBeginFocusOnArrivalReady,
  shouldSkipArrivalOnModeSelect,
  shouldSuppressAwayReminders
} from './FocusSession.js';
import {
  FOCUS_DURATION_MODE_FIXED,
  FOCUS_DURATION_MODE_OPEN
} from './focusDuration.js';
import { OPEN_ENDED_HARD_CAP_MS } from './openEndedFocus.js';
import {
  MANUAL_END_PAUSE_MS,
  POST_FEEDBACK_PAUSE_MS,
  REFLECTION_MAX_SAVED,
  REFLECTION_STORAGE_KEY,
  SessionEndFlow,
  pruneExpiredReflectionBundles,
  trimReflections
} from './SessionEndFlow.js';
import {
  LEGAL_STATE_TRANSITIONS,
  STATES,
  StateManager,
  isLegalStateTransition
} from './StateManager.js';
import {
  REMINDER_QUOTA_STORAGE_KEY,
  ReminderQuotaManager,
  SHARED_DAILY_REMINDER_LIMIT
} from './ReminderQuotaManager.js';
import {
  SessionUiGate,
  computePostSessionOverlayActive,
  resolveCompanionModeSelectCommit,
  shouldEnableFocusChromeButton
} from './SessionUiGate.js';
import {
  AUDIO_CONSUMERS,
  SPEAK_SYSTEM_TTS_INFRA_FILES
} from './audioConsumerRegistry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FOCUS_TIGER_ROOT = path.resolve(__dirname, '..', '..');

function createMockStorage(initial = {}) {
  /** @type {Map<string, string>} */
  const store = new Map(Object.entries(initial));
  let throwOnGet = false;
  let throwOnSet = false;
  return {
    setThrowOnGet(v) {
      throwOnGet = Boolean(v);
    },
    setThrowOnSet(v) {
      throwOnSet = Boolean(v);
    },
    getItem(k) {
      if (throwOnGet) throw new Error('SecurityError: storage read blocked');
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      if (throwOnSet) throw new Error('QuotaExceededError: storage full');
      store.set(k, String(v));
    },
    dump() {
      return Object.fromEntries(store.entries());
    }
  };
}

describe('FocusSession edge guards', () => {
  it('sanitizes invalid, negative, zero, NaN, Infinity, and oversized durations in constructor and setTargetMinutes', () => {
    for (const bad of [NaN, Infinity, -Infinity, -10, 0, 'abc', null, undefined]) {
      const s = new FocusSession(/** @type {any} */ (bad));
      assert.equal(s.targetMinutes, 25);
    }
    assert.equal(new FocusSession(0.2).targetMinutes, 1);
    assert.equal(new FocusSession(999).targetMinutes, 90);
    assert.equal(new FocusSession(14.6).targetMinutes, 15);

    const s = new FocusSession(20);
    for (const bad of [NaN, Infinity, -Infinity, -5, 0, 'nope', null]) {
      s.setTargetMinutes(/** @type {any} */ (bad));
      assert.equal(s.targetMinutes, 20);
    }
    s.setTargetMinutes(120);
    assert.equal(s.targetMinutes, 90);
    s.setTargetMinutes(0.1);
    assert.equal(s.targetMinutes, 1);
  });

  it('resolveDemoSessionMinutes clamps and falls back on malformed query strings', () => {
    assert.equal(resolveDemoSessionMinutes(''), DEMO_SESSION_MINUTES_DEFAULT);
    assert.equal(resolveDemoSessionMinutes('?sessionMinutes='), DEMO_SESSION_MINUTES_DEFAULT);
    assert.equal(resolveDemoSessionMinutes('?sessionMinutes=abc'), DEMO_SESSION_MINUTES_DEFAULT);
    assert.equal(resolveDemoSessionMinutes('?sessionMinutes=-5'), 1);
    assert.equal(resolveDemoSessionMinutes('?sessionMinutes=0'), 1);
    assert.equal(resolveDemoSessionMinutes('?sessionMinutes=999'), 90);
    assert.equal(resolveDemoSessionMinutes('?sessionMinutes=15'), 15);
  });

  it('extendTargetMinutes rejects open-ended, invalid deltas, and 90m cap; clamps cleanly', () => {
    const s = new FocusSession(80);
    assert.deepEqual(s.extendTargetMinutes(NaN), {
      applied: false,
      kind: 'add',
      reason: 'bad_delta'
    });
    assert.deepEqual(s.extendTargetMinutes(Infinity), {
      applied: false,
      kind: 'add',
      reason: 'bad_delta'
    });
    assert.deepEqual(s.extendTargetMinutes(-5), {
      applied: false,
      kind: 'add',
      reason: 'bad_delta'
    });
    assert.deepEqual(s.extendTargetMinutes(0.4), {
      applied: false,
      kind: 'add',
      reason: 'bad_delta'
    });

    const clamped = s.extendTargetMinutes(25);
    assert.deepEqual(clamped, {
      applied: true,
      kind: 'add',
      minutes: 90,
      clamped: true
    });
    assert.deepEqual(s.extendTargetMinutes(5), {
      applied: false,
      kind: 'add',
      reason: 'at_cap',
      minutes: 90
    });

    s.setDurationMode(FOCUS_DURATION_MODE_OPEN);
    assert.deepEqual(s.extendTargetMinutes(5), {
      applied: false,
      kind: 'add',
      reason: 'open_ended'
    });
  });

  it('handles pause, resume, start, and stop re-entry cleanly', () => {
    let now = 10_000;
    const s = new FocusSession(10);

    // Pause / resume before start are no-ops
    s.pause();
    assert.equal(s.isPaused(), false);
    assert.equal(s.isRunning, false);
    s.resume();
    assert.equal(s.isRunning, false);
    assert.equal(s.getElapsedSeconds(), 0);
    assert.equal(s.hasReachedTarget(), false);

    s.start({ companionMode: COMPANION_MODE_ACROSS_TOOLS, now: () => now });
    assert.equal(s.isRunning, true);
    assert.equal(s.isAcrossToolsMode(), true);
    assert.equal(s.isStepAwayMode(), false);

    now += 30_000; // 30s
    s.pause();
    assert.equal(s.isPaused(), true);
    assert.equal(s.isRunning, false);
    // Double pause does not overwrite _pauseStartedAtMs
    now += 15_000;
    s.pause();
    assert.equal(s.getElapsedSeconds(), 30);

    // Resume after 20s total pause
    now += 5_000;
    s.resume();
    assert.equal(s.isPaused(), false);
    assert.equal(s.isRunning, true);
    // Double resume is no-op
    now += 10_000;
    s.resume();
    assert.equal(s.getElapsedSeconds(), 40);

    // Re-entering start resets accumulators
    s.start({ companionMode: /** @type {any} */ ('__proto__'), now: () => now });
    assert.equal(s.companionMode, COMPANION_MODE_STAY);
    assert.equal(s.pausedAccumulatedMs, 0);
    assert.equal(s.getElapsedSeconds(), 0);

    // Stop resets all runtime state
    s.setDurationMode(FOCUS_DURATION_MODE_OPEN);
    s.stop();
    assert.equal(s.isRunning, false);
    assert.equal(s.startedAtMs, null);
    assert.equal(s.durationMode, FOCUS_DURATION_MODE_FIXED);
    assert.equal(s.companionMode, COMPANION_MODE_STAY);
    assert.equal(s.getElapsedSeconds(), 0);
    // Repeated stop is safe
    s.stop();
    assert.equal(s.startedAtMs, null);
  });

  it('guards backward clock jumps, huge forward jumps, and non-finite clock values during pause/resume', () => {
    let now = 100_000;
    const s = new FocusSession(5);
    s.start({ companionMode: COMPANION_MODE_STEP_AWAY, now: () => now });
    assert.equal(s.isStepAwayMode(), true);

    // Backward jump while running clamps elapsed to 0
    now = 50_000;
    assert.equal(s.getElapsedSeconds(), 0);
    assert.equal(s.getFocusLevel(), 0);

    // Advance and pause with a corrupt NaN clock -> getElapsedSeconds must stay finite (P2 regression)
    now = 160_000;
    let corruptNow = NaN;
    s._now = () => corruptNow;
    s.pause();
    corruptNow = 170_000;
    const elapsedDuringCorruptPause = s.getElapsedSeconds();
    assert.equal(Number.isFinite(elapsedDuringCorruptPause), true);
    assert.equal(Number.isFinite(s.getFocusLevel()), true);

    // Resume after corrupt pause delta must not poison pausedAccumulatedMs
    s.resume();
    assert.equal(Number.isFinite(s.pausedAccumulatedMs), true);

    // Backward clock jump across pause -> resume clamps pause delta to 0
    let clock = 200_000;
    const s2 = new FocusSession(1);
    s2.start({ now: () => clock });
    clock = 210_000;
    s2.pause();
    clock = 195_000; // jumped backward before pause start
    s2.resume();
    assert.equal(s2.pausedAccumulatedMs, 0);
    assert.equal(s2.getElapsedSeconds(), 0);

    // Huge forward jump in open-ended mode clamps to OPEN_ENDED_HARD_CAP_MS
    let openClock = 1_000;
    const sOpen = new FocusSession(5);
    sOpen.setDurationMode(FOCUS_DURATION_MODE_OPEN);
    sOpen.start({ now: () => openClock });
    openClock += OPEN_ENDED_HARD_CAP_MS * 3;
    assert.equal(sOpen.getElapsedSeconds(), OPEN_ENDED_HARD_CAP_MS / 1000);
    assert.equal(sOpen.getFocusLevel(), 1);
    assert.equal(sOpen.hasReachedTarget(), true);
    assert.ok(sOpen.resolveTimedAwardMinutes() >= 1);

    // Non-finite start timestamp returns 0 safely
    const sBadStart = new FocusSession(5);
    sBadStart.start({ now: () => NaN });
    assert.equal(sBadStart.getElapsedSeconds(), 0);
    assert.equal(sBadStart.getFocusLevel(), 0);

    // tick() deprecated no-op does not throw
    sBadStart.tick(10);
  });

  it('pure helper functions reject invalid and prototype-key modes', () => {
    assert.equal(isValidCompanionMode('__proto__'), false);
    assert.equal(isValidCompanionMode('toString'), false);
    assert.equal(shouldSuppressAwayReminders(COMPANION_MODE_STAY), false);
    assert.equal(shouldSuppressAwayReminders(COMPANION_MODE_STEP_AWAY), true);
    assert.equal(shouldSuppressAwayReminders(COMPANION_MODE_ACROSS_TOOLS), true);
    assert.equal(shouldSkipArrivalOnModeSelect(COMPANION_MODE_STEP_AWAY), true);
    assert.equal(shouldSkipArrivalOnModeSelect(COMPANION_MODE_STAY), false);
    assert.equal(shouldAutoStartFocusAfterArrivalNod({ chose: false }), false);
    assert.equal(
      shouldAutoStartFocusAfterArrivalNod({ chose: true, storedMode: 'bad' }),
      false
    );
    assert.equal(
      shouldAutoStartFocusAfterArrivalNod({
        chose: true,
        storedMode: COMPANION_MODE_STAY
      }),
      true
    );
    assert.equal(shouldBeginFocusOnArrivalReady({ skipped: true }), true);
    assert.equal(shouldBeginFocusOnArrivalReady({ skipped: false }), false);
    assert.equal(
      shouldBeginFocusAfterArrivalReady({
        skipped: false,
        pendingAutoStartMode: COMPANION_MODE_ACROSS_TOOLS
      }),
      true
    );
    assert.equal(
      canBeginFocusOnCompanionModeSelect({
        mode: COMPANION_MODE_STAY,
        arrivalGateReady: false
      }),
      false
    );
    assert.equal(
      canBeginFocusOnCompanionModeSelect({
        mode: COMPANION_MODE_STEP_AWAY,
        arrivalGateReady: false
      }),
      true
    );
    assert.equal(
      resolveCompanionHintClick({ idleVisible: true, postSessionOverlay: true }),
      'ignore'
    );
    assert.equal(
      resolveCompanionHintClick({ idleVisible: true, postSessionOverlay: false }),
      'toggle'
    );
    assert.equal(
      resolveRiseClickDuringFocus({
        completionPending: false,
        state: 'CELEBRATE',
        hasReachedTarget: true
      }),
      'ignore'
    );
    assert.equal(
      resolveRiseClickDuringFocus({
        completionPending: false,
        state: 'FOCUSING',
        hasReachedTarget: true
      }),
      'complete'
    );
    assert.equal(
      resolveRiseClickDuringFocus({
        completionPending: false,
        state: 'FOCUSING',
        hasReachedTarget: false
      }),
      'incomplete'
    );
  });
});

describe('SessionEndFlow edge guards', () => {
  it('cancels prior pending timer on duplicate onSessionEnded re-entry and honors cancelPending', () => {
    /** @type {Array<{ id: number, fn: Function, ms: number, cleared: boolean }>} */
    const timers = [];
    const prevSet = globalThis.setTimeout;
    const prevClear = globalThis.clearTimeout;
    const prevWindow = globalThis.window;
    globalThis.window = undefined;
    globalThis.setTimeout = /** @type {any} */ ((fn, ms) => {
      const entry = { id: timers.length + 1, fn, ms, cleared: false };
      timers.push(entry);
      return entry.id;
    });
    globalThis.clearTimeout = /** @type {any} */ ((id) => {
      const found = timers.find((t) => t.id === id);
      if (found) found.cleared = true;
    });

    try {
      const opened = [];
      const flow = new SessionEndFlow({
        reflectionMoment: {
          onDone: null,
          open: (payload) => opened.push(payload)
        }
      });

      flow.onSessionEnded({
        completed: true,
        intention: 'first',
        elapsedSeconds: 120
      });
      assert.equal(timers[0].ms, POST_FEEDBACK_PAUSE_MS);

      // Re-entry cancels first timer and schedules second with MANUAL_END_PAUSE_MS
      flow.onSessionEnded({
        completed: false,
        intention: 'second',
        elapsedSeconds: NaN
      });
      assert.equal(timers[0].cleared, true);
      assert.equal(timers[1].ms, MANUAL_END_PAUSE_MS);
      assert.equal(timers[1].cleared, false);

      // Firing active timer opens once with sanitized payload
      timers[1].fn();
      assert.equal(opened.length, 1);
      assert.equal(opened[0].intention, 'second');
      assert.equal(opened[0].sessionDurationLine, null);
      assert.equal(flow._pendingTimer, null);

      // cancelPending prevents open and is idempotent
      flow.onSessionEnded({ completed: true, elapsedSeconds: -10 });
      flow.cancelPending();
      flow.cancelPending();
      assert.equal(timers[2].cleared, true);
      assert.equal(flow._pendingTimer, null);
    } finally {
      globalThis.setTimeout = prevSet;
      globalThis.clearTimeout = prevClear;
      globalThis.window = prevWindow;
    }
  });

  it('isolates reflectionMoment.open throws inside timer callback and keeps _pendingTimer cleared', () => {
    const scheduled = [];
    const prevSet = globalThis.setTimeout;
    const prevClear = globalThis.clearTimeout;
    const prevWindow = globalThis.window;
    const prevErr = console.error;
    const errors = [];
    globalThis.window = undefined;
    globalThis.setTimeout = /** @type {any} */ ((fn) => {
      scheduled.push(fn);
      return scheduled.length;
    });
    globalThis.clearTimeout = /** @type {any} */ (() => {});
    console.error = (...args) => errors.push(args);

    try {
      const flow = new SessionEndFlow({
        reflectionMoment: {
          onDone: null,
          open: () => {
            throw new Error('boom open');
          }
        }
      });
      flow.onSessionEnded({ completed: false, elapsedSeconds: Infinity });
      assert.doesNotThrow(() => scheduled[0]());
      assert.equal(flow._pendingTimer, null);
      assert.equal(errors.length, 1);
    } finally {
      globalThis.setTimeout = prevSet;
      globalThis.clearTimeout = prevClear;
      globalThis.window = prevWindow;
      console.error = prevErr;
    }
  });

  it('onDone guards out-of-range finite now(), non-object result, and skips when hasAnyAnswer=false', () => {
    const storage = createMockStorage();
    const originalDesc = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage'
    );
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: storage
    });
    try {
      const reflectionMoment = { onDone: null, open: () => {} };
      new SessionEndFlow({
        reflectionMoment,
        now: () => 1e20 // finite but invalid Date -> toISOString() would throw RangeError
      });

      // hasAnyAnswer=false writes nothing
      reflectionMoment.onDone?.({ notice: 'ignored' }, false);
      assert.equal(storage.getItem(REFLECTION_STORAGE_KEY), null);

      // Out-of-range finite now() falls back cleanly without throwing RangeError
      assert.doesNotThrow(() => {
        reflectionMoment.onDone?.({ notice: 'calm' }, true);
      });
      const saved = JSON.parse(storage.getItem(REFLECTION_STORAGE_KEY) || '[]');
      assert.equal(saved.length, 1);
      assert.equal(Number.isFinite(saved[0].createdAt), true);

      // Non-object result does not crash
      assert.doesNotThrow(() => {
        reflectionMoment.onDone?.(/** @type {any} */ (null), true);
      });
    } finally {
      if (originalDesc) {
        Object.defineProperty(globalThis, 'localStorage', originalDesc);
      } else {
        delete globalThis.localStorage;
      }
    }
  });

  it('pruneExpiredReflectionBundles and trimReflections handle malformed inputs', () => {
    assert.deepEqual(pruneExpiredReflectionBundles(null), []);
    assert.deepEqual(
      pruneExpiredReflectionBundles([null, 'bad', { createdAt: NaN }]),
      []
    );
    const now = Date.now();
    assert.deepEqual(trimReflections([], { createdAt: now }, -2), []);
    const fallbackTrim = trimReflections(
      Array.from({ length: 10 }, (_, i) => ({ createdAt: now, i })),
      { createdAt: now, i: 10 },
      NaN
    );
    assert.equal(fallbackTrim.length, REFLECTION_MAX_SAVED);
  });
});

describe('StateManager edge guards', () => {
  it('isLegalStateTransition rejects prototype keys without crashing', () => {
    assert.equal(isLegalStateTransition(STATES.IDLE, STATES.IDLE), true);
    assert.equal(isLegalStateTransition(STATES.IDLE, STATES.FOCUSING), true);
    assert.equal(isLegalStateTransition(STATES.IDLE, STATES.CELEBRATE), false);
    for (const protoKey of [
      'toString',
      'constructor',
      'valueOf',
      'hasOwnProperty',
      '__proto__'
    ]) {
      assert.equal(isLegalStateTransition(protoKey, STATES.IDLE), false);
      assert.equal(isLegalStateTransition(STATES.IDLE, protoKey), false);
    }
    assert.ok(Object.isFrozen(LEGAL_STATE_TRANSITIONS));
  });

  it('setState handles prototype-key illegal transitions with warning and no crash', () => {
    const warnings = [];
    const prevWarn = console.warn;
    console.warn = (...args) => warnings.push(args.join(' '));
    try {
      const sm = new StateManager();
      sm.setState(STATES.IDLE); // same-state no-op
      assert.equal(warnings.length, 0);

      assert.doesNotThrow(() => {
        sm.setState('hasOwnProperty');
        sm.setState(STATES.IDLE);
      });
      assert.equal(sm.state, STATES.IDLE);
      assert.equal(warnings.length, 2);
      assert.match(warnings[1], /(none)/);
    } finally {
      console.warn = prevWarn;
    }
  });

  it('isolates listener throws, supports idempotent unsubscribe, non-function guard, and destroy cleanup', () => {
    const errors = [];
    const prevErr = console.error;
    console.error = (...args) => errors.push(args);
    try {
      const sm = new StateManager();
      const seen = [];

      // Non-function callback returns safe no-op unsubscribe
      const noopUnsub = sm.onChange(/** @type {any} */ (null));
      assert.doesNotThrow(() => noopUnsub());

      const unsubThrow = sm.onChange(() => {
        throw new Error('listener-1 boom');
      });
      let unsubSelf = () => {};
      unsubSelf = sm.onChange((st) => {
        seen.push('self:' + st);
        unsubSelf(); // mutate subscriptions during broadcast
      });
      const unsubKeep = sm.onChange((st) => {
        seen.push('keep:' + st);
      });

      sm.setState(STATES.FOCUSING);
      assert.deepEqual(seen, ['self:FOCUSING', 'keep:FOCUSING']);
      assert.equal(errors.length, 1);

      // Duplicate unsubscribe is idempotent
      unsubThrow();
      unsubThrow();
      unsubSelf();

      sm.setState(STATES.CELEBRATE);
      assert.deepEqual(seen, ['self:FOCUSING', 'keep:FOCUSING', 'keep:CELEBRATE']);
      assert.equal(errors.length, 1);

      // destroy clears all listeners and is idempotent
      sm.destroy();
      sm.destroy();
      unsubKeep();
      sm.setState(STATES.IDLE);
      assert.deepEqual(seen, ['self:FOCUSING', 'keep:FOCUSING', 'keep:CELEBRATE']);
    } finally {
      console.error = prevErr;
    }
  });
});

describe('ReminderQuotaManager edge guards', () => {
  it('handles cross-day rollover and corrupt/non-finite/array storage payloads', () => {
    let day = new Date(2026, 11, 22, 10, 0, 0);
    const storage = createMockStorage({
      [REMINDER_QUOTA_STORAGE_KEY]: '{not-valid-json'
    });
    const mgr = new ReminderQuotaManager({
      dailyLimit: 2,
      storage,
      now: () => day
    });

    assert.equal(mgr.getRemaining(), 2);
    assert.equal(mgr.tryConsume(), true);
    assert.equal(mgr.tryConsume(), true);
    assert.equal(mgr.tryConsume(), false);
    assert.equal(mgr.getRemaining(), 0);

    // Cross-day rollover resets quota
    day = new Date(2026, 11, 23, 0, 1, 0);
    assert.equal(mgr.getRemaining(), 2);
    assert.equal(mgr.getState().dateKey, '2026-12-23');
    assert.equal(mgr.getState().count, 0);

    // Corrupt stored payloads (array, negative count, float count, NaN/string) are ignored
    for (const badPayload of [
      '[]',
      'null',
      '123',
      JSON.stringify({ dateKey: '2026-12-23', count: -1 }),
      JSON.stringify({ dateKey: '2026-12-23', count: 1.5 }),
      JSON.stringify({ dateKey: '2026-12-23', count: '1' }),
      JSON.stringify({ dateKey: 20261223, count: 1 })
    ]) {
      const s = createMockStorage({ [REMINDER_QUOTA_STORAGE_KEY]: badPayload });
      const m = new ReminderQuotaManager({
        dailyLimit: 3,
        storage: s,
        now: () => day
      });
      assert.equal(m.getState().count, 0);
    }
  });

  it('strips prototype keys and unexpected properties from stored JSON', () => {
    const day = new Date(2026, 11, 22, 12, 0, 0);
    const rawWithProto =
      '{"dateKey":"2026-12-22","count":1,"__proto__":{"polluted":true},"extra":"bad"}';
    const storage = createMockStorage({
      [REMINDER_QUOTA_STORAGE_KEY]: rawWithProto
    });
    const mgr = new ReminderQuotaManager({
      dailyLimit: 3,
      storage,
      now: () => day
    });
    const state = mgr.getState();
    assert.deepEqual(Object.keys(state).sort(), ['count', 'dateKey']);
    assert.equal(Object.prototype.hasOwnProperty.call(state, '__proto__'), false);
    assert.equal(/** @type {any} */ ({}).polluted, undefined);
    assert.equal(state.count, 1);
  });

  it('guards null options, invalid dailyLimit, invalid now(), and storage quota/read failures', () => {
    // null options and non-function now
    assert.doesNotThrow(() => new ReminderQuotaManager(/** @type {any} */ (null)));
    const badNowMgr = new ReminderQuotaManager({
      storage: null,
      dailyLimit: NaN,
      now: /** @type {any} */ ('not-a-fn')
    });
    assert.equal(badNowMgr.dailyLimit, SHARED_DAILY_REMINDER_LIMIT);
    assert.equal(badNowMgr.tryConsume(), true);

    const negLimitMgr = new ReminderQuotaManager({
      storage: null,
      dailyLimit: -5
    });
    assert.equal(negLimitMgr.dailyLimit, SHARED_DAILY_REMINDER_LIMIT);

    const zeroLimitMgr = new ReminderQuotaManager({
      storage: null,
      dailyLimit: 0
    });
    assert.equal(zeroLimitMgr.tryConsume(), false);
    assert.equal(zeroLimitMgr.getRemaining(), 0);

    // Storage write quota failure preserves in-memory count and ignores stale storage until recovery
    const day = new Date(2026, 11, 22, 14, 0, 0);
    const storage = createMockStorage({
      [REMINDER_QUOTA_STORAGE_KEY]: JSON.stringify({
        dateKey: '2026-12-22',
        count: 0
      })
    });
    storage.setThrowOnSet(true);
    const mgr = new ReminderQuotaManager({
      dailyLimit: 2,
      storage,
      now: () => day
    });
    assert.equal(mgr.tryConsume(), true);
    assert.equal(mgr.getRemaining(), 1);
    assert.equal(mgr.tryConsume(), true);
    assert.equal(mgr.tryConsume(), false);

    // Storage read failure falls back cleanly to memory
    storage.setThrowOnGet(true);
    assert.equal(mgr.getRemaining(), 0);

    // Recovery on next write clears _persistDirty
    storage.setThrowOnGet(false);
    storage.setThrowOnSet(false);
    const nextDay = new Date(2026, 11, 23, 9, 0, 0);
    mgr.now = () => nextDay;
    assert.equal(mgr.getRemaining(), 2);
    assert.equal(
      JSON.parse(storage.getItem(REMINDER_QUOTA_STORAGE_KEY) || '{}').dateKey,
      '2026-12-23'
    );
  });
});

describe('SessionUiGate edge guards', () => {
  it('handles null/non-iterable overlay sources and default helper arguments', () => {
    assert.equal(computePostSessionOverlayActive(/** @type {any} */ (null)), false);
    assert.equal(
      computePostSessionOverlayActive(/** @type {any} */ (undefined)),
      false
    );
    assert.equal(computePostSessionOverlayActive(/** @type {any} */ (42)), false);
    assert.equal(computePostSessionOverlayActive([]), false);
    assert.equal(
      computePostSessionOverlayActive(new Set([false, () => true])),
      true
    );

    assert.equal(resolveCompanionModeSelectCommit(), 'reject');
    assert.equal(
      resolveCompanionModeSelectCommit({ canBegin: true, needsArrivalAction: 'ignore' }),
      'commit-begin'
    );
    assert.equal(
      resolveCompanionModeSelectCommit({
        canBegin: false,
        needsArrivalAction: 'start-arrival'
      }),
      'commit-arrival'
    );

    assert.equal(shouldEnableFocusChromeButton(), true);
    assert.equal(shouldEnableFocusChromeButton({ completionPending: true }), false);
    assert.equal(shouldEnableFocusChromeButton({ microRitualOpen: true }), false);
  });

  it('guards overlapping locks, repeated toggles, deprecated no-ops, prototype mode ids, and null ext', () => {
    const gate = new SessionUiGate();
    assert.equal(gate.arrivalGateReady, false);
    assert.equal(gate.completionPending, false);
    assert.equal(gate.postSessionOverlayActive, false);

    // Null ext and prototype mode ids do not throw
    for (const badMode of ['', null, undefined, '__proto__', 'toString', 'constructor']) {
      assert.equal(
        gate.canBeginFocusOnCompanionModeSelect(
          /** @type {any} */ (badMode),
          /** @type {any} */ (null)
        ),
        false
      );
      assert.equal(
        gate.resolveAutoStartNeedsArrival(
          /** @type {any} */ (badMode),
          /** @type {any} */ (null)
        ),
        'ignore'
      );
    }

    assert.equal(
      gate.resolveCompanionHintClick(/** @type {any} */ (null)),
      'toggle'
    );
    assert.equal(
      gate.resolveSitClickWhenIdle(/** @type {any} */ (null)),
      'start-arrival'
    );
    assert.equal(
      gate.canStartArrivalFromChrome(/** @type {any} */ (null)),
      true
    );
    assert.equal(gate.resolveRiseClickDuringFocus(), 'incomplete');

    // Overlapping locks: arrivalGateReady + completionPending + overlay
    gate.setArrivalGateReady(true);
    gate.clearArrivalGateForFocusStart();
    gate.clearArrivalGateAfterRise();
    assert.equal(gate.arrivalGateReady, true);

    gate.setCompletionPending(true);
    gate.setPostSessionOverlayActive(true);
    assert.equal(gate.canBeginFocusOnCompanionModeSelect(COMPANION_MODE_STAY), false);
    assert.equal(gate.resolveCompanionHintClick(), 'ignore');
    assert.equal(gate.resolveSitClickWhenIdle(), 'ignore');
    assert.equal(gate.canStartArrivalFromChrome(), false);
    assert.equal(
      gate.resolveRiseClickDuringFocus({
        state: STATES.FOCUSING,
        hasReachedTarget: true
      }),
      'ignore'
    );

    // Repeated release restores cleanly with no state leak
    gate.setCompletionPending(false);
    gate.setCompletionPending(false);
    gate.setPostSessionOverlayActive(false);
    gate.setPostSessionOverlayActive(false);
    assert.equal(gate.canBeginFocusOnCompanionModeSelect(COMPANION_MODE_STAY), true);
    assert.equal(gate.resolveCompanionHintClick(), 'toggle');
    assert.equal(gate.resolveSitClickWhenIdle(), 'start-arrival');
    assert.equal(gate.canStartArrivalFromChrome({ arrivalOpen: true }), false);
    assert.equal(gate.canStartArrivalFromChrome({ microRitualOpen: true }), false);
    assert.equal(gate.canStartArrivalFromChrome({ isFocusing: true }), false);
    assert.equal(
      gate.shouldBeginFocusOnArrivalReady({ skipped: true }),
      true
    );
  });
});

describe('audioConsumerRegistry edge guards', () => {
  const VALID_GATES = new Set([
    'system-tts-announcements',
    'yin-speaks-with-you',
    'session-cues',
    'soundscape-mute',
    'none'
  ]);
  const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString']);

  it('exports deeply frozen consumer and infra lists that reject mutation', () => {
    assert.equal(Object.isFrozen(AUDIO_CONSUMERS), true);
    assert.equal(Object.isFrozen(SPEAK_SYSTEM_TTS_INFRA_FILES), true);
    assert.ok(AUDIO_CONSUMERS.length > 0);
    assert.ok(SPEAK_SYSTEM_TTS_INFRA_FILES.length > 0);

    assert.throws(() => {
      /** @type {any} */ (AUDIO_CONSUMERS).push({ id: 'x', file: 'x', gate: 'none' });
    }, TypeError);
    assert.throws(() => {
      /** @type {any} */ (SPEAK_SYSTEM_TTS_INFRA_FILES).push('src/core/fake.js');
    }, TypeError);

    for (const row of AUDIO_CONSUMERS) {
      assert.equal(Object.isFrozen(row), true);
      assert.throws(() => {
        /** @type {any} */ (row).gate = 'none';
      }, TypeError);
    }
  });

  it('has unique non-empty ids and files, valid gate enums, no prototype keys, and all files exist on disk', () => {
    const ids = new Set();
    const files = new Set();

    for (const row of AUDIO_CONSUMERS) {
      assert.equal(typeof row.id, 'string');
      assert.ok(row.id.trim().length > 0);
      assert.equal(PROTO_KEYS.has(row.id), false);
      assert.equal(ids.has(row.id), false, `duplicate consumer id: ${row.id}`);
      ids.add(row.id);

      assert.equal(typeof row.file, 'string');
      assert.ok(row.file.startsWith('src/'));
      assert.equal(files.has(row.file), false, `duplicate consumer file: ${row.file}`);
      files.add(row.file);

      assert.equal(VALID_GATES.has(row.gate), true, `invalid gate: ${row.gate}`);

      const absPath = path.join(FOCUS_TIGER_ROOT, row.file);
      assert.equal(fs.existsSync(absPath), true, `missing consumer file: ${row.file}`);
    }

    const infraSet = new Set();
    for (const rel of SPEAK_SYSTEM_TTS_INFRA_FILES) {
      assert.equal(typeof rel, 'string');
      assert.ok(rel.startsWith('src/'));
      assert.equal(infraSet.has(rel), false, `duplicate infra file: ${rel}`);
      infraSet.add(rel);
      const absPath = path.join(FOCUS_TIGER_ROOT, rel);
      assert.equal(fs.existsSync(absPath), true, `missing infra file: ${rel}`);
    }
  });
});
