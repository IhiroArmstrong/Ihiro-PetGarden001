/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SpriteSequencePlayer,
  advanceSpriteFrame,
  resolveCapCutCrossFadeGate,
  shouldHideOverlayOnFinish,
  SPRITE_LOOP_MODES
} from './SpriteSequencePlayer.js';
import { buildFramePaths } from './CharacterConfig.js';
import {
  SPRITE_SEQUENCES,
  WAVE_HELLO_FORWARD_INDICES,
  WAVE_HELLO_PINGPONG_ONCE_INDICES,
  EAR_WIGGLE_FORWARD_INDICES,
  EAR_WIGGLE_PINGPONG_ONCE_INDICES
} from './spriteManifest.js';

function collectFrames({ frameCount, loopMode, steps }) {
  const seen = [0];
  let state = { frameIndex: 0, direction: 1 };
  for (let i = 0; i < steps; i += 1) {
    state = advanceSpriteFrame({
      ...state,
      frameCount,
      loopMode
    });
    seen.push(state.frameIndex);
  }
  return seen;
}

test('oneshot finish keeps overlay when onComplete will CapCut to idle', () => {
  assert.equal(
    shouldHideOverlayOnFinish({ holdLastFrame: false, hasOnComplete: true }),
    false
  );
  assert.equal(
    shouldHideOverlayOnFinish({ holdLastFrame: false, hasOnComplete: false }),
    true
  );
  assert.equal(
    shouldHideOverlayOnFinish({ holdLastFrame: true, hasOnComplete: false }),
    false
  );
});

test('resolveCapCutCrossFadeGate reveals hidden overlay before dissolve (parrot→Idle)', () => {
  assert.deepEqual(
    resolveCapCutCrossFadeGate({
      crossFadeMs: 1000,
      hasPreviousSrc: true,
      overlayHidden: true
    }),
    { shouldRevealOverlay: true, shouldCrossFade: true }
  );
  assert.deepEqual(
    resolveCapCutCrossFadeGate({
      crossFadeMs: 1000,
      hasPreviousSrc: true,
      overlayHidden: false
    }),
    { shouldRevealOverlay: false, shouldCrossFade: true }
  );
  assert.deepEqual(
    resolveCapCutCrossFadeGate({
      crossFadeMs: 0,
      hasPreviousSrc: true,
      overlayHidden: false
    }),
    { shouldRevealOverlay: false, shouldCrossFade: false }
  );
  assert.deepEqual(
    resolveCapCutCrossFadeGate({
      crossFadeMs: 1000,
      hasPreviousSrc: false,
      overlayHidden: false
    }),
    { shouldRevealOverlay: false, shouldCrossFade: false }
  );
});

test('waveHelloWelcome bakes forward+reverse once without player pingpong', () => {
  assert.equal(SPRITE_SEQUENCES.waveHello.loopMode, 'none');
  assert.deepEqual(
    SPRITE_SEQUENCES.waveHello.frameIndices,
    [...WAVE_HELLO_FORWARD_INDICES]
  );
  assert.equal(SPRITE_SEQUENCES.waveHelloWelcome.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.waveHelloWelcome.loop, false);
  assert.deepEqual(
    SPRITE_SEQUENCES.waveHelloWelcome.frameIndices,
    [...WAVE_HELLO_PINGPONG_ONCE_INDICES]
  );
  // 正放末帧 19 → 倒放从 18 起，整段以 1 收束；长度 = 2*forward - 1
  assert.equal(
    WAVE_HELLO_PINGPONG_ONCE_INDICES.length,
    WAVE_HELLO_FORWARD_INDICES.length * 2 - 1
  );
  assert.equal(WAVE_HELLO_PINGPONG_ONCE_INDICES.at(-1), 1);
  assert.equal(
    WAVE_HELLO_PINGPONG_ONCE_INDICES[WAVE_HELLO_FORWARD_INDICES.length - 1],
    19
  );
});

