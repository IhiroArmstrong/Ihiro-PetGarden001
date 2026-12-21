/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPRITE_SEQUENCES, STAR_RING_JUGGLING_PHASES } from './spriteManifest.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(
  here,
  '../../public/sprites/tiger-cub/monk-robe-default/star-ring-juggling'
);

test('starRingJuggling is registered as an unbound, non-preloaded 80-frame sequence', () => {
  const def = SPRITE_SEQUENCES.starRingJuggling;
  assert.ok(def, 'starRingJuggling missing from SPRITE_SEQUENCES');
  assert.equal(def.animation, 'star-ring-juggling');
  assert.equal(def.frameCount, 80);
  assert.equal(def.preload, false);
  assert.equal(def.loop, false);
});

test('star-ring-juggling frames on disk are frame_001..frame_080 and match frameCount', () => {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
  assert.equal(files.length, SPRITE_SEQUENCES.starRingJuggling.frameCount);
  files.forEach((f, i) => {
    assert.equal(f, `frame_${String(i + 1).padStart(3, '0')}.png`);
  });
});

test('star-ring-juggling frames are 1056x864 RGBA PNG with transparent background', () => {
  for (const n of [1, 38, 66, 80]) {
    const buf = fs.readFileSync(path.join(dir, `frame_${String(n).padStart(3, '0')}.png`));
    assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG');
    assert.equal(buf.readUInt32BE(16), 1056);
    assert.equal(buf.readUInt32BE(20), 864);
    assert.equal(buf[25], 6, 'PNG colour type must be RGBA (6)');
  }
});

test('STAR_RING_JUGGLING_PHASES has three contiguous ranges covering 1..80', () => {
  const phases = ['sit', 'starRing', 'juggling'].map((k) => STAR_RING_JUGGLING_PHASES[k]);
  assert.equal(phases[0].from, 1);
  for (const p of phases) {
    assert.ok(Number.isInteger(p.from) && Number.isInteger(p.to));
    assert.ok(p.from <= p.to);
  }
  assert.equal(phases[1].from, phases[0].to + 1);
  assert.equal(phases[2].from, phases[1].to + 1);
  assert.equal(phases[2].to, SPRITE_SEQUENCES.starRingJuggling.frameCount);
});
