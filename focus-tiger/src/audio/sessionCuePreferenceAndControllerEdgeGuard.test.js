/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// test/audio-chimes-and-tts-edge-guard: offline boundary locks for session chime
// preference persistence, the interval scheduler and SessionCueController.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_CUE_PREF_STORAGE_KEY,
  SESSION_CUE_DEFAULT_VOLUME,
  SESSION_INTERVAL_MS_OFF,
  SESSION_INTERVAL_MS_3MIN,
  SESSION_INTERVAL_MS_5MIN,
  normalizeCueVolume,
  normalizeSessionIntervalMs,
  normalizeSessionCuePref,
  readSessionCuePref,
  writeSessionCuePrefEnabled,
  writeSessionIntervalMs,
  writeFocusAwarenessCardEnabled,
  writeCueVolume
} from './sessionCuePreference.js';
import { evaluateIntervalCue } from './sessionIntervalScheduler.js';
import {
  SessionCueController,
  SESSION_CUE_RELATIVE_GAIN
} from './SessionCueController.js';

function createMapStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v))
  };
}

function createTrackedAudio({ playImpl } = {}) {
  const listeners = new Map();
  return {
    src: '',
    preload: '',
    volume: 1,
    currentTime: 0,
    paused: true,
    getAttribute(k) {
      return k === 'src' ? this.src : null;
    },
    load() {},
    pause() {
      this.paused = true;
    },
    play() {
      this.paused = false;
      return playImpl ? playImpl(this) : Promise.resolve();
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type) {
      for (const fn of [...(listeners.get(type) || [])]) fn();
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    }
  };
}

function createController(storage = createMapStorage()) {
  const start = createTrackedAudio();
  const interval = createTrackedAudio();
  const end = createTrackedAudio();
  const ctrl = new SessionCueController({
    storage,
    startAudio: start,
    intervalAudio: interval,
    endAudio: end,
    mountToDocument: false
  });
  return { ctrl, start, interval, end, storage };
}

// ---- sessionCuePreference -------------------------------------------------

test('normalizeCueVolume: NaN / Infinity / non-numeric fall back to default; range clamped to 0–1', () => {
  for (const v of [NaN, Infinity, -Infinity, 'abc', undefined, {}]) {
    assert.equal(normalizeCueVolume(v), SESSION_CUE_DEFAULT_VOLUME, String(v));
  }
  assert.equal(normalizeCueVolume(-0.3), 0);
  assert.equal(normalizeCueVolume(1.7), 1);
  assert.equal(normalizeCueVolume('0.6'), 0.6);
  assert.equal(normalizeCueVolume(0), 0);
});

test('normalizeSessionIntervalMs only accepts the 3min / 5min options', () => {
  assert.equal(normalizeSessionIntervalMs(SESSION_INTERVAL_MS_3MIN), SESSION_INTERVAL_MS_3MIN);
  assert.equal(normalizeSessionIntervalMs(String(SESSION_INTERVAL_MS_5MIN)), SESSION_INTERVAL_MS_5MIN);
  for (const v of [NaN, Infinity, -1, 240000, null, undefined, 'x', true]) {
    assert.equal(normalizeSessionIntervalMs(v), SESSION_INTERVAL_MS_OFF, String(v));
  }
});

test('normalizeSessionCuePref tolerates arrays, primitives and partial objects', () => {
  for (const raw of [null, undefined, 3, 'x', true]) {
    assert.deepEqual(normalizeSessionCuePref(raw), {
      sessionStartBellEnabled: false,
      sessionEndBellEnabled: false,
      sessionIntervalMs: SESSION_INTERVAL_MS_OFF,
      focusAwarenessCardEnabled: true,
      cueVolume: SESSION_CUE_DEFAULT_VOLUME
    });
  }
  // start/end master is AND-synced.
  const half = normalizeSessionCuePref({ sessionStartBellEnabled: true, sessionEndBellEnabled: 'yes' });
  assert.equal(half.sessionStartBellEnabled, false);
  assert.equal(half.sessionEndBellEnabled, false);
});

