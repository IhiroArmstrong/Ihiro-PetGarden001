/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TransitionFX } from './TransitionFX.js';

test('TransitionFX ignores non-finite/negative dt and supports dispose()', () => {
  const scene = new THREE.Scene();
  const fx = new TransitionFX(scene);
  fx.playCelebrateBurst();
  assert.equal(scene.children.length, 1);

  fx.update(NaN);
  fx.update(-1);
  fx.update(Infinity);
  const mesh = scene.children[0];
  assert.equal(Number.isFinite(mesh.scale.x), true);
  assert.equal(Number.isFinite(mesh.material.opacity), true);
  assert.equal(fx._activeBursts[0].age, 0);

  // Advances and cleans up after NaN attempts
  fx.update(2);
  assert.equal(scene.children.length, 0);
  assert.equal(fx._activeBursts.length, 0);

  // dispose() cleans up active bursts
  fx.playCelebrateBurst();
  assert.equal(scene.children.length, 1);
  assert.equal(typeof fx.dispose, 'function');
  fx.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(fx._activeBursts.length, 0);
});
