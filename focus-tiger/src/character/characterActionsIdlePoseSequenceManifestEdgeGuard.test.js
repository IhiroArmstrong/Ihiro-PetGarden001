/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for:
 *   src/character/Actions.js
 *   src/character/IdleOrchestrator.js
 *   src/character/PoseManager.js
 *   src/character/SpriteSequencePlayer.js
 *   src/character/companionGestureCatalog.js
 *   src/character/spriteManifest.js
 *
 * Pure Node (no DOM, no asset files). Compatible with Node 20 and Node 24.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { playAction, ACTIONS } from './Actions.js';
import {
  IdleOrchestrator,
  IDLE_BREATH_PINGPONG_CYCLES,
  IDLE_BLINK_PINGPONG_CYCLES
} from './IdleOrchestrator.js';
import { PoseManager, POSE_KEYS } from './PoseManager.js';
import {
  SpriteSequencePlayer,
  advanceSpriteFrame,
  SPRITE_LOOP_MODES
} from './SpriteSequencePlayer.js';
import {
  COMPANION_GESTURE_CHAINS,
  COMPANION_GESTURE_ONESHOTS
} from './companionGestureCatalog.js';
import { SPRITE_SEQUENCES } from './spriteManifest.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'];

function withSilencedWarn(fn) {
  const original = console.warn;
  const warnings = [];
  console.warn = (...args) => { warnings.push(args.map(String).join(' ')); };
  try {
    const value = fn();
    return { value, warnings };
  } finally {
    console.warn = original;
  }
}

