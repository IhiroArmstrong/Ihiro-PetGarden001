/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FOCUS_CIRCLE_ONLINE_INTERVAL_MS,
  FOCUS_CIRCLE_ONLINE_START_DELAY_MS,
  startFocusCircleOnlinePresence
} from './focusCircleOnline.js';
import {
  FOCUS_CIRCLE_STORAGE_KEY,
  writeFocusCircleMembership
} from './focusCircleMembership.js';
import {
  FOCUS_CIRCLE_PASSIVE_SHARE_EVENT,
  FOCUS_CIRCLE_PASSIVE_SHARE_STORAGE_KEY,
  isFocusCirclePassiveShareEnabled,
  normalizeFocusCirclePassiveSharePreference,
  readFocusCirclePassiveSharePreference,
  setFocusCirclePassiveShareEnabled
} from './focusCirclePassiveShare.js';
import {
  formatFocusCirclePeerTraceLines,
  normalizeFocusCirclePeerTraces,
  sortFocusCirclePeerTracesForPanel
} from './focusCirclePeerTraces.js';
import {
  CONFIDE_NARROW_MAX_PX,
  CONFIDE_WIDE_RAIL_MIN_PX,
  confideDockLeavesMidlineClear,
  confideDockPlacement,
  confidePanelDockPlacement
} from './confideDockPlacement.js';
import {
  CONFIDE_LISTENING_IDLE_TIMING,
  DEFAULT_IDLE_ORCHESTRATOR_TIMING,
  normalizeIdleOrchestratorTiming
} from './confideListeningIdlePolicy.js';
import { confideReplyAckEmotionKey } from './confideReplyAckGesture.js';
import { CONFIDE_ROUTE } from './confide/confideRoutes.js';

const MEMBERSHIP = {
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 2
};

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

function withDesktopShell(fn) {
  const prev = globalThis.desktopShell;
  globalThis.desktopShell = { isDesktop: true };
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (prev === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = prev;
    });
}

function withBlockedLocalStorage(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('blocked');
      err.name = 'SecurityError';
      throw err;
    }
  });
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
      else delete globalThis.localStorage;
    });
}

function createFakeTimers() {
  let startCb = null;
  let startDelay = null;
  let intervalCb = null;
  let intervalMs = null;
  const clearedTimeouts = [];
  const clearedIntervals = [];
  return {
    setTimer(cb, delay) {
      startCb = cb;
      startDelay = delay;
      return 0; // intentionally falsy id to verify non-null clearing
    },
    clearTimer(id) {
      clearedTimeouts.push(id);
    },
    setIntervalTimer(cb, ms) {
      intervalCb = cb;
      intervalMs = ms;
      return 0; // intentionally falsy id to verify non-null clearing
    },
    clearIntervalTimer(id) {
      clearedIntervals.push(id);
    },
    triggerStart() {
      startCb?.();
    },
    triggerInterval() {
      intervalCb?.();
    },
    get startDelay() {
      return startDelay;
    },
    get intervalMs() {
      return intervalMs;
    },
    clearedTimeouts,
    clearedIntervals
  };
}

function createFakeTarget() {
  const listeners = new Map();
  let removeCalls = 0;
  return {
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type, fn) {
      removeCalls += 1;
      if (listeners.get(type) === fn) listeners.delete(type);
    },
    emit(type) {
      listeners.get(type)?.();
    },
    has(type) {
      return listeners.has(type);
    },
    get removeCalls() {
      return removeCalls;
    }
  };
}

const flushMicrotasks = () => new Promise((r) => setTimeout(r, 0));