test('readSessionCuePref: corrupt JSON, missing storage and throwing storage return defaults', () => {
  assert.deepEqual(readSessionCuePref(createMapStorage({ [SESSION_CUE_PREF_STORAGE_KEY]: '{bad' })), normalizeSessionCuePref(null));
  assert.deepEqual(readSessionCuePref(null), normalizeSessionCuePref(null));
  assert.deepEqual(readSessionCuePref(undefined), normalizeSessionCuePref(null));
  assert.deepEqual(readSessionCuePref({}), normalizeSessionCuePref(null));
  const throwing = {
    getItem() {
      throw new Error('SecurityError');
    }
  };
  assert.deepEqual(readSessionCuePref(throwing), normalizeSessionCuePref(null));
});

test('writes with no storage or quota failure never throw and keep the in-session value', () => {
  assert.equal(writeCueVolume(null, 0.8).cueVolume, 0.8);
  const quota = {
    getItem: () => null,
    setItem() {
      throw new Error('QuotaExceededError');
    }
  };
  assert.equal(writeSessionCuePrefEnabled(quota, true).sessionStartBellEnabled, true);
  assert.equal(readSessionCuePref(quota).sessionStartBellEnabled, true);
  assert.equal(writeSessionIntervalMs(quota, SESSION_INTERVAL_MS_5MIN).sessionIntervalMs, SESSION_INTERVAL_MS_5MIN);
  const after = readSessionCuePref(quota);
  assert.equal(after.sessionStartBellEnabled, true, 'failed write is not reverted by next read');
  assert.equal(after.sessionIntervalMs, SESSION_INTERVAL_MS_5MIN);
});

test('independent writers preserve the other fields', () => {
  const st = createMapStorage();
  writeSessionIntervalMs(st, SESSION_INTERVAL_MS_3MIN);
  writeCueVolume(st, 0.9);
  writeFocusAwarenessCardEnabled(st, false);
  const p = writeSessionCuePrefEnabled(st, true);
  assert.deepEqual(p, {
    sessionStartBellEnabled: true,
    sessionEndBellEnabled: true,
    sessionIntervalMs: SESSION_INTERVAL_MS_3MIN,
    focusAwarenessCardEnabled: false,
    cueVolume: 0.9
  });
  assert.deepEqual(readSessionCuePref(st), p);
});

// ---- sessionIntervalScheduler ---------------------------------------------

test('evaluateIntervalCue: invalid interval disables; NaN inputs do not throw', () => {
  for (const intervalMs of [0, -1, NaN, Infinity, 'x']) {
    assert.deepEqual(evaluateIntervalCue({ elapsedMs: 360000, targetMs: 900000, lastFiredCount: 0, intervalMs }), { action: 'disabled' });
  }
  assert.deepEqual(evaluateIntervalCue({ elapsedMs: NaN, targetMs: 900000, lastFiredCount: 0 }), { action: 'wait' });
  assert.deepEqual(
    evaluateIntervalCue({ elapsedMs: 180000, targetMs: 900000, lastFiredCount: NaN }),
    { action: 'play', firedCount: 1 }
  );
  assert.deepEqual(
    evaluateIntervalCue({ elapsedMs: 180000, targetMs: 900000, lastFiredCount: -5 }),
    { action: 'play', firedCount: 1 }
  );
});

test('evaluateIntervalCue: due beat plays, beat inside last 30s is skipped and advances count', () => {
  assert.deepEqual(evaluateIntervalCue({ elapsedMs: 179999, targetMs: 900000, lastFiredCount: 0 }), { action: 'wait' });
  assert.deepEqual(evaluateIntervalCue({ elapsedMs: 180000, targetMs: 900000, lastFiredCount: 0 }), { action: 'play', firedCount: 1 });
  assert.deepEqual(evaluateIntervalCue({ elapsedMs: 180000, targetMs: 200000, lastFiredCount: 0 }), { action: 'skip', firedCount: 1 });
  // Already fired this beat: wait for the next one.
  assert.deepEqual(evaluateIntervalCue({ elapsedMs: 200000, targetMs: 900000, lastFiredCount: 1 }), { action: 'wait' });
});