test('earWiggleHeadTouch bakes forward+reverse once without player pingpong', () => {
  assert.equal(SPRITE_SEQUENCES.earWiggleHeadTouch.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.earWiggleHeadTouch.loop, false);
  assert.deepEqual(
    SPRITE_SEQUENCES.earWiggleHeadTouch.frameIndices,
    [...EAR_WIGGLE_PINGPONG_ONCE_INDICES]
  );
  assert.equal(
    EAR_WIGGLE_PINGPONG_ONCE_INDICES.length,
    EAR_WIGGLE_FORWARD_INDICES.length * 2 - 1
  );
  assert.equal(EAR_WIGGLE_PINGPONG_ONCE_INDICES.at(-1), 1);
  assert.equal(EAR_WIGGLE_PINGPONG_ONCE_INDICES[53], 54);
});

test('pingpong skips the duplicated last frame and restarts from frame 001', () => {
  const seen = collectFrames({
    frameCount: 4,
    loopMode: SPRITE_LOOP_MODES.PINGPONG,
    steps: 8
  });

  assert.deepEqual(seen, [0, 1, 2, 3, 2, 1, 0, 0, 1]);
});

test('forward loop wraps directly to the first frame', () => {
  const seen = collectFrames({
    frameCount: 3,
    loopMode: SPRITE_LOOP_MODES.FORWARD,
    steps: 4
  });

  assert.deepEqual(seen, [0, 1, 2, 0, 1]);
});

test('non-looping sequence completes on its last frame', () => {
  let state = { frameIndex: 0, direction: 1 };
  state = advanceSpriteFrame({
    ...state,
    frameCount: 2,
    loopMode: SPRITE_LOOP_MODES.NONE
  });
  assert.deepEqual(state, {
    frameIndex: 1,
    direction: 1,
    complete: false,
    cycleComplete: false
  });

  state = advanceSpriteFrame({
    ...state,
    frameCount: 2,
    loopMode: SPRITE_LOOP_MODES.NONE
  });
  assert.equal(state.complete, true);
  assert.equal(state.cycleComplete, true);
  assert.equal(state.frameIndex, 1);
});

test('pingpong reports cycleComplete after a full round-trip', () => {
  let state = { frameIndex: 0, direction: 1 };
  const frameCount = 3;
  let cycles = 0;
  for (let i = 0; i < 20; i += 1) {
    state = advanceSpriteFrame({
      ...state,
      frameCount,
      loopMode: SPRITE_LOOP_MODES.PINGPONG
    });
    if (state.cycleComplete) cycles += 1;
  }
  assert.equal(cycles >= 1, true);
});

test('halo breathing scheme A is intro then pingpong loop', () => {
  assert.deepEqual(
    {
      startFrame: SPRITE_SEQUENCES.haloBreathingIntro.startFrame,
      frameCount: SPRITE_SEQUENCES.haloBreathingIntro.frameCount,
      loopMode: SPRITE_SEQUENCES.haloBreathingIntro.loopMode
    },
    { startFrame: 1, frameCount: 6, loopMode: SPRITE_LOOP_MODES.NONE }
  );
  assert.deepEqual(
    {
      startFrame: SPRITE_SEQUENCES.haloBreathingLoop.startFrame,
      frameCount: SPRITE_SEQUENCES.haloBreathingLoop.frameCount,
      loopMode: SPRITE_SEQUENCES.haloBreathingLoop.loopMode
    },
    { startFrame: 7, frameCount: 24, loopMode: SPRITE_LOOP_MODES.PINGPONG }
  );
  assert.equal(
    SPRITE_SEQUENCES.haloBreathingPingpong.loopMode,
    SPRITE_LOOP_MODES.PINGPONG
  );
  assert.equal(SPRITE_SEQUENCES.haloBreathingPingpong.preload, false);
});

test('blink smile is registered as a pingpong smiling baseline', () => {
  assert.equal(
    SPRITE_SEQUENCES.blinkSmile.loopMode,
    SPRITE_LOOP_MODES.PINGPONG
  );
  assert.equal(SPRITE_SEQUENCES.blinkSmile.frameCount, 12);
  assert.equal(SPRITE_SEQUENCES.blinkSmile.loop, true);
});


test('stretchReminder uses stretch-reminder; wakeUp debug key removed', () => {
  assert.equal(SPRITE_SEQUENCES.stretchReminder.animation, 'stretch-reminder');
  assert.equal(SPRITE_SEQUENCES.stretchReminder.frameCount, 17);
  assert.equal(SPRITE_SEQUENCES.wakeUp, undefined);
  assert.equal(SPRITE_SEQUENCES.dormantWake.animation, 'cloak-sleep');
});

