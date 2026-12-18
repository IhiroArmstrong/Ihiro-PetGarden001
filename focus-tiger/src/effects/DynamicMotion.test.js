/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DynamicMotion } from './DynamicMotion.js';
import { POSE_KEYS } from '../character/PoseManager.js';

test('DynamicMotion.update ignores non-finite or negative dt without poisoning transforms', () => {
  const mount = new THREE.Object3D();
  const poseManager = { getVisiblePoseKey: () => POSE_KEYS.CELEBRATING };
  const motion = new DynamicMotion(mount, poseManager);

  motion.update(0.5);
  const rotBefore = mount.rotation.y;
  const scaleBefore = mount.scale.y;
  const posBefore = mount.position.y;

  for (const badDt of [NaN, Infinity, -Infinity, -1]) {
    motion.update(badDt);
    assert.equal(mount.rotation.y, rotBefore);
    assert.equal(mount.scale.y, scaleBefore);
    assert.equal(mount.position.y, posBefore);
  }

  motion.update(0.5);
  assert.ok(Number.isFinite(mount.rotation.y));
  assert.ok(Number.isFinite(mount.scale.y));
  assert.ok(Number.isFinite(mount.position.y));
});
