/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for src/character/Actions.js and src/character/spriteManifest.js.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { playAction, ACTIONS } from './Actions.js';
import {
  SPRITE_SEQUENCES,
  STAR_RING_JUGGLING_PHASES,
  ONE_SHOT_DURATION_SEC,
  WAVE_HELLO_SWAY_FRAMES,
  WAVE_HELLO_FORWARD_INDICES,
  WAVE_HELLO_PINGPONG_ONCE_INDICES,
  EAR_WIGGLE_FORWARD_INDICES,
  EAR_WIGGLE_PINGPONG_ONCE_INDICES
} from './spriteManifest.js';
import { buildFramePaths } from './CharacterConfig.js';

function fakeCharacter(clips = { SIT: { name: 'SIT' }, CHEER: { name: 'CHEER' } }) {
  const calls = [];
  const action = {
    clampWhenFinished: false,
    reset() { calls.push('reset'); return this; },
    setLoop(mode, reps) { calls.push(['setLoop', mode, reps]); return this; },
    play() { calls.push('play'); return this; }
  };
  const character = {
    clips,
    mixer: {
      clipAction(clip) { calls.push(['clipAction', clip]); return action; }
    }
  };
  return { calls, action, character };
}

function withSilencedWarn(fn) {
  const original = console.warn;
  const warnings = [];
  console.warn = (...args) => { warnings.push(args.map(String).join(' ')); };
  try {
    fn();
  } finally {
    console.warn = original;
  }
  return warnings;
}

describe('Actions.playAction guards', () => {
  it('ACTIONS is a frozen enum of the five known action names', () => {
    assert.deepEqual(Object.keys(ACTIONS), ['SIT', 'CHEER', 'DOZE', 'BLINK', 'WAKE_UP']);
    for (const [k, v] of Object.entries(ACTIONS)) assert.equal(k, v);
    assert.ok(Object.isFrozen(ACTIONS));
    assert.throws(() => { ACTIONS.SIT = 'X'; }, TypeError);
    assert.equal(ACTIONS.SIT, 'SIT');
  });

  it('returns silently for nullish character or missing clips / mixer', () => {
    for (const ch of [null, undefined, {}, { clips: {} }, { mixer: {} }, { clips: null, mixer: {} }, { clips: {}, mixer: null }]) {
      assert.doesNotThrow(() => playAction(ch, ACTIONS.SIT));
    }
  });

  it('plays a known looping action: clipAction → reset → play, no loop override', () => {
    const { calls, action, character } = fakeCharacter();
    playAction(character, ACTIONS.SIT);
    assert.deepEqual(calls, [['clipAction', character.clips.SIT], 'reset', 'play']);
    assert.equal(action.clampWhenFinished, false);
  });

  it('CHEER plays once and clamps on the last frame', () => {
    const { calls, action, character } = fakeCharacter();
    playAction(character, ACTIONS.CHEER);
    assert.deepEqual(calls, [['clipAction', character.clips.CHEER], 'reset', ['setLoop', THREE.LoopOnce, undefined], 'play']);
    assert.equal(action.clampWhenFinished, true);
  });

  it('unknown plain names warn once and never touch the mixer', () => {
    for (const name of ['NOPE', undefined, null, '', 'sit', 42]) {
      const { calls, character } = fakeCharacter();
      const warnings = withSilencedWarn(() => {
        assert.doesNotThrow(() => playAction(character, name));
      });
      assert.equal(warnings.length, 1, 'expected one warning for ' + String(name));
      assert.deepEqual(calls, []);
    }
  });

  it('clips that exist but are falsy are treated as missing', () => {
    const { calls, character } = fakeCharacter({ SIT: null, DOZE: undefined });
    const warnings = withSilencedWarn(() => playAction(character, 'SIT'));
    assert.equal(warnings.length, 1);
    assert.deepEqual(calls, []);
  });

  it('LATENT (not product-reachable): inherited Object.prototype keys are not treated as missing clips', () => {
    // clips['toString'] resolves to Object.prototype.toString, so playAction hands a
    // function to mixer.clipAction instead of warning. With a real THREE.AnimationMixer
    // this throws TypeError. No production caller invokes playAction today (the lab
    // 3D TigerCharacter path is unused by main.js), so this is recorded, not fixed.
    const { calls, character } = fakeCharacter({});
    const warnings = withSilencedWarn(() => playAction(character, 'toString'));
    assert.equal(warnings.length, 0);
    assert.equal(calls[0][0], 'clipAction');
    assert.equal(typeof calls[0][1], 'function');

    const mixer = new THREE.AnimationMixer(new THREE.Object3D());
    withSilencedWarn(() => {
      assert.throws(() => playAction({ clips: {}, mixer }, 'toString'), TypeError);
    });
  });
});