test('dormantWake plays cloak-sleep in reverse (34 → 001)', () => {
  const definition = SPRITE_SEQUENCES.dormantWake;
  const paths = buildFramePaths(definition.animation, definition.frameCount, {
    frameIndices: definition.frameIndices
  });

  assert.equal(paths.length, 34);
  assert.match(paths[0], /frame_034\.png$/);
  assert.match(paths[33], /frame_001\.png$/);
});

test('wave hello repeats peak sway once and has no peak frame hold', () => {
  const definition = SPRITE_SEQUENCES.waveHello;

  assert.equal(definition.frameCount, 19);
  assert.equal(definition.fps, 8);
  assert.ok(!definition.frameHolds);
  assert.deepEqual(definition.frameIndices?.slice(7, 17), [
    8, 9, 10, 11, 12, 8, 9, 10, 11, 12
  ]);
  assert.equal(definition.frameIndices?.length, 7 + 5 + 5 + 7);
});

test('dormant wake is cloak-sleep reverse one-shot that holds final pose', () => {
  const definition = SPRITE_SEQUENCES.dormantWake;

  assert.equal(definition.animation, 'cloak-sleep');
  assert.equal(definition.frameCount, 34);
  assert.equal(definition.fps, 6);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.holdLastFrame, true);
  assert.equal(definition.frameIndices[0], 34);
  assert.equal(definition.frameIndices[33], 1);
  assert.ok(definition.frameHolds[34] > 0);
});

test('milestone glow is an on-demand one-shot that holds its final pose', () => {
  const definition = SPRITE_SEQUENCES.milestoneGlow;

  assert.equal(definition.animation, 'milestone-glow');
  assert.equal(definition.frameCount, 27);
  assert.equal(definition.preload, false);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.holdLastFrame, true);
  assert.equal(definition.fps, 4);
});

test('milestoneGlowStar is meditation-star-reward ritual variant', () => {
  const definition = SPRITE_SEQUENCES.milestoneGlowStar;

  assert.equal(definition.animation, 'meditation-star-reward');
  assert.equal(definition.frameCount, 63);
  assert.equal(definition.preload, false);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.holdLastFrame, true);
  assert.equal(definition.fps, 6);
  assert.equal(definition.playbackZoom?.from, 1);
  assert.equal(definition.playbackZoom?.to, 16 / 11);
});

test('nod greeting is a slowed one-shot with last-frame hold (~2 extra beats)', () => {
  const definition = SPRITE_SEQUENCES.nodGreeting;

  assert.equal(definition.frameCount, 23);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.loop, false);
  assert.equal(definition.fps, 6);
  assert.equal(definition.holdLastFrame, false);
  assert.equal(definition.frameHolds[23], Math.round((1000 / 6) * 2));
});

test('tilt think is a one-shot 20-frame sequence', () => {
  const definition = SPRITE_SEQUENCES.tiltThink;

  assert.equal(definition.frameCount, 20);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.loop, false);
  assert.equal(definition.holdLastFrame, false);
});

test('nod bow is a restrained one-shot 13-frame sequence', () => {
  const definition = SPRITE_SEQUENCES.nodBow;

  assert.equal(definition.frameCount, 13);
  assert.equal(definition.fps, 3.5);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.loop, false);
  assert.equal(definition.holdLastFrame, false);
});

test('nod bow micro reuses nod-bow frames 2–4 (smaller than full bow)', () => {
  const definition = SPRITE_SEQUENCES.nodBowMicro;

  assert.equal(definition.animation, 'nod-bow');
  assert.equal(definition.frameCount, 13);
  assert.deepEqual(definition.frameIndices, [2, 3, 4]);
  assert.equal(definition.fps, 8);
  assert.ok(
    Math.max(...definition.frameIndices) < SPRITE_SEQUENCES.nodBow.frameCount
  );
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.holdLastFrame, false);
});

test('stretch reminder is a one-shot 17-frame sequence', () => {
  const definition = SPRITE_SEQUENCES.stretchReminder;

  assert.equal(definition.animation, 'stretch-reminder');
  assert.equal(definition.frameCount, 17);
  assert.equal(definition.fps, 4);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.NONE);
  assert.equal(definition.loop, false);
  assert.equal(definition.holdLastFrame, false);
});

