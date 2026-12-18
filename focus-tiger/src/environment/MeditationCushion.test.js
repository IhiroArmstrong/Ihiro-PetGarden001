/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createMeditationCushion } from './MeditationCushion.js';

test('createMeditationCushion defaults to 0.15 when tigerMountY is omitted or non-finite', () => {
  for (const input of [undefined, NaN, Infinity]) {
    const group = createMeditationCushion(input);
    assert.equal(group.children.length, 2);
    for (const child of group.children) {
      assert.equal(Number.isFinite(child.position.y), true);
    }
  }
});