describe('focusCircleOnline edge guards', () => {
  it('handles null/non-object opts and sanitizes invalid startDelayMs and intervalMs', () => {
    const timers = createFakeTimers();
    const target = createFakeTarget();

    assert.doesNotThrow(() => {
      const stopNull = startFocusCircleOnlinePresence(null);
      stopNull();
    });

    for (const badInterval of [0, -50, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 'bad']) {
      const t = createFakeTimers();
      const stop = startFocusCircleOnlinePresence({
        storage: memoryStorage(),
        startDelayMs: Number.NaN,
        intervalMs: badInterval,
        target,
        setTimer: t.setTimer,
        clearTimer: t.clearTimer,
        setIntervalTimer: t.setIntervalTimer,
        clearIntervalTimer: t.clearIntervalTimer
      });
      assert.equal(t.startDelay, FOCUS_CIRCLE_ONLINE_START_DELAY_MS);
      t.triggerStart();
      assert.equal(t.intervalMs, FOCUS_CIRCLE_ONLINE_INTERVAL_MS);
      stop();
    }

    const stopZeroStart = startFocusCircleOnlinePresence({
      storage: memoryStorage(),
      startDelayMs: 0,
      intervalMs: 5000,
      target,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      setIntervalTimer: timers.setIntervalTimer,
      clearIntervalTimer: timers.clearIntervalTimer
    });
    assert.equal(timers.startDelay, 0);
    stopZeroStart();
  });

  it('prevents concurrent online_heartbeat re-entry while still allowing online_leave on pagehide', async () => {
    await withDesktopShell(async () => {
      const storage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      const timers = createFakeTimers();
      const target = createFakeTarget();
      const calls = [];
      let releaseFirst = null;

      const stop = startFocusCircleOnlinePresence({
        storage,
        search: '',
        startDelayMs: 10,
        intervalMs: 100,
        isHidden: () => false,
        target,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        setIntervalTimer: timers.setIntervalTimer,
        clearIntervalTimer: timers.clearIntervalTimer,
        postCircle: async (payload) => {
          calls.push(payload.action);
          if (payload.action === 'online_heartbeat' && calls.filter((a) => a === 'online_heartbeat').length === 1) {
            await new Promise((r) => {
              releaseFirst = r;
            });
            return { ok: true, membership: { ...MEMBERSHIP, memberCount: 4 } };
          }
          return { ok: true, membership: { ...MEMBERSHIP, memberCount: 5 } };
        }
      });

      timers.triggerStart();
      await flushMicrotasks();
      assert.deepEqual(calls, ['online_heartbeat']);

      // Interval tick while first heartbeat is still in flight must be ignored
      timers.triggerInterval();
      timers.triggerInterval();
      await flushMicrotasks();
      assert.deepEqual(calls, ['online_heartbeat']);

      // pagehide online_leave must still fire immediately even with heartbeat in flight
      target.emit('pagehide');
      await flushMicrotasks();
      assert.deepEqual(calls, ['online_heartbeat', 'online_leave']);

      // Release first heartbeat, then next interval tick should run normally
      releaseFirst();
      await flushMicrotasks();
      assert.equal(JSON.parse(storage.getItem(FOCUS_CIRCLE_STORAGE_KEY)).memberCount, 4);

      timers.triggerInterval();
      await flushMicrotasks();
      assert.deepEqual(calls, ['online_heartbeat', 'online_leave', 'online_heartbeat']);
      assert.equal(JSON.parse(storage.getItem(FOCUS_CIRCLE_STORAGE_KEY)).memberCount, 5);

      stop();
    });
  });

  it('catches postCircle rejections, releases in-flight lock, and skips hidden/disabled/non-member beats', async () => {
    await withDesktopShell(async () => {
      const storage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      const timers = createFakeTimers();
      const target = createFakeTarget();
      let hidden = false;
      let attempts = 0;

      const stop = startFocusCircleOnlinePresence({
        storage,
        search: '',
        isHidden: () => hidden,
        target,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        setIntervalTimer: timers.setIntervalTimer,
        clearIntervalTimer: timers.clearIntervalTimer,
        postCircle: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('network down');
          if (attempts === 2) return { ok: false };
          return { ok: true, membership: { ...MEMBERSHIP, memberCount: 7 } };
        }
      });

      // Attempt 1: rejects, lock must be released
      timers.triggerStart();
      await flushMicrotasks();
      assert.equal(attempts, 1);

      // Hidden tab skips online_heartbeat
      hidden = true;
      timers.triggerInterval();
      await flushMicrotasks();
      assert.equal(attempts, 1);

      // Unhide -> attempt 2 returns ok: false (no overwrite)
      hidden = false;
      timers.triggerInterval();
      await flushMicrotasks();
      assert.equal(attempts, 2);
      assert.equal(JSON.parse(storage.getItem(FOCUS_CIRCLE_STORAGE_KEY)).memberCount, 2);

      // Attempt 3 succeeds
      timers.triggerInterval();
      await flushMicrotasks();
      assert.equal(attempts, 3);
      assert.equal(JSON.parse(storage.getItem(FOCUS_CIRCLE_STORAGE_KEY)).memberCount, 7);

      // Missing membership skips
      writeFocusCircleMembership(storage, null);
      timers.triggerInterval();
      await flushMicrotasks();
      assert.equal(attempts, 3);

      stop();

      // Disabled via search query skips completely
      const disabledTimers = createFakeTimers();
      let disabledCalls = 0;
      const stopDisabled = startFocusCircleOnlinePresence({
        storage: memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP) }),
        search: '?focusCircle=0',
        isHidden: () => false,
        target: createFakeTarget(),
        setTimer: disabledTimers.setTimer,
        clearTimer: disabledTimers.clearTimer,
        setIntervalTimer: disabledTimers.setIntervalTimer,
        clearIntervalTimer: disabledTimers.clearIntervalTimer,
        postCircle: async () => {
          disabledCalls += 1;
          return { ok: true };
        }
      });
      disabledTimers.triggerStart();
      await flushMicrotasks();
      assert.equal(disabledCalls, 0);
      stopDisabled();
    });
  });

  it('clears falsy timer ids, removes pagehide listener, and makes stop() idempotent', async () => {
    await withDesktopShell(async () => {
      const storage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      const timers = createFakeTimers();
      const target = createFakeTarget();
      let release = null;

      const stop = startFocusCircleOnlinePresence({
        storage,
        search: '',
        isHidden: () => false,
        target,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        setIntervalTimer: timers.setIntervalTimer,
        clearIntervalTimer: timers.clearIntervalTimer,
        postCircle: async () => {
          await new Promise((r) => {
            release = r;
          });
          return { ok: true, membership: { ...MEMBERSHIP, memberCount: 9 } };
        }
      });

      assert.equal(target.has('pagehide'), true);
      timers.triggerStart();
      await flushMicrotasks();
      stop();
      stop(); // idempotent second call

      assert.deepEqual(timers.clearedIntervals, [0]);
      assert.equal(target.has('pagehide'), false);
      assert.equal(target.removeCalls, 1);

      // Resolving after stop must not write membership
      release();
      await flushMicrotasks();
      assert.equal(JSON.parse(storage.getItem(FOCUS_CIRCLE_STORAGE_KEY)).memberCount, 2);

      // Stopping before startDelay clears start timer (id 0) and ignores late trigger
      const timers2 = createFakeTimers();
      const target2 = createFakeTarget();
      let lateCalls = 0;
      const stopEarly = startFocusCircleOnlinePresence({
        storage,
        search: '',
        isHidden: () => false,
        target: target2,
        setTimer: timers2.setTimer,
        clearTimer: timers2.clearTimer,
        setIntervalTimer: timers2.setIntervalTimer,
        clearIntervalTimer: timers2.clearIntervalTimer,
        postCircle: async () => {
          lateCalls += 1;
          return { ok: true };
        }
      });
      stopEarly();
      stopEarly();
      assert.deepEqual(timers2.clearedTimeouts, [0]);
      assert.deepEqual(timers2.clearedIntervals, []);
      timers2.triggerStart();
      await flushMicrotasks();
      assert.equal(lateCalls, 0);
    });
  });
});