test('sessionComplete sits in the light one-shot duration band', () => {
  const definition = SPRITE_SEQUENCES.sessionComplete;
  assert.equal(definition.frameCount, 28);
  assert.equal(definition.fps, 8);
});

test('celebrateDanceV2 is registered as celebrating alternate', () => {
  const definition = SPRITE_SEQUENCES.celebrateDanceV2;
  assert.equal(definition.animation, 'celebrate-dance-v2');
  assert.equal(definition.frameCount, 60);
  assert.equal(definition.loop, false);
  assert.equal(definition.loopMode, 'none');
});

test('palmsTogether / breathHaloHq / lotus backlog sequences are registered', () => {
  assert.equal(SPRITE_SEQUENCES.palmsTogether.animation, 'palms-together');
  assert.equal(SPRITE_SEQUENCES.palmsTogether.frameCount, 14);
  // 正放合掌 → 倒放回闭目坐禅第 1 帧，末帧可接 idle-breathing
  assert.equal(SPRITE_SEQUENCES.palmsTogether.frameIndices?.length, 27);
  assert.equal(SPRITE_SEQUENCES.palmsTogether.frameIndices?.[0], 1);
  assert.equal(SPRITE_SEQUENCES.palmsTogether.frameIndices?.at(-1), 1);
  assert.equal(SPRITE_SEQUENCES.palmsTogether.fps, 4);
  assert.equal(SPRITE_SEQUENCES.palmsTogether.holdLastFrame, true);
  assert.equal(SPRITE_SEQUENCES.palmsTogether.displayFit?.width, 960);
  assert.equal(SPRITE_SEQUENCES.palmsTogether.displayFit?.height, 960);
  assert.equal(SPRITE_SEQUENCES.breathHaloHq.animation, 'breath-halo-hq');
  assert.equal(SPRITE_SEQUENCES.breathHaloHq.frameCount, 16);
  assert.equal(SPRITE_SEQUENCES.breathHaloHq.preload, false);
  assert.equal(SPRITE_SEQUENCES.breathHaloHq.loop, true);
  assert.equal(SPRITE_SEQUENCES.breathHaloHq.loopMode, 'pingpong');
  assert.equal(SPRITE_SEQUENCES.breathHaloHq.frameHolds?.[16], 750);
  assert.equal(SPRITE_SEQUENCES.intentionNod.animation, 'nod-bow');
  assert.equal(SPRITE_SEQUENCES.intentionNod.frameCount, 13);
  assert.equal(SPRITE_SEQUENCES.intentionNod.loopMode, 'pingpong');
  assert.equal(SPRITE_SEQUENCES.lotusFrontRising.animation, 'lotus-front-rising');
  assert.equal(SPRITE_SEQUENCES.lotusFrontRising.frameCount, 7);
  assert.equal(SPRITE_SEQUENCES.lotusFrontRising.preload, false);
  assert.equal(SPRITE_SEQUENCES.lotusChestHalo.animation, 'lotus-chest-halo');
  assert.equal(SPRITE_SEQUENCES.lotusChestHalo.frameCount, 10);
  assert.equal(SPRITE_SEQUENCES.lotusChestHalo.preload, false);
});

test('2026-08-02 pingpong trial sequences are registered', () => {
  assert.equal(SPRITE_SEQUENCES.waveHelloPingpong.animation, 'wave-hello-pingpong');
  assert.equal(SPRITE_SEQUENCES.waveHelloPingpong.frameCount, 38);
  assert.equal(SPRITE_SEQUENCES.waveHelloPingpong.loop, false);
  assert.equal(SPRITE_SEQUENCES.waveHelloPingpong.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.waveHelloPingpong.displayFit?.width, 960);
  assert.equal(SPRITE_SEQUENCES.waveHelloPingpong.displayFit?.scaleMul, 1.5);
  assert.equal(SPRITE_SEQUENCES.magicBookReading.animation, 'magic-book-reading');
  assert.equal(SPRITE_SEQUENCES.magicBookReading.frameCount, 46);
  assert.equal(SPRITE_SEQUENCES.magicBookReading.fps, 4);
  assert.equal(SPRITE_SEQUENCES.goldenHaloPalms.animation, 'golden-halo-palms');
  assert.equal(SPRITE_SEQUENCES.goldenHaloPalms.frameCount, 94);
  assert.equal(SPRITE_SEQUENCES.goldenHaloPalms.fps, 4);
});

