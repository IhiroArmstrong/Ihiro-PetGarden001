/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPRITE_SEQUENCES } from './spriteManifest.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const spriteRoot = path.resolve(here, '../../public/sprites/tiger-cub/monk-robe-default');

const EXPECTED = [
  { key: 'haloSmileBreathBow', animation: 'halo-smile-breath-bow', frameCount: 72, label: '光环微笑深呼吸鞠躬 (试播)' },
  { key: 'lotusRisingHalo', animation: 'lotus-rising-halo', frameCount: 30, label: '莲花升起+脑后金光环 (试播)' },
  { key: 'magicGoldenStars', animation: 'magic-golden-stars', frameCount: 30, label: '双爪魔法金星 (试播)' }
];

for (const exp of EXPECTED) {
  test(`${exp.key} is registered as an unbound, non-preloaded sequence`, () => {
    const def = SPRITE_SEQUENCES[exp.key];
    assert.ok(def, `${exp.key} missing from SPRITE_SEQUENCES`);
    assert.equal(def.animation, exp.animation);
    assert.equal(def.frameCount, exp.frameCount);
    assert.equal(def.preload, false);
  });

  test(`${exp.animation} frames on disk are contiguous frame_001.. and match frameCount`, () => {
    const dir = path.join(spriteRoot, exp.animation);
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
    assert.equal(files.length, exp.frameCount);
    files.forEach((f, i) => {
      assert.equal(f, `frame_${String(i + 1).padStart(3, '0')}.png`);
    });
  });

  test(`${exp.animation} frames are 1056x864 RGBA PNG`, () => {
    const dir = path.join(spriteRoot, exp.animation);
    for (const n of [1, Math.ceil(exp.frameCount / 2), exp.frameCount]) {
      const buf = fs.readFileSync(path.join(dir, `frame_${String(n).padStart(3, '0')}.png`));
      assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG');
      assert.equal(buf.readUInt32BE(16), 1056);
      assert.equal(buf.readUInt32BE(20), 864);
      assert.equal(buf[25], 6, 'PNG colour type must be RGBA (6)');
    }
  });
}

test('EmotionController sequenceLabels has Chinese trial labels for the three sequences', () => {
  const src = fs.readFileSync(path.resolve(here, '../core/EmotionController.js'), 'utf8');
  const start = src.indexOf('const sequenceLabels = {');
  assert.ok(start >= 0, 'sequenceLabels not found');
  const block = src.slice(start, src.indexOf('};', start));
  for (const exp of EXPECTED) {
    assert.ok(block.includes(`${exp.key}: '${exp.label}'`), `label for ${exp.key} missing`);
  }
});
