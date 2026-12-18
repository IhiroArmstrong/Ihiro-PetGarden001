/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_PRESET_ID,
  PRESETS,
  resolveBreathPacerConfig
} from './breath-presets.js';

describe('breath-presets prototype-chain keys', () => {
  for (const key of ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty']) {
    it(`falls back to default preset for inherited key ${key}`, () => {
      const resolved = resolveBreathPacerConfig(key);
      assert.equal(resolved.presetId, DEFAULT_PRESET_ID);
      assert.equal(resolved.preset, PRESETS[DEFAULT_PRESET_ID]);
      assert.equal(typeof resolved.preset.phaseCopyKeys, 'object');
      assert.equal(resolved.cycles, PRESETS[DEFAULT_PRESET_ID].defaultCycles);
    });
  }

  it('keeps valid preset ids and cycle clamping', () => {
    assert.equal(resolveBreathPacerConfig('box', 2).presetId, 'box');
    assert.equal(resolveBreathPacerConfig('relax478').preset.hold, 7);
    assert.equal(resolveBreathPacerConfig('box', 0).cycles, 1);
    assert.equal(resolveBreathPacerConfig('nope').presetId, DEFAULT_PRESET_ID);
  });
});