test('gaze lookaround and yawn-stretch idle variants are registered', () => {
  assert.equal(SPRITE_SEQUENCES.gazeP1CenterBlinkLeft.frameCount, 15);
  assert.equal(SPRITE_SEQUENCES.gazeP2LeftToUp.frameCount, 13);
  assert.equal(SPRITE_SEQUENCES.gazeP3TowardRight.frameCount, 13);
  assert.equal(SPRITE_SEQUENCES.gazeP4RightToDown.frameCount, 25);
  assert.equal(SPRITE_SEQUENCES.yawnStretch.animation, 'yawn-stretch');
  assert.equal(SPRITE_SEQUENCES.yawnStretch.frameCount, 16);
  assert.equal(SPRITE_SEQUENCES.yawnStretch.loopMode, 'none');
});

test('cloakSleep is registered for DORMANT entry', () => {
  assert.equal(SPRITE_SEQUENCES.cloakSleep.animation, 'cloak-sleep');
  assert.equal(SPRITE_SEQUENCES.cloakSleep.frameCount, 34);
  assert.equal(SPRITE_SEQUENCES.cloakSleep.fps, 6);
  assert.equal(SPRITE_SEQUENCES.cloakSleep.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.cloakSleep.holdLastFrame, true);
});

test('sleeping uses cloak-sleep tail 034→030 double-hold pingpong', () => {
  const definition = SPRITE_SEQUENCES.sleeping;
  assert.equal(definition.animation, 'cloak-sleep');
  assert.equal(definition.frameCount, 34);
  assert.equal(definition.fps, 2);
  assert.equal(definition.loopMode, SPRITE_LOOP_MODES.PINGPONG);
  assert.deepEqual(definition.frameIndices, [34, 34, 33, 33, 32, 32, 31, 31, 30, 30]);
  const paths = buildFramePaths(definition.animation, definition.frameCount, {
    frameIndices: definition.frameIndices
  });
  assert.match(paths[0], /cloak-sleep\/frame_034\.png$/);
  assert.match(paths.at(-1), /cloak-sleep\/frame_030\.png$/);
});

test('product sleep/wake stay on cloak-sleep keys; starlight sequences registered', () => {
  assert.equal(SPRITE_SEQUENCES.cloakSleep.animation, 'cloak-sleep');
  assert.equal(SPRITE_SEQUENCES.dormantWake.animation, 'cloak-sleep');
  assert.equal(SPRITE_SEQUENCES.sleeping.animation, 'cloak-sleep');
  assert.equal(SPRITE_SEQUENCES.starlightCloakSleep.animation, 'starlight-cloak-sleep');
  assert.equal(SPRITE_SEQUENCES.starlightCloakSleep.frameCount, 67);
  assert.equal(SPRITE_SEQUENCES.starlightSleeping.animation, 'starlight-cloak-sleep');
  assert.equal(SPRITE_SEQUENCES.starlightSleeping.fps, 2);
  assert.equal(SPRITE_SEQUENCES.starlightSleeping.loopMode, SPRITE_LOOP_MODES.PINGPONG);
  assert.deepEqual(
    SPRITE_SEQUENCES.starlightSleeping.frameIndices,
    [67, 67, 66, 66, 65, 65, 64, 64, 63, 63]
  );
  assert.equal(SPRITE_SEQUENCES.starlightSleeping.sleepBreath, undefined);
  assert.equal(SPRITE_SEQUENCES.sleeping.sleepBreath, undefined);
  assert.equal(SPRITE_SEQUENCES.starlightDormantWake.animation, 'starlight-cloak-wake');
  assert.equal(SPRITE_SEQUENCES.starlightDormantWake.frameCount, 67);
});