describe('focusCirclePassiveShare edge guards', () => {
  it('normalizes corrupt, non-boolean, and prototype-polluted payloads safely', () => {
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference(null), { sharePassiveMarks: true });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference(undefined), { sharePassiveMarks: true });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference('false'), { sharePassiveMarks: true });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference(0), { sharePassiveMarks: true });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference([]), { sharePassiveMarks: true });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference({ sharePassiveMarks: 'false' }), {
      sharePassiveMarks: true
    });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference({ sharePassiveMarks: 0 }), {
      sharePassiveMarks: true
    });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference({ sharePassiveMarks: false }), {
      sharePassiveMarks: false
    });

    // Inherited prototype property must not flip opt-out
    const inherited = Object.create({ sharePassiveMarks: false });
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference(inherited), {
      sharePassiveMarks: true
    });

    // JSON __proto__ payload must not flip opt-out
    const protoPayload = JSON.parse('{"__proto__":{"sharePassiveMarks":false}}');
    assert.deepEqual(normalizeFocusCirclePassiveSharePreference(protoPayload), {
      sharePassiveMarks: true
    });
  });

  it('handles corrupt JSON, throwing getItem, null storage, and silent write failures', async () => {
    assert.deepEqual(readFocusCirclePassiveSharePreference(null), { sharePassiveMarks: true });
    assert.deepEqual(
      readFocusCirclePassiveSharePreference(
        memoryStorage({ [FOCUS_CIRCLE_PASSIVE_SHARE_STORAGE_KEY]: '{not-valid-json' })
      ),
      { sharePassiveMarks: true }
    );
    assert.deepEqual(
      readFocusCirclePassiveSharePreference({
        getItem() {
          throw new Error('SecurityError');
        }
      }),
      { sharePassiveMarks: true }
    );

    // Blocked default storage with null storage arg returns persisted: false
    await withBlockedLocalStorage(() => {
      const res = setFocusCirclePassiveShareEnabled(null, false);
      assert.deepEqual(res, { sharePassiveMarks: false, persisted: false });
    });

    // Silent no-op setItem detected via read-back mismatch
    let dispatched = 0;
    const silentStorage = {
      getItem: () => JSON.stringify({ sharePassiveMarks: true }),
      setItem: () => {}
    };
    const res = setFocusCirclePassiveShareEnabled(silentStorage, false, {
      dispatch: () => {
        dispatched += 1;
      }
    });
    assert.deepEqual(res, { sharePassiveMarks: true, persisted: false });
    assert.equal(dispatched, 0);
  });

  it('handles null opts and throwing dispatch callback without losing persisted state', () => {
    const storage = memoryStorage();
    const resNullOpts = setFocusCirclePassiveShareEnabled(storage, false, null);
    assert.deepEqual(resNullOpts, { sharePassiveMarks: false, persisted: true });
    assert.equal(isFocusCirclePassiveShareEnabled(storage), false);

    const events = [];
    const resToggleBack = setFocusCirclePassiveShareEnabled(storage, true, {
      dispatch: (name) => {
        events.push(name);
      }
    });
    assert.deepEqual(resToggleBack, { sharePassiveMarks: true, persisted: true });
    assert.deepEqual(events, [FOCUS_CIRCLE_PASSIVE_SHARE_EVENT]);

    const resThrowingDispatch = setFocusCirclePassiveShareEnabled(storage, false, {
      dispatch: () => {
        throw new Error('listener boom');
      }
    });
    assert.deepEqual(resThrowingDispatch, { sharePassiveMarks: false, persisted: true });
    assert.equal(isFocusCirclePassiveShareEnabled(storage), false);
  });
});