/** Save / restore globals used by the fake DOM + clock. */
function installEnv({ canvas = true } = {}) {
  const saved = {
    document: globalThis.document,
    raf: globalThis.requestAnimationFrame,
    cancel: globalThis.cancelAnimationFrame,
    now: performance.now,
    ResizeObserver: globalThis.ResizeObserver
  };
  let now = 1000;
  let nextId = 1;
  const rafQueue = new Map();
  performance.now = () => now;
  globalThis.requestAnimationFrame = (fn) => {
    const id = nextId++;
    rafQueue.set(id, fn);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => { rafQueue.delete(id); };

  const makeEl = () => ({
    id: '', className: '', alt: '', decoding: '', draggable: false,
    style: {}, clientWidth: 400, clientHeight: 400, offsetWidth: 400,
    _attrs: {},
    set src(v) { this._attrs.src = v; },
    get src() { return this._attrs.src || ''; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    appendChild() {},
    remove() { this.removed = true; }
  });
  const canvasEl = { style: {} };
  let disconnected = 0;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() { disconnected += 1; }
  };
  globalThis.document = {
    createElement: () => makeEl(),
    getElementById: (id) => (canvas && id === 'scene-canvas' ? canvasEl : null)
  };

  return {
    makeEl,
    canvasEl,
    rafQueue,
    get now() { return now; },
    set now(v) { now = v; },
    get disconnected() { return disconnected; },
    step(ms, timestamp) {
      now += ms;
      const fns = [...rafQueue.values()];
      rafQueue.clear();
      for (const fn of fns) fn(timestamp === undefined ? now : timestamp);
    },
    restore() {
      globalThis.document = saved.document;
      globalThis.requestAnimationFrame = saved.raf;
      globalThis.cancelAnimationFrame = saved.cancel;
      performance.now = saved.now;
      globalThis.ResizeObserver = saved.ResizeObserver;
    }
  };
}

function frameNo(src) {
  const m = String(src || '').match(/frame_(\d+)\.png$/);
  return m ? Number(m[1]) : null;
}

// ───────────────────────────── Actions ─────────────────────────────

describe('Actions.playAction edge guards', () => {
  function fakeCharacter(clips) {
    const calls = [];
    const action = {
      clampWhenFinished: false,
      reset() { calls.push('reset'); return this; },
      setLoop(mode) { calls.push(['setLoop', mode]); return this; },
      play() { calls.push('play'); return this; }
    };
    return {
      calls,
      character: { clips, mixer: { clipAction(clip) { calls.push(['clipAction', clip]); return action; } } }
    };
  }

  it('non-string action names (objects, arrays, booleans, symbols) warn and never reach the mixer', () => {
    for (const name of [{}, [], true, false, 0, () => 'SIT']) {
      const { calls, character } = fakeCharacter({ SIT: { name: 'SIT' } });
      const { warnings } = withSilencedWarn(() => playAction(character, name));
      assert.equal(warnings.length, 1);
      assert.deepEqual(calls, []);
    }
  });

  it('OBSERVATION (no caller passes symbols): a Symbol action name throws inside the warn template', () => {
    const { character } = fakeCharacter({ SIT: { name: 'SIT' } });
    withSilencedWarn(() => {
      assert.throws(() => playAction(character, Symbol.for('SIT')), TypeError);
    });
  });

  it('own clip stored under a prototype-looking name is still playable', () => {
    const clip = { name: 'own-toString' };
    const { calls, character } = fakeCharacter({ toString: clip });
    const { warnings } = withSilencedWarn(() => playAction(character, 'toString'));
    assert.equal(warnings.length, 0);
    assert.deepEqual(calls, [['clipAction', clip], 'reset', 'play']);
  });

  it('clips with a null prototype treat inherited names as missing', () => {
    const { calls, character } = fakeCharacter(Object.create(null));
    for (const key of PROTO_KEYS) {
      const { warnings } = withSilencedWarn(() => playAction(character, key));
      assert.equal(warnings.length, 1, key);
    }
    assert.deepEqual(calls, []);
  });

  it('every ACTIONS value plays its own clip', () => {
    for (const key of Object.values(ACTIONS)) {
      const clip = { name: key };
      const { calls, character } = fakeCharacter({ [key]: clip });
      playAction(character, key);
      assert.equal(calls[0][1], clip, key);
      assert.equal(calls.at(-1), 'play');
    }
  });
});

// ───────────────────────── IdleOrchestrator ─────────────────────────

describe('IdleOrchestrator edge guards', () => {
  function harness(playImpl) {
    const calls = [];
    const player = {
      play(name, options = {}) {
        calls.push({ type: 'play', name, options });
        return playImpl ? playImpl(name, options) : true;
      },
      stop(options) { calls.push({ type: 'stop', options }); },
      getCurrentSequence() { return calls.filter((c) => c.type === 'play').at(-1)?.name ?? null; }
    };
    return { player, calls, plays: () => calls.filter((c) => c.type === 'play') };
  }

  it('constructor without deps or without player throws a descriptive error', () => {
    assert.throws(() => new IdleOrchestrator(), TypeError);
    assert.throws(() => new IdleOrchestrator({}), /SpriteSequencePlayer/);
    assert.throws(() => new IdleOrchestrator({ player: null }), /SpriteSequencePlayer/);
  });

  it('NaN / negative / zero / string cycle counts fall back to defaults', () => {
    const { player } = harness();
    for (const bad of [NaN, -1, 0, 0.5, '3', null, {}]) {
      const o = new IdleOrchestrator({ player, breathPingpongCycles: bad, blinkPingpongCycles: bad });
      const expected = bad === '3' ? 3 : null;
      assert.equal(o.breathPingpongCycles, expected ?? IDLE_BREATH_PINGPONG_CYCLES, String(bad));
      assert.equal(o.blinkPingpongCycles, expected ?? IDLE_BLINK_PINGPONG_CYCLES, String(bad));
    }
    const frac = new IdleOrchestrator({ player, breathPingpongCycles: 3.9 });
    assert.equal(frac.breathPingpongCycles, 3);
  });

  it('negative crossFadeMs falls back to 0 and setTiming clamps negatives', () => {
    const { player } = harness();
    const o = new IdleOrchestrator({ player, crossFadeMs: -50 });
    assert.equal(o.crossFadeMs, 0);
    o.setTiming({ crossFadeMs: 250 });
    assert.equal(o.crossFadeMs, 250);
    o.setTiming({ crossFadeMs: -1 });
    assert.equal(o.crossFadeMs, 0);
    o.setTiming({ crossFadeMs: NaN });
    assert.equal(o.crossFadeMs, 0);
  });

  it('setTiming() with no argument, and invalid cycle values, keep current timing', () => {
    const { player } = harness();
    const o = new IdleOrchestrator({ player, breathPingpongCycles: 4 });
    o.setTiming();
    o.setTiming({ breathPingpongCycles: Infinity, blinkPingpongCycles: -2 });
    assert.deepEqual(o.getTiming(), { breathPingpongCycles: 4, blinkPingpongCycles: 1, crossFadeMs: 0 });
    o.setTiming({ breathCyclesBeforeBlink: 3 });
    assert.equal(o.breathPingpongCycles, 3);
  });

  it('breath → blink → breath cycle follows onComplete callbacks', () => {
    const h = harness();
    const o = new IdleOrchestrator({ player: h.player });
    o.start();
    assert.equal(h.plays()[0].name, 'idleBreathClosed');
    assert.equal(o.getStatus().phase, 'breath');
    h.plays().at(-1).options.onComplete();
    assert.equal(h.plays().at(-1).name, 'idleBlinkArc');
    assert.equal(o.getStatus().phase, 'blink');
    h.plays().at(-1).options.onComplete();
    assert.equal(h.plays().at(-1).name, 'idleBreathClosed');
    assert.equal(h.plays().length, 3);
    assert.equal(o.isActive(), true);
  });

  it('restart invalidates callbacks from the previous generation', () => {
    const h = harness();
    const o = new IdleOrchestrator({ player: h.player });
    o.start();
    const stale = h.plays()[0].options.onComplete;
    o.start();
    stale();
    assert.equal(h.plays().length, 2);
  });

  it('late callbacks after stop() do not restart playback; repeated stop is safe', () => {
    const h = harness();
    const o = new IdleOrchestrator({ player: h.player });
    o.start();
    const cb = h.plays()[0].options.onComplete;
    o.stop();
    o.stop({ clear: false });
    cb();
    assert.equal(h.plays().length, 1);
    assert.equal(o.isActive(), false);
    assert.equal(o.getStatus().phase, 'idle');
    assert.equal(h.calls.filter((c) => c.type === 'stop').length, 2);
  });

  it('stop() before any start() is safe', () => {
    const h = harness();
    const o = new IdleOrchestrator({ player: h.player });
    assert.doesNotThrow(() => o.stop());
    assert.equal(o.isActive(), false);
  });

  it('missing blink sequence falls back to the breath block without spinning', () => {
    let n = 0;
    const h = harness((name) => {
      n += 1;
      if (n > 10) throw new Error('runaway');
      return name !== 'idleBlinkArc';
    });
    const o = new IdleOrchestrator({ player: h.player });
    withSilencedWarn(() => {
      o.start();
      h.plays()[0].options.onComplete();
    });
    assert.deepEqual(h.plays().map((c) => c.name), ['idleBreathClosed', 'idleBlinkArc', 'idleBreathClosed']);
    assert.equal(o.isActive(), true);
    assert.equal(o.getStatus().phase, 'breath');
  });

  it('failed breath start leaves orchestrator inactive with idle phase', () => {
    const h = harness(() => false);
    const o = new IdleOrchestrator({ player: h.player });
    withSilencedWarn(() => o.start());
    assert.equal(o.isActive(), false);
    assert.equal(o.getStatus().phase, 'idle');
  });

  it('start passes the requested cross-fade through to the player', () => {
    const h = harness();
    const o = new IdleOrchestrator({ player: h.player });
    o.start({ crossFadeMs: 400 });
    assert.equal(h.plays()[0].options.crossFadeMs, 400);
    assert.equal(h.plays()[0].options.maxCycles, IDLE_BREATH_PINGPONG_CYCLES);
  });

  it('OBSERVATION (no caller passes null): explicit null opts throw TypeError', () => {
    const h = harness();
    const o = new IdleOrchestrator({ player: h.player });
    assert.throws(() => o.start(null), TypeError);
    assert.throws(() => o.stop(null), TypeError);
    assert.throws(() => o.setTiming(null), TypeError);
  });
});

// ─────────────────────────── PoseManager ───────────────────────────

describe('PoseManager edge guards', () => {
  function mk() {
    const pm = new PoseManager({ add() {} });
    const roots = {};
    for (const k of Object.values(POSE_KEYS)) {
      roots[k] = { visible: k === POSE_KEYS.IDLE_CLOSED_EYES, userData: {} };
      pm._roots.set(k, roots[k]);
      pm._materials.set(k, []);
    }
    return { pm, roots };
  }

  it('unknown and prototype-like pose keys warn and leave state untouched', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      for (const key of ['NOPE', ...PROTO_KEYS, null, undefined, 42]) {
        const { warnings } = withSilencedWarn(() => pm.setPose(key));
        assert.equal(warnings.length, 1, String(key));
        assert.equal(pm._isTransitioning, false);
        assert.equal(pm.getActivePoseKey(), POSE_KEYS.IDLE_CLOSED_EYES);
      }
      assert.equal(env.rafQueue.size, 0);
    } finally {
      env.restore();
    }
  });

  it('repeating the current pose while idle is a no-op', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      pm.setPose(POSE_KEYS.IDLE_CLOSED_EYES);
      assert.equal(pm._isTransitioning, false);
      assert.equal(env.rafQueue.size, 0);
    } finally {
      env.restore();
    }
  });

  it('repeating the transition target mid-transition does not restart the animation', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      pm.setPose(POSE_KEYS.SLEEPING);
      env.step(100);
      const rafId = pm._rafId;
      const opacity = pm._canvasOpacity;
      pm.setPose(POSE_KEYS.SLEEPING);
      assert.equal(pm._rafId, rafId);
      assert.equal(pm._canvasOpacity, opacity);
      assert.equal(env.rafQueue.size, 1);
    } finally {
      env.restore();
    }
  });

  it('full transition settles on the target with a single visible root and opacity 1', () => {
    const env = installEnv();
    try {
      const { pm, roots } = mk();
      pm.setPose(POSE_KEYS.SLEEPING);
      assert.equal(pm.getVisiblePoseKey(), POSE_KEYS.IDLE_CLOSED_EYES);
      for (let i = 0; i < 40; i++) env.step(20);
      assert.equal(pm._isTransitioning, false);
      assert.equal(pm.getActivePoseKey(), POSE_KEYS.SLEEPING);
      assert.equal(pm.getVisiblePoseKey(), POSE_KEYS.SLEEPING);
      assert.equal(pm._canvasOpacity, 1);
      assert.equal(env.canvasEl.style.opacity, '1');
      assert.deepEqual(Object.values(roots).map((r) => r.visible), [false, true, false, false, false]);
      assert.equal(env.rafQueue.size, 0);
    } finally {
      env.restore();
    }
  });

  it('redirecting mid fade-out / pause / fade-in settles on the latest target', () => {
    for (const [delay, next] of [[100, POSE_KEYS.CELEBRATING], [230, POSE_KEYS.CELEBRATING], [320, POSE_KEYS.T_POSE]]) {
      const env = installEnv();
      try {
        const { pm } = mk();
        pm.setPose(POSE_KEYS.SLEEPING);
        env.step(delay);
        pm.setPose(next);
        for (let i = 0; i < 80; i++) env.step(20);
        assert.equal(pm._isTransitioning, false, 'delay ' + delay);
        assert.equal(pm.getActivePoseKey(), next, 'delay ' + delay);
        assert.equal(pm._canvasOpacity, 1);
        assert.equal(env.rafQueue.size, 0);
      } finally {
        env.restore();
      }
    }
  });

  it('clock rollback mid fade never produces out-of-range or NaN opacity and still completes', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      pm.setPose(POSE_KEYS.SLEEPING);
      env.step(60);
      env.now -= 5000;
      for (let i = 0; i < 400; i++) {
        env.step(20);
        assert.ok(Number.isFinite(pm._canvasOpacity));
        assert.ok(pm._canvasOpacity >= 0 && pm._canvasOpacity <= 1);
      }
      assert.equal(pm._isTransitioning, false);
      assert.equal(pm.getActivePoseKey(), POSE_KEYS.SLEEPING);
    } finally {
      env.restore();
    }
  });

  it('setCanvasOpacity clamps extremes and ignores non-finite values', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      pm.setCanvasOpacity(5);
      assert.equal(pm._canvasOpacity, 1);
      pm.setCanvasOpacity(-3);
      assert.equal(pm._canvasOpacity, 0);
      pm.setCanvasOpacity(0.4);
      for (const bad of [NaN, Infinity, -Infinity, undefined]) {
        pm.setCanvasOpacity(bad);
        assert.equal(pm._canvasOpacity, 0.4, String(bad));
      }
    } finally {
      env.restore();
    }
  });

  it('forced hidden canvas stays hidden through a pose transition', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      pm.setCanvasHidden(true);
      assert.equal(pm.isCanvasHidden(), true);
      pm.setPose(POSE_KEYS.SLEEPING);
      for (let i = 0; i < 40; i++) env.step(20);
      assert.equal(pm.getActivePoseKey(), POSE_KEYS.SLEEPING);
      assert.equal(env.canvasEl.style.opacity, '0');
      pm.setCanvasHidden(false);
      assert.equal(pm.isCanvasHidden(), false);
    } finally {
      env.restore();
    }
  });

  it('works without document (Node) and reports null roots before preload', () => {
    const env = installEnv({ canvas: false });
    const doc = globalThis.document;
    globalThis.document = undefined;
    try {
      const pm = new PoseManager({ add() {} });
      assert.equal(pm.getActiveRoot(), null);
      assert.equal(pm.getVisibleRoot(), null);
      assert.doesNotThrow(() => pm.setCanvasOpacity(0.5));
      assert.doesNotThrow(() => PoseManager.setLoadingMaskVisible(true));
      const { warnings } = withSilencedWarn(() => pm.setPose(POSE_KEYS.SLEEPING));
      assert.equal(warnings.length, 1);
    } finally {
      globalThis.document = doc;
      env.restore();
    }
  });

  it('throwing onPoseChange propagates only after the transition state is settled', () => {
    const env = installEnv();
    try {
      const { pm } = mk();
      let calls = 0;
      pm.setOnPoseChange(() => { calls += 1; throw new Error('cb'); });
      pm.setPose(POSE_KEYS.SLEEPING);
      let thrown = null;
      for (let i = 0; i < 40 && !thrown; i++) {
        try { env.step(20); } catch (e) { thrown = e; }
      }
      assert.equal(thrown?.message, 'cb');
      assert.equal(calls, 1);
      assert.equal(pm._isTransitioning, false);
      assert.equal(pm.getActivePoseKey(), POSE_KEYS.SLEEPING);
    } finally {
      env.restore();
    }
  });
});