test('teaDrinking, bookReading, parrotEarVisit, earWiggleHeadTouch, riseStretchCasual, blinkBreathe are registered', () => {
  assert.equal(SPRITE_SEQUENCES.teaDrinking.animation, 'tea-drinking');
  assert.equal(SPRITE_SEQUENCES.teaDrinking.frameCount, 24);
  assert.equal(SPRITE_SEQUENCES.teaDrinking.fps, 8);
  assert.equal(SPRITE_SEQUENCES.teaDrinking.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.bookReading.animation, 'book-reading');
  assert.equal(SPRITE_SEQUENCES.bookReading.frameCount, 24);
  assert.equal(SPRITE_SEQUENCES.bookReading.fps, 8);
  assert.equal(SPRITE_SEQUENCES.bookReading.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.parrotEarVisit.animation, 'parrot-ear-visit-feather');
  assert.equal(SPRITE_SEQUENCES.parrotEarVisit.frameCount, 93);
  assert.equal(SPRITE_SEQUENCES.parrotEarVisit.fps, 8);
  assert.equal(SPRITE_SEQUENCES.parrotEarVisit.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.parrotEarVisit.preload, false);
  assert.equal(SPRITE_SEQUENCES.conjureFlowersBlowAway.animation, 'conjure-flowers-blow-away');
  assert.equal(SPRITE_SEQUENCES.conjureFlowersBlowAway.frameCount, 65);
  assert.equal(SPRITE_SEQUENCES.conjureFlowersBlowAway.fps, 10);
  assert.equal(SPRITE_SEQUENCES.conjureFlowersBlowAway.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.conjureFlowersBlowAway.preload, false);
  assert.equal(SPRITE_SEQUENCES.earWiggleHeadTouch.animation, 'ear-wiggle-head-touch');
  assert.equal(SPRITE_SEQUENCES.earWiggleHeadTouch.frameCount, 54);
  assert.equal(SPRITE_SEQUENCES.earWiggleHeadTouch.fps, 10);
  assert.equal(SPRITE_SEQUENCES.earWiggleHeadTouch.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.riseStretchCasual.animation, 'rise-stretch-casual');
  assert.equal(SPRITE_SEQUENCES.riseStretchCasual.frameCount, 39);
  assert.equal(SPRITE_SEQUENCES.riseStretchCasual.fps, 8);
  assert.equal(SPRITE_SEQUENCES.riseStretchCasual.loop, false);
  assert.equal(SPRITE_SEQUENCES.riseStretchCasual.loopMode, 'none');
  assert.equal(SPRITE_SEQUENCES.riseStretchCasual.frameHolds?.[39], 250);
  assert.equal(SPRITE_SEQUENCES.blinkBreathe.animation, 'blink-breathe');
  assert.equal(SPRITE_SEQUENCES.blinkBreathe.frameCount, 13);
  assert.equal(SPRITE_SEQUENCES.blinkBreathe.fps, 8);
  assert.equal(SPRITE_SEQUENCES.blinkBreathe.loop, true);
  assert.equal(SPRITE_SEQUENCES.blinkBreathe.loopMode, 'pingpong');
  assert.equal(SPRITE_SEQUENCES.blinkBreathe.frameHolds?.[13], 250);
});

test('SpriteSequencePlayer sanitizes non-positive/non-finite fps, negative frameHolds, and Infinity crossFadeMs', () => {
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  const prevRO = globalThis.ResizeObserver;

  const makeEl = () => ({
    id: '',
    className: '',
    alt: '',
    decoding: '',
    draggable: false,
    style: {},
    clientWidth: 400,
    clientHeight: 400,
    offsetWidth: 400,
    _attrs: {},
    set src(v) { this._attrs.src = v; },
    get src() { return this._attrs.src || ''; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    appendChild() {},
    remove() {}
  });
  let disconnected = 0;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() { disconnected += 1; }
  };
  globalThis.document = { createElement: () => makeEl() };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  try {
    const manifest = {
      testSeq: { animation: 'idle-breathing', frameCount: 3, fps: 10, loop: true }
    };
    const player = new SpriteSequencePlayer({ container: makeEl(), manifest });

    // Non-positive / non-finite fps must fall back to finite positive fps
    for (const badFps of [0, -12, Infinity, -Infinity, NaN]) {
      player.play('testSeq', { fps: badFps, frameHolds: { 1: -5000 } });
      assert.ok(Number.isFinite(player._fps) && player._fps > 0, `fps=${badFps}`);
      const dur = player._frameDurationMs(0);
      assert.ok(Number.isFinite(dur) && dur > 0, `dur for fps=${badFps}`);
    }

    // Infinity crossFadeMs must not trigger cross-fade
    assert.deepEqual(
      resolveCapCutCrossFadeGate({
        crossFadeMs: Infinity,
        hasPreviousSrc: true,
        overlayHidden: false
      }),
      { shouldRevealOverlay: false, shouldCrossFade: false }
    );

    // dispose() must disconnect ResizeObserver
    player.dispose();
    assert.equal(disconnected, 1);
  } finally {
    globalThis.document = prevDocument;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
    globalThis.ResizeObserver = prevRO;
  }
});