const KNOWN_FIELDS = new Set([
  'animation', 'frameCount', 'startFrame', 'frameIndices', 'fps', 'preload',
  'loop', 'loopMode', 'holdLastFrame', 'frameHolds', 'displayFit', 'playbackZoom',
  'maxCycles'
]);
const LOOP_MODES = new Set(['none', 'forward', 'pingpong']);

describe('spriteManifest structural integrity', () => {
  const entries = Object.entries(SPRITE_SEQUENCES);

  it('registers a non-empty set of sequences with camelCase keys', () => {
    assert.ok(entries.length >= 40);
    for (const [k] of entries) assert.match(k, /^[a-z][a-zA-Z0-9]*$/);
  });

  it('every sequence has valid core fields and only known optional fields', () => {
    for (const [k, d] of entries) {
      assert.equal(typeof d, 'object', k);
      assert.match(d.animation, /^[a-z0-9]+(-[a-z0-9]+)*$/, k + '.animation');
      assert.ok(Number.isInteger(d.frameCount) && d.frameCount > 0, k + '.frameCount');
      assert.ok(Number.isFinite(d.fps) && d.fps > 0, k + '.fps');
      assert.equal(typeof d.loop, 'boolean', k + '.loop');
      assert.equal(typeof d.holdLastFrame, 'boolean', k + '.holdLastFrame');
      if (d.preload !== undefined) assert.equal(typeof d.preload, 'boolean', k + '.preload');
      if (d.loopMode !== undefined) assert.ok(LOOP_MODES.has(d.loopMode), k + '.loopMode');
      if (d.loop === false && d.loopMode !== undefined) assert.equal(d.loopMode, 'none', k + ' non-loop with loopMode');
      if (d.loop === true && d.loopMode !== undefined) assert.notEqual(d.loopMode, 'none', k + ' loop with loopMode none');
      for (const f of Object.keys(d)) assert.ok(KNOWN_FIELDS.has(f), k + ' unknown field ' + f);
    }
  });

  it('startFrame subsequences resolve to exactly frameCount frames starting at startFrame', () => {
    let seen = 0;
    for (const [k, d] of entries) {
      if (d.startFrame === undefined) continue;
      seen++;
      assert.ok(Number.isInteger(d.startFrame) && d.startFrame >= 1, k + '.startFrame');
      const paths = buildFramePaths(d.animation, d.frameCount, { startFrame: d.startFrame });
      assert.equal(paths.length, d.frameCount, k + ' startFrame subsequence length');
      const first = Number(paths[0].match(/frame_(\d+)\.png$/)[1]);
      assert.equal(first, d.startFrame, k + ' first frame');
    }
    assert.ok(seen > 0);
  });

  it('frameIndices are positive integers within the directory frameCount', () => {
    let seen = 0;
    for (const [k, d] of entries) {
      if (d.frameIndices === undefined) continue;
      seen++;
      assert.ok(Array.isArray(d.frameIndices) && d.frameIndices.length > 0, k + '.frameIndices');
      for (const i of d.frameIndices) {
        assert.ok(Number.isInteger(i) && i >= 1 && i <= d.frameCount, k + ' index ' + i + ' outside 1..' + d.frameCount);
      }
      const paths = buildFramePaths(d.animation, d.frameCount, { frameIndices: d.frameIndices });
      assert.equal(paths.length, d.frameIndices.length, k + ' playlist length');
    }
    assert.ok(seen > 0);
  });

  it('frameHolds keys address a playlist position and values are finite non-negative ms', () => {
    let seen = 0;
    for (const [k, d] of entries) {
      if (!d.frameHolds) continue;
      const len = buildFramePaths(d.animation, d.frameCount, { startFrame: d.startFrame, frameIndices: d.frameIndices }).length;
      for (const [pos, ms] of Object.entries(d.frameHolds)) {
        seen++;
        assert.ok(Number.isInteger(Number(pos)) && Number(pos) >= 1 && Number(pos) <= len, k + ' hold key ' + pos + ' outside 1..' + len);
        assert.ok(Number.isFinite(ms) && ms >= 0, k + ' hold ' + ms);
      }
    }
    assert.ok(seen > 0);
  });

  it('displayFit, playbackZoom and maxCycles carry finite positive values', () => {
    for (const [k, d] of entries) {
      if (d.displayFit) {
        const f = d.displayFit;
        for (const v of [f.width, f.height, f.content?.x, f.content?.y, f.content?.w, f.content?.h]) {
          assert.ok(Number.isFinite(v), k + ' displayFit');
        }
        assert.ok(f.width > 0 && f.height > 0 && f.content.w > 0 && f.content.h > 0, k);
        if (f.scaleMul !== undefined) assert.ok(Number.isFinite(f.scaleMul) && f.scaleMul > 0, k + ' scaleMul');
      }
      if (d.playbackZoom) {
        assert.ok(Number.isFinite(d.playbackZoom.from) && d.playbackZoom.from > 0, k + ' zoom from');
        assert.ok(Number.isFinite(d.playbackZoom.to) && d.playbackZoom.to > 0, k + ' zoom to');
      }
      if (d.maxCycles !== undefined) {
        assert.ok(d.loop, k + ' maxCycles on non-loop');
        assert.ok(Number.isInteger(d.maxCycles) && d.maxCycles > 0, k + ' maxCycles');
      }
    }
  });

  it('every sequence resolves to at least one well-formed frame path', () => {
    for (const [k, d] of entries) {
      const paths = buildFramePaths(d.animation, d.frameCount, { startFrame: d.startFrame, frameIndices: d.frameIndices });
      assert.ok(paths.length > 0, k + ' empty');
      for (const p of paths) {
        assert.ok(p.includes('/' + d.animation + '/'), k + ' path ' + p);
        assert.match(p, /\/frame_\d{3}\.png$/, k + ' path ' + p);
      }
    }
  });

  it('unknown keys read as undefined; prototype keys are inherited but resolve to zero frames', () => {
    assert.equal(SPRITE_SEQUENCES.doesNotExist, undefined);
    assert.equal(SPRITE_SEQUENCES[''], undefined);
    // Plain object literal: inherited keys are truthy. SpriteSequencePlayer then finds no
    // animation/frameCount and resolves zero frames, so play() returns false without throwing.
    assert.equal(SPRITE_SEQUENCES.__proto__, Object.prototype);
    assert.equal(typeof SPRITE_SEQUENCES.toString, 'function');
    for (const key of ['__proto__', 'toString', 'constructor']) {
      const def = SPRITE_SEQUENCES[key];
      const frames = !def.animation || !def.frameCount || def.frameCount <= 0
        ? []
        : buildFramePaths(def.animation, def.frameCount, {});
      assert.deepEqual(frames, []);
    }
  });
});