// ─────────────────────── SpriteSequencePlayer ───────────────────────

describe('SpriteSequencePlayer edge guards', () => {
  const manifest = {
    three: { animation: 'idle-breathing', frameCount: 3, fps: 10, loop: false },
    loop3: { animation: 'idle-breathing', frameCount: 3, fps: 10, loop: true },
    empty: { animation: '', frameCount: 0 },
    zero: { animation: 'idle-breathing', frameCount: 0 },
    negFps: { animation: 'idle-breathing', frameCount: 3, fps: -4, loop: true }
  };
  const mk = (env) => new SpriteSequencePlayer({ container: env.makeEl(), manifest });

  it('constructor without container throws', () => {
    const env = installEnv();
    try {
      assert.throws(() => new SpriteSequencePlayer({}), /container/);
      assert.throws(() => new SpriteSequencePlayer(), /container/);
    } finally {
      env.restore();
    }
  });

  it('unknown, prototype-like and empty sequences return false and do not start playback', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      withSilencedWarn(() => {
        for (const name of ['nope', ...PROTO_KEYS, '', undefined]) assert.equal(p.play(name), false, String(name));
        assert.equal(p.play('empty'), false);
        assert.equal(p.play('zero'), false);
      });
      assert.equal(p.isPlaying(), false);
      assert.equal(env.rafQueue.size, 0);
    } finally {
      env.restore();
    }
  });

  it('a failed play does not interrupt the sequence already playing', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('loop3');
      withSilencedWarn(() => assert.equal(p.play('nope'), false));
      assert.equal(p.isPlaying(), true);
      assert.equal(p.getCurrentSequence(), 'loop3');
    } finally {
      env.restore();
    }
  });

  it('manifest fps that is non-positive falls back to a positive finite fps', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('negFps');
      assert.ok(Number.isFinite(p._fps) && p._fps > 0);
      assert.ok(p._frameDurationMs(0) > 0);
    } finally {
      env.restore();
    }
  });

  it('one-shot advances frame by frame, finishes once and fires onComplete once', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      const done = [];
      p.play('three', { onComplete: (n) => done.push(n) });
      const seen = [frameNo(p.imgEl.src)];
      for (let i = 0; i < 8; i++) { env.step(100); seen.push(frameNo(p.imgEl.src)); }
      assert.deepEqual(seen.slice(0, 3), [1, 2, 3]);
      assert.deepEqual(done, ['three']);
      assert.equal(p.isPlaying(), false);
      assert.equal(env.rafQueue.size, 0);
    } finally {
      env.restore();
    }
  });

  it('non-function onComplete is ignored', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('three', { onComplete: 'nope' });
      assert.equal(p._onComplete, null);
      for (let i = 0; i < 8; i++) env.step(100);
      assert.equal(p.isPlaying(), false);
    } finally {
      env.restore();
    }
  });

  it('throwing onComplete propagates but leaves the player stopped', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('three', { onComplete: () => { throw new Error('cb'); } });
      let thrown = null;
      for (let i = 0; i < 8 && !thrown; i++) {
        try { env.step(100); } catch (e) { thrown = e; }
      }
      assert.equal(thrown?.message, 'cb');
      assert.equal(p.isPlaying(), false);
      assert.equal(p._onComplete, null);
    } finally {
      env.restore();
    }
  });

  it('onComplete may start another sequence', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('three', { onComplete: () => p.play('loop3') });
      for (let i = 0; i < 8; i++) env.step(100);
      assert.equal(p.getCurrentSequence(), 'loop3');
      assert.equal(p.isPlaying(), true);
    } finally {
      env.restore();
    }
  });

  it('clock rollback pauses frames without corrupting index, then resumes', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('loop3');
      env.step(100);
      const before = p._frameIndex;
      env.now -= 500;
      for (let i = 0; i < 3; i++) env.step(100);
      assert.equal(p._frameIndex, before);
      for (let i = 0; i < 6; i++) env.step(100);
      assert.notEqual(p._frameIndex, before);
      assert.ok(p._frameIndex >= 0 && p._frameIndex < 3);
    } finally {
      env.restore();
    }
  });

  it('a large timestamp gap catches up quickly and keeps a valid frame index', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('loop3');
      const t0 = Date.now();
      env.step(600000);
      assert.ok(Date.now() - t0 < 2000);
      assert.ok(p._frameIndex >= 0 && p._frameIndex < 3);
      assert.equal(p.isPlaying(), true);
    } finally {
      env.restore();
    }
  });

  it('stop() is idempotent, cancels rAF and suppresses onComplete', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      let done = 0;
      p.play('three', { onComplete: () => { done += 1; } });
      p.stop();
      p.stop({ clear: true });
      for (let i = 0; i < 5; i++) env.step(100);
      assert.equal(done, 0);
      assert.equal(p.isPlaying(), false);
      assert.equal(env.rafQueue.size, 0);
      assert.equal(p.overlayEl.style.opacity, '0');
    } finally {
      env.restore();
    }
  });

  it('dispose() is idempotent, removes overlay and disconnects ResizeObserver', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      p.play('loop3');
      p.dispose();
      p.dispose();
      assert.equal(p.isPlaying(), false);
      assert.equal(env.rafQueue.size, 0);
      assert.equal(p.overlayEl.removed, true);
      assert.equal(env.disconnected, 1);
      assert.equal(p._resizeObserver, null);
    } finally {
      env.restore();
    }
  });

  it('preload skips unknown and prototype-like names and resolves to the player', async () => {
    const env = installEnv();
    try {
      const p = mk(env);
      let result;
      await withSilencedWarn(() => p.preload(['nope', ...PROTO_KEYS])).value.then((r) => { result = r; });
      assert.equal(result, p);
    } finally {
      env.restore();
    }
  });

  it('advanceSpriteFrame keeps single-frame and out-of-range inputs bounded', () => {
    assert.deepEqual(
      advanceSpriteFrame({ frameIndex: 0, direction: 1, frameCount: 1, loopMode: SPRITE_LOOP_MODES.NONE }),
      { frameIndex: 0, direction: 1, complete: true, cycleComplete: false }
    );
    assert.equal(advanceSpriteFrame({ frameIndex: 0, direction: 1, frameCount: 0, loopMode: SPRITE_LOOP_MODES.PINGPONG }).frameIndex, 0);
    const pp = advanceSpriteFrame({ frameIndex: 2, direction: 1, frameCount: 3, loopMode: SPRITE_LOOP_MODES.PINGPONG });
    assert.deepEqual([pp.frameIndex, pp.direction], [1, -1]);
  });

  it('OBSERVATION (no caller passes null): play(null opts) / stop(null) throw TypeError', () => {
    const env = installEnv();
    try {
      const p = mk(env);
      assert.throws(() => p.play('three', null), TypeError);
      assert.throws(() => p.stop(null), TypeError);
    } finally {
      env.restore();
    }
  });
});