describe('focusCirclePeerTraces edge guards', () => {
  it('filters corrupt, non-array, array-row, and whitespace-only rows in normalizeFocusCirclePeerTraces', () => {
    assert.deepEqual(normalizeFocusCirclePeerTraces(null), []);
    assert.deepEqual(normalizeFocusCirclePeerTraces(undefined), []);
    assert.deepEqual(normalizeFocusCirclePeerTraces({}), []);
    assert.deepEqual(normalizeFocusCirclePeerTraces('traces'), []);

    const normalized = normalizeFocusCirclePeerTraces([
      null,
      undefined,
      42,
      ['t1', 'p1', 'm1'],
      { traceId: '   ', phraseKey: 'p1', authorMemberId: 'm1' },
      { traceId: 't1', phraseKey: '  ', authorMemberId: 'm1' },
      { traceId: 't1', phraseKey: 'p1', authorMemberId: '' },
      {
        traceId: 't2',
        phraseKey: 'P2',
        authorMemberId: 'm2',
        hasResponded: false,
        respondPhraseKey: '   '
      },
      {
        traceId: 't3',
        phraseKey: 'P3',
        authorMemberId: 'm3',
        hasResponded: 1,
        respondPhraseKey: 'R3'
      }
    ]);

    assert.deepEqual(normalized, [
      { traceId: 't2', phraseKey: 'P2', authorMemberId: 'm2', hasResponded: false },
      {
        traceId: 't3',
        phraseKey: 'P3',
        authorMemberId: 'm3',
        hasResponded: true,
        respondPhraseKey: 'R3'
      }
    ]);
  });

  it('guards sortFocusCirclePeerTracesForPanel against non-arrays and preserves input order', () => {
    assert.deepEqual(sortFocusCirclePeerTracesForPanel(null), []);
    assert.deepEqual(sortFocusCirclePeerTracesForPanel(undefined), []);
    assert.deepEqual(sortFocusCirclePeerTracesForPanel({}), []);
    assert.deepEqual(sortFocusCirclePeerTracesForPanel([]), []);

    const input = [
      { traceId: 'a', phraseKey: 'p1', authorMemberId: 'm1', hasResponded: false },
      { traceId: 'b', phraseKey: 'p2', authorMemberId: 'm2', hasResponded: false }
    ];
    const sorted = sortFocusCirclePeerTracesForPanel(input);
    assert.deepEqual(sorted.map((r) => r.traceId), ['b', 'a']);
    assert.deepEqual(input.map((r) => r.traceId), ['a', 'b']);
  });

  it('handles missing/null opts, missing t, and prevents {phrase} and $&-pattern injection in formatFocusCirclePeerTraceLines', () => {
    assert.deepEqual(formatFocusCirclePeerTraceLines(), { leaveLine: '', respondLine: null });
    assert.deepEqual(formatFocusCirclePeerTraceLines(null), { leaveLine: '', respondLine: null });
    assert.deepEqual(formatFocusCirclePeerTraceLines({ trace: null, t: (k) => k }), {
      leaveLine: '',
      respondLine: null
    });

    // Missing t falls back to identity stringifier
    const fallback = formatFocusCirclePeerTraceLines({
      trace: { traceId: 't1', phraseKey: 'PHRASE_1', authorMemberId: 'm1', hasResponded: false },
      storage: null,
      search: ''
    });
    assert.equal(fallback.leaveLine, 'FOCUS_CIRCLE_PEER_TRACES_LEAVE_LINE');
    assert.equal(fallback.respondLine, null);

    // Special replacement tokens ($&, $$, {phrase}) in displayName & phrase must stay literal
    const formatted = formatFocusCirclePeerTraceLines({
      trace: {
        traceId: 't1',
        phraseKey: 'LEAVE_KEY',
        authorMemberId: 'm1',
        hasResponded: true,
        respondPhraseKey: 'RESP_KEY'
      },
      storage: memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP) }),
      search: '',
      t: (key) =>
        ({
          FOCUS_CIRCLE_IDENTITY_ANON_LABEL: 'Peer $& {phrase} $$',
          FOCUS_CIRCLE_PEER_TRACES_LEAVE_LINE: '{name} -> {phrase}',
          FOCUS_CIRCLE_PEER_TRACES_RESPOND_LINE: 'Reply: {phrase}',
          LEAVE_KEY: 'Calm $& breath',
          RESP_KEY: 'Noticed $$1'
        })[key] ?? key
    });

    assert.equal(formatted.leaveLine, 'Peer $& {phrase} $$ -> Calm $& breath');
    assert.equal(formatted.respondLine, 'Reply: Noticed $$1');

    // Identity disabled via query param uses anonLabel
    const disabledId = formatFocusCirclePeerTraceLines({
      trace: {
        traceId: 't1',
        phraseKey: 'LEAVE_KEY',
        authorMemberId: 'm1',
        hasResponded: false
      },
      storage: memoryStorage(),
      search: '?focusCircleIdentity=0',
      t: (key) =>
        ({
          FOCUS_CIRCLE_IDENTITY_ANON_LABEL: 'Quiet peer',
          FOCUS_CIRCLE_PEER_TRACES_LEAVE_LINE: '{name}: {phrase}',
          LEAVE_KEY: 'Sat here'
        })[key] ?? key
    });
    assert.equal(disabledId.leaveLine, 'Quiet peer: Sat here');
    assert.equal(disabledId.respondLine, null);
  });
});

