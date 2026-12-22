/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for the focus timer, open-ended clock, custom ritual
// playback runner and breath engine state machines.

import test from 'node:test';
import assert from 'node:assert/strict';

import { FocusSession } from './FocusSession.js';
import {
  OPEN_ENDED_HARD_CAP_MS,
  computeOpenEndedElapsedMs,
  planOpenEndedRestart
} from './openEndedFocus.js';
import {
  CUSTOM_RITUAL_PLAYBACK_MAX_BREATH_ROUNDS,
  createCustomRitualPlayback,
  expandBreathPhases
} from './customRitual/customRitualPlayback.js';
import { createCustomRitualPlaybackController } from './customRitual/customRitualPlaybackController.js';
import { BreathEngine } from '../components/breath-pacer/breath-engine.js';

// ---------- FocusSession ----------

test('FocusSession: target minutes reject 0 / negative / NaN / Infinity and clamp to 1..90', () => {
  for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, 'abc', undefined, null]) {
    const s = new FocusSession(bad);
    assert.equal(s.targetMinutes, 25, String(bad));
    s.setTargetMinutes(bad);
    assert.equal(s.targetMinutes, 25, String(bad));
  }
  assert.equal(new FocusSession(0.2).targetMinutes, 1);
  assert.equal(new FocusSession(1e9).targetMinutes, 90);
  const s = new FocusSession(10);
  assert.deepEqual(s.extendTargetMinutes(Number.NaN).applied, false);
  assert.equal(s.extendTargetMinutes(-3).applied, false);
  assert.equal(s.extendTargetMinutes(Number.POSITIVE_INFINITY).applied, false);
  assert.equal(s.targetMinutes, 10);
  assert.equal(s.extendTargetMinutes(500).minutes, 90);
  assert.equal(s.extendTargetMinutes(5).reason, 'at_cap');
});

test('FocusSession: pause / resume / stop are idempotent under rapid repeated clicks', () => {
  let now = 0;
  const s = new FocusSession(10);
  s.start({ now: () => now });
  now = 60_000;
  s.pause();
  s.pause();
  s.pause();
  now = 120_000;
  assert.equal(s.getElapsedSeconds(), 60);
  s.resume();
  s.resume();
  assert.equal(s.isPaused(), false);
  now = 150_000;
  assert.equal(s.getElapsedSeconds(), 90);
  s.stop();
  s.stop();
  s.resume(); // resume after stop must not revive the session
  assert.equal(s.isRunning, false);
  assert.equal(s.getElapsedSeconds(), 0);
  assert.equal(s.hasReachedTarget(), false);
});

test('FocusSession: clock rollback never yields negative or NaN elapsed; paused rollback keeps frozen value', () => {
  let now = 1_000_000;
  const s = new FocusSession(5);
  s.start({ now: () => now });
  now += 30_000;
  s.pause();
  now -= 3_600_000; // system clock set back one hour while paused
  assert.equal(s.getElapsedSeconds(), 30);
  s.resume();
  // After resume the wall clock is the truth again; it must stay finite and >= 0.
  assert.ok(Number.isFinite(s.getElapsedSeconds()) && s.getElapsedSeconds() >= 0);
  now -= 10_000; // rollback while running
  assert.ok(s.getElapsedSeconds() >= 0);
  now = Number.NaN;
  assert.equal(s.getElapsedSeconds(), 0);
});

test('FocusSession: background jump / sleep past the target reaches it once and level stays <= 1', () => {
  let now = 0;
  const s = new FocusSession(1);
  s.start({ now: () => now });
  now += 8 * 3_600_000; // laptop slept 8 hours
  assert.equal(s.hasReachedTarget(), true);
  assert.equal(s.getFocusLevel(), 1);
  assert.equal(s.hasReachedTarget(), true);
});

test('FocusSession: open-ended elapsed is capped at 24h and midnight crossing is continuous', () => {
  const midnight = new Date(2026, 11, 22, 23, 50, 0).getTime();
  let now = midnight;
  const s = new FocusSession(25);
  s.setDurationMode('open');
  s.start({ now: () => now });
  now += 20 * 60_000; // 00:10 next day
  assert.equal(s.getElapsedSeconds(), 1200);
  now = midnight + 3 * OPEN_ENDED_HARD_CAP_MS;
  assert.equal(s.getElapsedSeconds(), OPEN_ENDED_HARD_CAP_MS / 1000);
});