// ─────────────────────── companionGestureCatalog ───────────────────────

describe('companionGestureCatalog edge guards', () => {
  const all = [...COMPANION_GESTURE_CHAINS, ...COMPANION_GESTURE_ONESHOTS];

  it('catalog arrays and every entry (and chain sequences) are deeply frozen', () => {
    assert.ok(Object.isFrozen(COMPANION_GESTURE_CHAINS));
    assert.ok(Object.isFrozen(COMPANION_GESTURE_ONESHOTS));
    for (const entry of all) {
      assert.ok(Object.isFrozen(entry), entry.id);
      if (entry.sequences) assert.ok(Object.isFrozen(entry.sequences), entry.id);
    }
    assert.throws(() => { COMPANION_GESTURE_ONESHOTS.push({}); }, TypeError);
    assert.throws(() => { COMPANION_GESTURE_ONESHOTS[0].id = 'x'; }, TypeError);
  });

  it('ids are unique non-empty strings and every referenced sequence exists in the manifest', () => {
    const ids = all.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^[a-z][a-zA-Z0-9]*$/);
    for (const e of COMPANION_GESTURE_ONESHOTS) {
      assert.ok(Object.hasOwn(SPRITE_SEQUENCES, e.sequence), e.sequence);
      assert.equal(typeof e.label, 'string');
      assert.equal(typeof e.suggestedUses, 'string');
    }
    for (const c of COMPANION_GESTURE_CHAINS) {
      assert.ok(c.sequences.length >= 2);
      for (const s of c.sequences) assert.ok(Object.hasOwn(SPRITE_SEQUENCES, s), s);
    }
  });

  it('lookups by unknown or prototype-like ids return undefined via find/filter', () => {
    for (const id of ['nope', ...PROTO_KEYS, '', null, undefined]) {
      assert.equal(COMPANION_GESTURE_ONESHOTS.find((g) => g.id === id), undefined, String(id));
      assert.equal(COMPANION_GESTURE_CHAINS.find((g) => g.id === id), undefined, String(id));
    }
    assert.equal(COMPANION_GESTURE_CHAINS.find((g) => g.id === 'gazeLookAround')?.sequences.length, 4);
  });
});

// ─────────────────────────── spriteManifest ───────────────────────────

describe('spriteManifest edge guards', () => {
  it('prototype-like keys are not own entries; own keys resolve to defs with animation', () => {
    for (const key of PROTO_KEYS) assert.equal(Object.hasOwn(SPRITE_SEQUENCES, key), false, key);
    for (const key of Object.keys(SPRITE_SEQUENCES)) {
      assert.equal(typeof SPRITE_SEQUENCES[key].animation, 'string', key);
    }
  });

  it('animation directory names cannot escape the sprites root', () => {
    for (const [k, d] of Object.entries(SPRITE_SEQUENCES)) {
      assert.ok(!d.animation.includes('..') && !d.animation.includes('/') && !d.animation.includes('\\'), k);
    }
  });

  it('Idle orchestrator sequences referenced by default names exist', () => {
    assert.ok(Object.hasOwn(SPRITE_SEQUENCES, 'idleBreathClosed'));
    assert.ok(Object.hasOwn(SPRITE_SEQUENCES, 'idleBlinkArc'));
  });
});
