/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T122 · formal playback path for staged petting (no DEV-only window globals).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  YIN_STAGED_PETTING_PLAYBACK,
  createIdleYinTapHandlers,
  resolveYinStagedPettingPlayback
} from './idleYinStagedPettingPlayback.js';
import { YIN_STAGED_PETTING_SEQUENCES } from './idleYinStagedPetting.js';

function runtime({ allowed = true } = {}) {
  const calls = { emotion: [], sprite: [], seen: 0, sync: 0, hintHidden: 0, orchStop: 0 };
  const emotionController = {
    idleOrchestrator: { isActive: () => true, stop: () => calls.orchStop++ },
    poseManager: { setCanvasHidden: () => {} },
    getCurrentEmotionKey: () => 'idle',
    playEmotion: (key, opts) => {
      calls.emotion.push({ key, opts });
      return true;
    }
  };
  const spritePlayer = {
    stop: () => {},
    play: (key, opts) => {
      calls.sprite.push({ key, opts });
      return true;
    }
  };
  const anchor = { setHintVisible: (v) => { if (!v) calls.hintHidden++; } };
  const handlers = createIdleYinTapHandlers({
    canPlay: () => allowed,
    syncIdleYinTap: () => calls.sync++,
    getAnchor: () => anchor,
    markHintSeen: () => calls.seen++,
    getStorage: () => null,
    emotionController,
    spritePlayer,
    tapEmotionKey: 'earWiggleHeadTouch',
    crossFadeMs: 1000
  });
  return { handlers, calls, spritePlayer, emotionController };
}

test('DEV-only globals are absent in this runtime', () => {
  assert.equal(globalThis.window, undefined);
});

test('every sequence table entry resolves to a formal playback route with matching player key', () => {
  for (const [kind, spec] of Object.entries(YIN_STAGED_PETTING_SEQUENCES)) {
    const baseKind = kind === 'tailPullRight' ? 'tailPull' : kind;
    const detail = kind === 'tailPullRight' ? { kind: 'tailPull', direction: 'right' } : { kind: baseKind };
    const route = resolveYinStagedPettingPlayback(detail);
    assert.ok(route, kind);
    if (route.route === 'sprite') assert.equal(route.key, spec.playerKey, kind);
    else assert.equal(route.key, spec.playerKey === 'blinkSmile' ? 'blink' : spec.playerKey, kind);
    assert.equal(route.sequence, spec.sequence, kind);
  }
  assert.equal(resolveYinStagedPettingPlayback({ kind: 'nope' }), null);
  assert.equal(Object.keys(YIN_STAGED_PETTING_PLAYBACK).length, 7);
});

test('plain tap keeps original behaviour: gate, mark seen, earWiggleHeadTouch with dissolve', () => {
  const { handlers, calls } = runtime();
  handlers.onTap();
  assert.equal(calls.seen, 1);
  assert.equal(calls.emotion[0].key, 'earWiggleHeadTouch');
  assert.equal(calls.emotion[0].opts.returnCrossFadeMs, 1000);
  assert.equal(calls.emotion[0].opts.freezeUntilCrossFadeEnds, true);
});

test('nose Boop / head stages play via EmotionController; streak / tail via sprite player keys', () => {
  const { handlers, calls } = runtime();
  handlers.onStagedPetting({ kind: 'noseBoop' });
  handlers.onStagedPetting({ kind: 'headStage1', stage: 1 });
  handlers.onStagedPetting({ kind: 'headStage2', stage: 2 });
  handlers.onStagedPetting({ kind: 'headStage3', stage: 3 });
  assert.deepEqual(calls.emotion.map((c) => c.key), ['blink', 'earWiggleHeadTouch', 'blink', 'blink']);

  handlers.onStagedPetting({ kind: 'noseBoopStreak' });
  handlers.onStagedPetting({ kind: 'tailPull', direction: 'left' });
  handlers.onStagedPetting({ kind: 'tailPull', direction: 'right' });
  assert.deepEqual(calls.sprite.map((c) => c.key), ['tiltThink', 'gazeP1CenterBlinkLeft', 'gazeP3TowardRight']);
  assert.equal(calls.orchStop, 3, 'Idle orchestrator yields before sprite playback');
  assert.equal(calls.seen, 7, 'first staged trigger marks the hint seen');
  assert.equal(calls.hintHidden, 7);
});

test('sprite one-shot returns to idle baseline on completion', () => {
  const { handlers, calls } = runtime();
  handlers.onStagedPetting({ kind: 'noseBoopStreak' });
  calls.sprite[0].opts.onComplete();
  assert.equal(calls.emotion.at(-1).key, 'idle');
});

test('gate closed: nothing plays and hint is not marked', () => {
  const { handlers, calls } = runtime({ allowed: false });
  assert.equal(handlers.onStagedPetting({ kind: 'noseBoop' }), false);
  handlers.onTap();
  assert.equal(calls.emotion.length, 0);
  assert.equal(calls.seen, 0);
});

test('unknown detail is ignored', () => {
  const { handlers, calls } = runtime();
  assert.equal(handlers.onStagedPetting({ kind: 'body' }), false);
  assert.equal(calls.seen, 0);
});

test('head Stage 2 / 3 continue the same hold while Stage 1 / Stage 2 playback closed the idle gate', () => {
  const { handlers, calls, emotionController } = runtime({ allowed: false });
  let current = 'earWiggleHeadTouch';
  emotionController.getCurrentEmotionKey = () => current;
  assert.equal(handlers.onStagedPetting({ kind: 'headStage2', stage: 2 }), true);
  current = 'blink';
  assert.equal(handlers.onStagedPetting({ kind: 'headStage3', stage: 3 }), true);
  assert.deepEqual(calls.emotion.map((c) => c.key), ['blink', 'blink']);

  // Not a continuation: Stage 1, nose, tail never bypass the closed gate.
  current = 'earWiggleHeadTouch';
  assert.equal(handlers.onStagedPetting({ kind: 'headStage1', stage: 1 }), false);
  assert.equal(handlers.onStagedPetting({ kind: 'noseBoop' }), false);
  assert.equal(handlers.onStagedPetting({ kind: 'tailPull', direction: 'left' }), false);
  // Stage 2 does not interrupt an unrelated emotion.
  current = 'parrotEarVisit';
  assert.equal(handlers.onStagedPetting({ kind: 'headStage2', stage: 2 }), false);
  assert.deepEqual(calls.emotion.map((c) => c.key), ['blink', 'blink']);
  assert.equal(calls.sprite.length, 0);
});