// ---------- openEndedFocus ----------

test('openEndedFocus: malformed persisted session and non-finite times return 0, never NaN', () => {
  for (const bad of [null, undefined, {}, { mode: 'fixed', startedAtMs: 0 }, { mode: 'open', startedAtMs: 'x' }]) {
    assert.equal(computeOpenEndedElapsedMs(bad, 1000), 0);
  }
  const sess = { mode: 'open', startedAtMs: 0, pausedTotalMs: Number.NaN, lastActiveAtMs: 0 };
  assert.equal(computeOpenEndedElapsedMs(sess, Number.NaN), 0);
  assert.equal(computeOpenEndedElapsedMs(sess, -5000), 0); // clock before start
  assert.equal(planOpenEndedRestart(null, 0).action, 'none');
  assert.equal(planOpenEndedRestart({ mode: 'open', closed: true }, 0).action, 'none');
});

// ---------- custom ritual playback ----------

function breathRitual(rounds) {
  return {
    id: 'crt_edge',
    title: 'Edge',
    ambientSoundId: null,
    steps: [{ kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds }]
  };
}

test('custom ritual breath: absurd finite rounds are capped instead of exhausting memory', () => {
  const phases = expandBreathPhases(breathRitual(5e7).steps[0]);
  assert.equal(phases.length, 2 * CUSTOM_RITUAL_PLAYBACK_MAX_BREATH_ROUNDS);
  const normal = expandBreathPhases(breathRitual(3).steps[0]);
  assert.equal(normal.length, 6);
});

test('custom ritual silence: tiny fractional interval bell never loops unbounded and rings are bounded per tick', () => {
  let clock = 0;
  let bells = 0;
  const s = createCustomRitualPlayback(
    {
      id: 'crt_tiny',
      title: 'Tiny',
      ambientSoundId: null,
      steps: [{ kind: 'silence', durationSec: 1e9, intervalBellSec: 1e-9 }]
    },
    { now: () => clock, onBell: () => { bells += 1; } }
  );
  s.start();
  clock = 60_000;
  const t0 = Date.now();
  s.tick();
  assert.ok(Date.now() - t0 < 1000, 'tick must return promptly');
  assert.ok(bells <= 3, `bells ${bells}`);
});

test('custom ritual silence: interval bells keep original schedule (strictly before the end)', () => {
  let clock = 0;
  const at = [];
  const s = createCustomRitualPlayback(
    {
      id: 'crt_bells',
      title: 'Bells',
      ambientSoundId: null,
      steps: [{ kind: 'silence', durationSec: 10, intervalBellSec: 3 }]
    },
    { now: () => clock, onBell: (role) => at.push([role, clock / 1000]) }
  );
  s.start();
  for (let t = 250; t <= 10_000; t += 250) {
    clock = t;
    s.tick();
  }
  assert.deepEqual(at, [['interval', 3], ['interval', 6], ['interval', 9]]);
  assert.equal(s.snapshot().completed, true);
});

test('custom ritual: completion fires once despite extra ticks / start / continue after finishing', () => {
  let clock = 0;
  let completes = 0;
  const s = createCustomRitualPlayback(
    {
      id: 'crt_once',
      title: 'Once',
      ambientSoundId: null,
      steps: [{ kind: 'silence', durationSec: 2 }]
    },
    { now: () => clock, onComplete: () => { completes += 1; } }
  );
  s.start();
  clock = 5_000;
  s.tick();
  s.tick();
  s.start();
  s.continuePrompt();
  s.leave();
  assert.equal(completes, 1);
  assert.equal(s.snapshot().completed, true);
  assert.equal(s.snapshot().leftEarly, false);
});

