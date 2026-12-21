/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  YIN_PETTING_ZONE_PRIORITY,
  YIN_SPRITE_FRAME_SIZE,
  YIN_STAGED_PETTING_SEQUENCES,
  clientPointToYinSprite,
  createIdleYinStagedPettingController,
  hitTestYinPettingZone,
  normalizedToYinSprite,
  yinSpriteContainRect
} from './idleYinStagedPetting.js';

function fakeClock() {
  let t = 0;
  let seq = 0;
  const timers = new Map();
  return {
    now: () => t,
    setTimer: (fn, ms) => {
      const id = ++seq;
      timers.set(id, { at: t + ms, fn });
      return id;
    },
    clearTimer: (id) => timers.delete(id),
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let next = null;
        for (const [id, tm] of timers) {
          if (tm.at <= end && (!next || tm.at < next[1].at)) next = [id, tm];
        }
        if (!next) break;
        timers.delete(next[0]);
        t = next[1].at;
        next[1].fn();
      }
      t = end;
    }
  };
}

function setup(extra = {}) {
  const clock = fakeClock();
  const events = [];
  const state = { allowed: true };
  const c = createIdleYinStagedPettingController({
    canInteract: () => state.allowed,
    onTrigger: (d) => events.push(d),
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    ...extra
  });
  return { c, clock, events, state, kinds: () => events.map((e) => e.kind) };
}

test('reference frame is 1056x864 and zone table matches the brief', () => {
  assert.deepEqual({ ...YIN_SPRITE_FRAME_SIZE }, { width: 1056, height: 864 });
  assert.equal(hitTestYinPettingZone({ x: 525, y: 325 }), 'nose');
  assert.equal(hitTestYinPettingZone({ x: 750, y: 480 }), 'tail');
  assert.equal(hitTestYinPettingZone({ x: 500, y: 200 }), 'head');
  assert.equal(hitTestYinPettingZone({ x: 100, y: 700 }), 'body');
  assert.equal(hitTestYinPettingZone(null), 'body');
});

test('overlap priority is nose > tail > head', () => {
  assert.deepEqual([...YIN_PETTING_ZONE_PRIORITY], ['nose', 'tail', 'head']);
  assert.equal(hitTestYinPettingZone({ x: 560, y: 350 }), 'nose');
  assert.equal(hitTestYinPettingZone({ x: 700, y: 295 }), 'head');
  assert.equal(hitTestYinPettingZone({ x: 815, y: 575 }), 'tail');
  assert.equal(hitTestYinPettingZone({ x: 525, y: 295 }), 'head', 'bottom edge of head band');
});

test('contain mapping: centered letterbox, normalized coords, zero size → null', () => {
  // 16:9 stage 1280x720 → height-limited: scale 720/864, side bars.
  const drawn = yinSpriteContainRect({ width: 1280, height: 720 });
  assert.ok(Math.abs(drawn.scale - 720 / 864) < 1e-9);
  assert.ok(drawn.left > 0);
  assert.equal(drawn.top, 0);
  const stage = { left: 100, top: 50, width: 1280, height: 720 };
  const p = clientPointToYinSprite(
    { x: 100 + drawn.left + 525 * drawn.scale, y: 50 + 325 * drawn.scale },
    stage
  );
  assert.ok(Math.abs(p.x - 525) < 1e-6 && Math.abs(p.y - 325) < 1e-6);
  assert.equal(hitTestYinPettingZone(p), 'nose');
  assert.equal(yinSpriteContainRect({ width: 0, height: 720 }), null);
  assert.equal(clientPointToYinSprite({ x: 1, y: 1 }, { left: 0, top: 0, width: 0, height: 0 }), null);
  assert.equal(clientPointToYinSprite(null, stage), null);
  assert.deepEqual(normalizedToYinSprite(0.5, 0.5), { x: 528, y: 432 });
  assert.equal(normalizedToYinSprite(NaN, 0.5), null);
});

test('sequence table is replaceable and matches plan A', () => {
  const S = YIN_STAGED_PETTING_SEQUENCES;
  assert.equal(S.noseBoop.sequence, 'blink-smile');
  assert.equal(S.noseBoopStreak.sequence, 'tilt-think');
  assert.equal(S.headStage1.sequence, 'ear-wiggle-head-touch');
  assert.equal(S.headStage2.sequence, 'blink-smile');
  assert.equal(S.headStage3.sequence, 'blink-smile');
  assert.equal(S.headStage3.stage, 'deep-relax');
  assert.equal(S.headStage3.motionHint, 'gentle-sway');
  assert.equal(S.headStage3.replaceWith, 'pet-head-deep-relax');
  assert.equal(S.tailPull.sequence, 'gaze-p1-center-blink-left');
  assert.equal(S.tailPullRight.sequence, 'gaze-p3-toward-right');
  assert.ok(Object.isFrozen(S) && Object.isFrozen(S.headStage3));
});

test('nose short press → noseBoop; 3 boops within window → noseBoopStreak and reset', () => {
  const { c, clock, events, kinds } = setup();
  const boop = () => {
    c.pointerdown({ zone: 'nose', clientX: 10, clientY: 10 });
    clock.advance(120);
    c.pointerup({ clientX: 11, clientY: 10 });
  };
  boop();
  assert.deepEqual(kinds(), ['noseBoop']);
  clock.advance(500);
  boop();
  assert.deepEqual(kinds(), ['noseBoop', 'noseBoop']);
  clock.advance(500);
  boop();
  assert.deepEqual(kinds(), ['noseBoop', 'noseBoop', 'noseBoopStreak']);
  assert.equal(events[2].sequence, 'tilt-think');
  clock.advance(300);
  boop();
  assert.equal(kinds()[3], 'noseBoop', 'count resets after streak');
});