describe('confideDockPlacement edge guards', () => {
  it('handles non-finite, negative, zero, string, and boundary viewport widths without NaN', () => {
    for (const centerInput of [
      undefined,
      null,
      '',
      'abc',
      {},
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -1000,
      -1,
      0,
      CONFIDE_NARROW_MAX_PX
    ]) {
      assert.equal(confideDockPlacement(centerInput), 'center');
      assert.equal(confidePanelDockPlacement(centerInput), 'center');
    }

    for (const bottomInput of [479.01, 480, '600', 899, 899.99]) {
      assert.equal(confideDockPlacement(bottomInput), 'bottom');
      assert.equal(confidePanelDockPlacement(bottomInput), 'bottom');
    }

    for (const rightInput of [CONFIDE_WIDE_RAIL_MIN_PX, 900.5, '1280', 1440, 3840]) {
      assert.equal(confideDockPlacement(rightInput), 'right');
      assert.equal(confidePanelDockPlacement(rightInput), 'right');
    }
  });

  it('confideDockLeavesMidlineClear rejects unknown and prototype-key placements', () => {
    assert.equal(confideDockLeavesMidlineClear('right'), true);
    assert.equal(confideDockLeavesMidlineClear('bottom'), true);
    assert.equal(confideDockLeavesMidlineClear('center'), false);
    assert.equal(confideDockLeavesMidlineClear(null), false);
    assert.equal(confideDockLeavesMidlineClear(undefined), false);
    assert.equal(confideDockLeavesMidlineClear('__proto__'), false);
    assert.equal(confideDockLeavesMidlineClear('constructor'), false);
  });
});