test('SpriteSequencePlayer stale decode() does not launch ghost crossFade after stop and replay of same sequence', async () => {
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  const prevRO = globalThis.ResizeObserver;

  let resolveFirstDecode;
  let decodeCall = 0;
  const makeEl = () => ({
    id: '',
    className: '',
    alt: '',
    decoding: '',
    draggable: false,
    style: {},
    clientWidth: 400,
    clientHeight: 400,
    offsetWidth: 400,
    _attrs: {},
    set src(v) { this._attrs.src = v; },
    get src() { return this._attrs.src || ''; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    appendChild() {},
    remove() {},
    decode() {
      decodeCall += 1;
      if (decodeCall === 1) {
        return new Promise((r) => { resolveFirstDecode = r; });
      }
      return Promise.resolve();
    }
  });
  globalThis.ResizeObserver = undefined;
  globalThis.document = { createElement: () => makeEl() };
  let crossFadeRafCount = 0;
  let nextId = 1;
  globalThis.requestAnimationFrame = () => {
    crossFadeRafCount += 1;
    return nextId++;
  };
  globalThis.cancelAnimationFrame = () => {};

  try {
    const manifest = {
      sameSeq: { animation: 'idle-breathing', frameCount: 3, fps: 10, loop: true }
    };
    const player = new SpriteSequencePlayer({ container: makeEl(), manifest });
    // Seed a previous src so crossFade activates
    player.play('sameSeq', { crossFadeMs: 0 });
    // Start a freeze-until-crossfade play (waits on decode())
    player.play('sameSeq', { crossFadeMs: 500, freezeUntilCrossFadeEnds: true });
    // Interrupt and replay the SAME sequence without crossFade
    player.stop();
    player.play('sameSeq', { crossFadeMs: 0 });
    const rafCountBeforeStaleDecode = crossFadeRafCount;

    // Now the stale decode from the first crossFade settles
    resolveFirstDecode();
    await Promise.resolve();
    await Promise.resolve();

    assert.equal(
      crossFadeRafCount,
      rafCountBeforeStaleDecode,
      'stale decode must not trigger _startCrossFade on the new playback'
    );
  } finally {
    globalThis.document = prevDocument;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
    globalThis.ResizeObserver = prevRO;
  }
});

test('magicGoldenStars: manifest one-round pingpong completes after forward+reverse and hides overlay (no end-frame hold)', () => {
  const def = SPRITE_SEQUENCES.magicGoldenStars;
  assert.equal(def.loop, true);
  assert.equal(def.loopMode, 'pingpong');
  assert.equal(def.maxCycles, 1);
  assert.equal(def.holdLastFrame, false);

  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  const prevRO = globalThis.ResizeObserver;

  const makeEl = () => ({
    id: '',
    className: '',
    alt: '',
    decoding: '',
    draggable: false,
    style: {},
    clientWidth: 400,
    clientHeight: 400,
    offsetWidth: 400,
    _attrs: {},
    set src(v) { this._attrs.src = v; },
    get src() { return this._attrs.src || ''; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    appendChild() {},
    remove() {}
  });
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.document = { createElement: () => makeEl() };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  try {
    // Same options the 5173 debug panel 「入库素材（逐条试播）」 passes for pingpong entries.
    const run = (manifest, name, options) => {
      const player = new SpriteSequencePlayer({ container: makeEl(), manifest });
      let completed = 0;
      player.play(name, { ...options, onComplete: () => { completed += 1; } });
      const seen = [player._frameIndex];
      const step = 1000 / def.fps;
      player._lastFrameTime = 0; // integer clock avoids performance.now() float drift
      let t = 0;
      for (let i = 0; i < 400 && player._playing; i += 1) {
        t += step;
        player._tick(t);
        seen.push(player._frameIndex);
      }
      return { player, completed, seen };
    };

    // def.maxCycles is read from the manifest even when the caller omits maxCycles.
    const bare = run({ magicGoldenStars: def }, 'magicGoldenStars', {
      loop: true,
      loopMode: 'pingpong',
      holdLastFrame: false,
      crossFadeMs: 0
    });
    assert.equal(bare.player._playing, false, 'must stop after one pingpong round');
    assert.equal(bare.completed, 1);
    const n = def.frameCount;
    const expected = [];
    for (let i = 0; i < n; i += 1) expected.push(i); // forward 0 → last
    for (let i = n - 2; i >= 0; i -= 1) expected.push(i); // reverse last-1 → 0
    expected.push(0); // first frame held, cycle completes
    assert.deepEqual(bare.seen, expected);
    // With onComplete (debug panel returns to idle breathing in the callback) the first
    // frame stays visible until idle restarts, so there is no blank flash.
    assert.equal(bare.player.overlayEl.style.opacity, '1');
    assert.equal(bare.player._frameIndex, 0, 'ends back on the first frame, not stuck on the last');

    // Without onComplete and holdLastFrame: false, finishing hides the overlay.
    const noCb = new SpriteSequencePlayer({ container: makeEl(), manifest: { magicGoldenStars: def } });
    noCb.play('magicGoldenStars', { loop: true, loopMode: 'pingpong', holdLastFrame: false, crossFadeMs: 0 });
    noCb._lastFrameTime = 0;
    let t0 = 0;
    for (let i = 0; i < 400 && noCb._playing; i += 1) {
      t0 += 1000 / def.fps;
      noCb._tick(t0);
    }
    assert.equal(noCb._playing, false);
    assert.equal(noCb.overlayEl.style.opacity, '0', 'overlay hidden → underlying idle shows through');

    // Explicit caller maxCycles still wins over the manifest.
    const explicit = run({ magicGoldenStars: def }, 'magicGoldenStars', {
      loop: true,
      loopMode: 'pingpong',
      holdLastFrame: false,
      maxCycles: 2,
      crossFadeMs: 0
    });
    assert.equal(explicit.player._playing, false);
    assert.ok(explicit.seen.length > bare.seen.length + n, 'maxCycles: 2 plays two rounds');

    // Other pingpong sequences without def.maxCycles keep looping.
    const loopDef = SPRITE_SEQUENCES.idleBreathing;
    const looping = new SpriteSequencePlayer({
      container: makeEl(),
      manifest: { idleBreathing: loopDef }
    });
    looping.play('idleBreathing', { loop: true, loopMode: 'pingpong' });
    assert.equal(looping._maxCycles, 0);
    looping._lastFrameTime = 0;
    let t2 = 0;
    for (let i = 0; i < loopDef.frameCount * 6; i += 1) {
      t2 += 1000 / loopDef.fps;
      looping._tick(t2);
    }
    assert.equal(looping._playing, true, 'plain pingpong loops must not stop');
  } finally {
    globalThis.document = prevDocument;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
    globalThis.ResizeObserver = prevRO;
  }
});

test('one-shot completes on the wall clock when requestAnimationFrame never fires', async () => {
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  const prevRO = globalThis.ResizeObserver;
  const makeEl = () => ({
    id: '',
    className: '',
    alt: '',
    decoding: '',
    draggable: false,
    style: {},
    clientWidth: 400,
    clientHeight: 400,
    offsetWidth: 400,
    _attrs: {},
    set src(v) { this._attrs.src = v; },
    get src() { return this._attrs.src || ''; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    appendChild() {},
    remove() {}
  });
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.document = { createElement: () => makeEl() };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  try {
    const manifest = {
      shortBow: { animation: 'nod-bow', frameCount: 3, fps: 20, loop: false, holdLastFrame: true }
    };
    const player = new SpriteSequencePlayer({ container: makeEl(), manifest });
    let completed = 0;
    player.play('shortBow', { crossFadeMs: 0, onComplete: () => { completed += 1; } });
    assert.equal(completed, 0);
    await new Promise((resolve) => setTimeout(resolve, 900));
    assert.equal(completed, 1, 'wall-clock fallback must finish the one-shot without rAF');
    assert.equal(player._playing, false);
    player.dispose();
  } finally {
    globalThis.document = prevDocument;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
    globalThis.ResizeObserver = prevRO;
  }
});