test('nose streak window expires old boops', () => {
  const { c, clock, kinds } = setup();
  const boop = () => {
    c.pointerdown({ zone: 'nose', clientX: 10, clientY: 10 });
    c.pointerup({ clientX: 10, clientY: 10 });
  };
  boop();
  boop();
  clock.advance(4001);
  boop();
  assert.deepEqual(kinds(), ['noseBoop', 'noseBoop', 'noseBoop']);
  assert.equal(c.getNoseBoopCount(), 1);
});

test('nose drag beyond tap travel does not boop', () => {
  const { c, kinds } = setup();
  c.pointerdown({ zone: 'nose', clientX: 10, clientY: 10 });
  c.pointermove({ clientX: 40, clientY: 10 });
  const r = c.pointerup({ clientX: 40, clientY: 10 });
  assert.equal(r.skipped, 'drag');
  assert.deepEqual(kinds(), []);
});

test('head hold advances stages at 0–1s / 1–3s / >3s once each', () => {
  const { c, clock, events, kinds } = setup();
  c.pointerdown({ zone: 'head', clientX: 10, clientY: 10 });
  assert.deepEqual(kinds(), ['headStage1']);
  clock.advance(999);
  assert.deepEqual(kinds(), ['headStage1']);
  clock.advance(1);
  assert.deepEqual(kinds(), ['headStage1', 'headStage2']);
  clock.advance(2000);
  assert.deepEqual(kinds(), ['headStage1', 'headStage2'], 'exactly 3000ms is still stage 2');
  clock.advance(1);
  assert.deepEqual(kinds(), ['headStage1', 'headStage2', 'headStage3']);
  clock.advance(2000);
  assert.equal(kinds().length, 3, 'no repeats');
  assert.equal(events[2].motionHint, 'gentle-sway');
  const up = c.pointerup({ clientX: 10, clientY: 10 });
  assert.equal(up.stage, 3);
  assert.equal(c.isActive(), false);
  clock.advance(5000);
  assert.equal(kinds().length, 3, 'timers cleared on release');
});

test('quick head press released before 1s stays stage 1', () => {
  const { c, clock, kinds } = setup();
  c.pointerdown({ zone: 'head', clientX: 0, clientY: 0 });
  clock.advance(300);
  const up = c.pointerup({ clientX: 0, clientY: 0 });
  assert.equal(up.stage, 1);
  clock.advance(5000);
  assert.deepEqual(kinds(), ['headStage1']);
});

test('pointercancel resets head hold cleanly', () => {
  const { c, clock, kinds } = setup();
  c.pointerdown({ zone: 'head', clientX: 0, clientY: 0 });
  clock.advance(1500);
  assert.equal(c.pointercancel().handled, true);
  clock.advance(5000);
  assert.deepEqual(kinds(), ['headStage1', 'headStage2']);
  assert.equal(c.pointerup({ clientX: 0, clientY: 0 }).handled, false);
});

test('tail short press or small drag → tailPull, direction from drag dx', () => {
  const { c, events } = setup();
  c.pointerdown({ zone: 'tail', clientX: 100, clientY: 100 });
  c.pointerup({ clientX: 100, clientY: 100 });
  assert.equal(events[0].kind, 'tailPull');
  assert.equal(events[0].dragged, false);
  c.pointerdown({ zone: 'tail', clientX: 100, clientY: 100 });
  c.pointermove({ clientX: 80, clientY: 104 });
  c.pointerup({ clientX: 80, clientY: 104 });
  assert.equal(events[1].direction, 'left');
  assert.equal(events[1].sequence, 'gaze-p1-center-blink-left');
  assert.equal(events[1].dragged, true);
  c.pointerdown({ zone: 'tail', clientX: 100, clientY: 100 });
  c.pointerup({ clientX: 118, clientY: 100 });
  assert.equal(events[2].direction, 'right');
  assert.equal(events[2].sequence, 'gaze-p3-toward-right');
});

test('body zone falls back to the plain tap (not handled)', () => {
  const { c, kinds } = setup();
  const r = c.pointerdown({ spritePoint: { x: 50, y: 800 }, clientX: 0, clientY: 0 });
  assert.equal(r.handled, false);
  assert.equal(c.pointerup({ clientX: 0, clientY: 0 }).handled, false);
  assert.deepEqual(kinds(), []);
});

test('spritePoint classification is used when zone omitted', () => {
  const { c, kinds } = setup();
  c.pointerdown({ spritePoint: { x: 525, y: 325 }, clientX: 0, clientY: 0 });
  c.pointerup({ clientX: 0, clientY: 0 });
  assert.deepEqual(kinds(), ['noseBoop']);
});

test('non-Idle gate blocks start and cancels an in-flight hold', () => {
  const { c, clock, state, kinds } = setup();
  state.allowed = false;
  const r = c.pointerdown({ zone: 'nose', clientX: 0, clientY: 0 });
  assert.equal(r.blocked, true);
  c.pointerup({ clientX: 0, clientY: 0 });
  assert.deepEqual(kinds(), []);

  state.allowed = true;
  c.pointerdown({ zone: 'head', clientX: 0, clientY: 0 });
  assert.deepEqual(kinds(), ['headStage1']);
  state.allowed = false; // e.g. session starts / celebration
  clock.advance(1500);
  assert.deepEqual(kinds(), ['headStage1'], 'stage timers do not fire while gated');
  assert.equal(c.isActive(), false);
});