describe('confideListeningIdlePolicy edge guards', () => {
  it('keeps exported timing presets frozen', () => {
    assert.equal(Object.isFrozen(DEFAULT_IDLE_ORCHESTRATOR_TIMING), true);
    assert.equal(Object.isFrozen(CONFIDE_LISTENING_IDLE_TIMING), true);
  });

  it('guards against null/non-object input, Infinity, -Infinity, NaN, zero, Symbol, and negative/fractional values', () => {
    assert.deepEqual(normalizeIdleOrchestratorTiming(), {
      breathPingpongCycles: 2,
      blinkPingpongCycles: 1
    });
    assert.deepEqual(normalizeIdleOrchestratorTiming(null), {
      breathPingpongCycles: 2,
      blinkPingpongCycles: 1
    });
    assert.deepEqual(normalizeIdleOrchestratorTiming('invalid'), {
      breathPingpongCycles: 2,
      blinkPingpongCycles: 1
    });
    assert.deepEqual(
      normalizeIdleOrchestratorTiming({
        breathPingpongCycles: Number.POSITIVE_INFINITY,
        blinkPingpongCycles: Number.POSITIVE_INFINITY
      }),
      { breathPingpongCycles: 2, blinkPingpongCycles: 1 }
    );
    assert.deepEqual(
      normalizeIdleOrchestratorTiming({
        breathPingpongCycles: Number.NEGATIVE_INFINITY,
        blinkPingpongCycles: Number.NaN
      }),
      { breathPingpongCycles: 2, blinkPingpongCycles: 1 }
    );
    assert.deepEqual(
      normalizeIdleOrchestratorTiming({
        breathPingpongCycles: 0,
        blinkPingpongCycles: -0
      }),
      { breathPingpongCycles: 2, blinkPingpongCycles: 1 }
    );
    assert.deepEqual(
      normalizeIdleOrchestratorTiming({
        breathPingpongCycles: Symbol('b'),
        blinkPingpongCycles: Symbol('k')
      }),
      { breathPingpongCycles: 2, blinkPingpongCycles: 1 }
    );
    assert.deepEqual(
      normalizeIdleOrchestratorTiming({
        breathPingpongCycles: -5,
        blinkPingpongCycles: 0.25
      }),
      { breathPingpongCycles: 1, blinkPingpongCycles: 1 }
    );
    assert.deepEqual(
      normalizeIdleOrchestratorTiming({
        breathPingpongCycles: 3.9,
        blinkPingpongCycles: '4.7'
      }),
      { breathPingpongCycles: 3, blinkPingpongCycles: 4 }
    );
  });
});

describe('confideReplyAckGesture edge guards', () => {
  it('handles null, undefined, primitives, non-string routes, Symbol, and prototype keys safely', () => {
    assert.equal(confideReplyAckEmotionKey(), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey(null), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey(undefined), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey('safety_redirect'), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey(123), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({}), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({ route: null }), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({ route: '' }), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({ route: 42 }), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({ route: Symbol('r') }), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({ route: '__proto__' }), 'mindfulAcknowledge');
    assert.equal(confideReplyAckEmotionKey({ route: 'constructor' }), 'mindfulAcknowledge');
  });

  it('maps every CONFIDE_ROUTE value deterministically', () => {
    assert.equal(
      confideReplyAckEmotionKey({ route: CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS }),
      null
    );
    assert.equal(
      confideReplyAckEmotionKey({ route: CONFIDE_ROUTE.SAFETY_REDIRECT }),
      'nodBow'
    );
    for (const route of [
      CONFIDE_ROUTE.SAFETY_CARE,
      CONFIDE_ROUTE.ANXIOUS,
      CONFIDE_ROUTE.TIRED,
      CONFIDE_ROUTE.STUCK,
      CONFIDE_ROUTE.SAD,
      CONFIDE_ROUTE.SCATTERED,
      CONFIDE_ROUTE.FALLBACK,
      CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
    ]) {
      assert.equal(confideReplyAckEmotionKey({ route }), 'mindfulAcknowledge');
    }
  });
});