describe('spriteManifest exported index tables', () => {
  it('wave-hello forward = raise + sway x2 + lower', () => {
    assert.deepEqual([...WAVE_HELLO_SWAY_FRAMES], [8, 9, 10, 11, 12]);
    assert.equal(WAVE_HELLO_FORWARD_INDICES.length, 7 + 10 + 7);
    assert.equal(WAVE_HELLO_FORWARD_INDICES[0], 1);
    assert.equal(WAVE_HELLO_FORWARD_INDICES.at(-1), 19);
    assert.deepEqual([...SPRITE_SEQUENCES.waveHello.frameIndices], [...WAVE_HELLO_FORWARD_INDICES]);
  });

  it('pingpong-once tables are forward + reversed without the duplicated turning frame', () => {
    for (const [pp, fwd] of [
      [WAVE_HELLO_PINGPONG_ONCE_INDICES, WAVE_HELLO_FORWARD_INDICES],
      [EAR_WIGGLE_PINGPONG_ONCE_INDICES, EAR_WIGGLE_FORWARD_INDICES]
    ]) {
      assert.equal(pp.length, fwd.length * 2 - 1);
      assert.deepEqual(pp.slice(0, fwd.length), [...fwd]);
      assert.deepEqual(pp.slice(fwd.length), [...fwd].reverse().slice(1));
      assert.equal(pp.at(-1), fwd[0]);
      assert.ok(Object.isFrozen(pp));
    }
    assert.deepEqual([...EAR_WIGGLE_FORWARD_INDICES], Array.from({ length: 54 }, (_, i) => i + 1));
  });

  it('star-ring-juggling phases tile 1..80 contiguously', () => {
    const phases = ['sit', 'starRing', 'juggling'].map((p) => STAR_RING_JUGGLING_PHASES[p]);
    assert.equal(phases[0].from, 1);
    for (let i = 1; i < phases.length; i++) assert.equal(phases[i].from, phases[i - 1].to + 1);
    assert.equal(phases.at(-1).to, SPRITE_SEQUENCES.starRingJuggling.frameCount);
    for (const p of phases) assert.ok(p.from <= p.to);
  });

  it('one-shot duration bands are ordered', () => {
    const b = ONE_SHOT_DURATION_SEC;
    assert.ok(b.ackMin < b.ackTarget && b.ackTarget < b.ackMax);
    assert.ok(b.lightMin < b.lightMax);
    assert.ok(b.lightMax < b.ackMax);
    assert.ok(Object.isFrozen(b));
  });
});