test('custom ritual: leave stops later ticks from completing or advancing', () => {
  let clock = 0;
  let completes = 0;
  let leaves = 0;
  const s = createCustomRitualPlayback(
    {
      id: 'crt_leave',
      title: 'Leave',
      ambientSoundId: null,
      steps: [{ kind: 'silence', durationSec: 2 }, { kind: 'prompt', text: 'p' }]
    },
    { now: () => clock, onComplete: () => { completes += 1; }, onLeave: () => { leaves += 1; } }
  );
  s.start();
  s.leave();
  clock = 60_000;
  s.tick();
  s.continuePrompt();
  assert.equal(completes, 0);
  assert.equal(leaves, 1);
  assert.equal(s.snapshot().leftEarly, true);
});

test('custom ritual: clock rollback during a silence step does not complete it early', () => {
  let clock = 100_000;
  const s = createCustomRitualPlayback(
    {
      id: 'crt_rollback',
      title: 'Rollback',
      ambientSoundId: null,
      steps: [{ kind: 'silence', durationSec: 10 }, { kind: 'prompt', text: 'p' }]
    },
    { now: () => clock }
  );
  s.start();
  clock += 5_000;
  assert.equal(s.tick().remainingSec, 5);
  clock -= 3_600_000;
  const v = s.tick();
  assert.equal(v.stepIndex, 0);
  assert.equal(v.remainingSec, 10);
  assert.equal(v.completed, false);
});

test('custom ritual controller: restart / leave clear the interval timer (no late ticks)', () => {
  const realSet = globalThis.setInterval;
  const realClear = globalThis.clearInterval;
  const live = new Set();
  let seq = 0;
  globalThis.setInterval = () => { const id = ++seq; live.add(id); return id; };
  globalThis.clearInterval = (id) => { live.delete(id); };
  try {
    const hud = { shown: 0, open: false, show() { this.shown += 1; this.open = true; }, hide() { this.open = false; }, isOpen() { return this.open; } };
    const c = createCustomRitualPlaybackController({ hud });
    const ritual = { id: 'crt_ctl', title: 'Ctl', ambientSoundId: null, steps: [{ kind: 'prompt', text: 'p' }] };
    assert.equal(c.start(ritual).ok, true);
    assert.equal(live.size, 1);
    c.start(ritual); // rapid restart
    assert.equal(live.size, 1);
    c.leave();
    assert.equal(live.size, 0);
    c.leave();
    assert.equal(live.size, 0);
    assert.equal(c.start({ ...ritual, steps: [] }).ok, false);
    assert.equal(live.size, 0);
  } finally {
    globalThis.setInterval = realSet;
    globalThis.clearInterval = realClear;
  }
});

// ---------- BreathEngine ----------

test('BreathEngine: complete fires once; ticks after completion and repeated stop are inert', () => {
  const timers = new Map();
  let id = 0;
  const engine = new BreathEngine({
    setTimer: (fn) => { id += 1; timers.set(id, fn); return id; },
    clearTimer: (tid) => { timers.delete(tid); }
  });
  let completes = 0;
  engine.on('complete', () => { completes += 1; });
  engine.start({ inhale: 1, hold: 0, exhale: 1 }, 1);
  for (let i = 0; i < 5; i += 1) engine.advanceTick();
  assert.equal(completes, 1);
  assert.equal(timers.size, 0);
  engine.advanceTick();
  engine.stop();
  engine.stop();
  assert.equal(completes, 1);
  assert.equal(engine.getState().running, false);
});

test('BreathEngine: restart replaces the previous timer; pause/resume repeated clicks are idempotent', () => {
  const timers = new Map();
  let id = 0;
  const engine = new BreathEngine({
    setTimer: (fn) => { id += 1; timers.set(id, fn); return id; },
    clearTimer: (tid) => { timers.delete(tid); }
  });
  engine.start({ inhale: 2, hold: 1, exhale: 2 }, 3);
  engine.start({ inhale: 2, hold: 1, exhale: 2 }, 3);
  assert.equal(timers.size, 1);
  engine.pause();
  engine.pause();
  engine.advanceTick();
  assert.equal(engine.getState().remainingSeconds, 2);
  engine.resume();
  engine.resume();
  engine.advanceTick();
  assert.equal(engine.getState().remainingSeconds, 1);
  engine.stop();
  assert.equal(timers.size, 0);
});