// ---- SessionCueController --------------------------------------------------

test('setVolume clamps NaN / Infinity / out-of-range and applies half relative gain', () => {
  const { ctrl, start, interval, end } = createController();
  ctrl.setVolume(NaN);
  assert.equal(ctrl.getVolume(), SESSION_CUE_DEFAULT_VOLUME);
  ctrl.setVolume(Infinity);
  assert.equal(ctrl.getVolume(), SESSION_CUE_DEFAULT_VOLUME);
  ctrl.setVolume(5);
  assert.equal(ctrl.getVolume(), 1);
  for (const el of [start, interval, end]) assert.equal(el.volume, 1 * SESSION_CUE_RELATIVE_GAIN);
  ctrl.setVolume(-2);
  assert.equal(ctrl.getVolume(), 0);
  for (const el of [start, interval, end]) assert.equal(el.volume, 0);
  ctrl.setVolume(0.8);
  assert.ok(Math.abs(start.volume - 0.8 * SESSION_CUE_RELATIVE_GAIN) < 1e-9);
});

test('disabled cues do not play and disabled interval ticks report disabled', () => {
  const { ctrl, start, end } = createController();
  assert.equal(ctrl.playStart(), false);
  assert.equal(ctrl.playEnd(), false);
  assert.equal(start.listenerCount('ended'), 0);
  assert.equal(end.listenerCount('ended'), 0);
  ctrl.startIntervalSession();
  assert.deepEqual(ctrl.tickInterval({ elapsedSeconds: 200, targetSeconds: 900 }), { action: 'disabled' });
  ctrl.stopIntervalSession();
  assert.deepEqual(ctrl.tickInterval({ elapsedSeconds: 200, targetSeconds: 900 }), { action: 'inactive' });
});

test('repeated cancelPending is idempotent and leaves no listeners', () => {
  const { ctrl, start } = createController();
  ctrl.setEnabled(true);
  ctrl.playStart();
  assert.equal(start.listenerCount('ended'), 1);
  ctrl.cancelPending();
  ctrl.cancelPending();
  ctrl.cancelPending();
  assert.equal(start.listenerCount('ended'), 0);
  assert.equal(start.listenerCount('error'), 0);
  assert.equal(start.paused, true);
});

test('rapid retrigger on the same element keeps a single listener pair; stale ended does not unduck twice', () => {
  const { ctrl, start } = createController();
  ctrl.setEnabled(true);
  let unducks = 0;
  const ambient = { isAudiblePlaying: () => true, duckTo() {}, unduck() { unducks += 1; } };
  for (let i = 0; i < 5; i += 1) ctrl.playStart({ ambient });
  assert.equal(start.listenerCount('ended'), 1);
  assert.equal(start.listenerCount('error'), 1);
  start.emit('ended');
  start.emit('ended');
  assert.equal(unducks, 1);
  assert.equal(start.listenerCount('ended'), 0);
});

test('onCueEnded throwing does not leak listeners (documents current behaviour)', async () => {
  const { ctrl, end } = createController();
  ctrl.setEnabled(true);
  ctrl.playEnd({ onCueEnded: () => { throw new Error('caller boom'); } });
  assert.throws(() => end.emit('ended'), /caller boom/);
  assert.equal(end.listenerCount('ended'), 0, 'listeners detached before callback');
});

test('tickInterval with NaN elapsed / target does not throw and does not fire callbacks', () => {
  const { ctrl } = createController();
  ctrl.setIntervalMs(SESSION_INTERVAL_MS_3MIN);
  ctrl.startIntervalSession();
  let played = 0;
  const r = ctrl.tickInterval({ elapsedSeconds: NaN, targetSeconds: NaN, onIntervalPlayed: () => { played += 1; } });
  assert.equal(typeof r.action, 'string');
  assert.equal(played, 0);
});
