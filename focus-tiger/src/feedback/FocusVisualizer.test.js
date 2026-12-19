/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FocusVisualizer } from './FocusVisualizer.js';

test('FocusVisualizer guards non-finite/out-of-range focusLevel and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const fv = new FocusVisualizer({ passes: [{ scene }] });
  const mount = new THREE.Object3D();
  fv.mountNode = mount;

  const positions = new Float32Array(200 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ size: 0.12, transparent: true, opacity: 0.6 });
  fv._positions = positions;
  for (let i = 0; i < 200; i++) {
    fv._velocities.push(new THREE.Vector3());
    fv._lifetimes.push(0);
    fv._maxLifetimes.push(1);
  }
  fv.points = new THREE.Points(geometry, material);
  scene.add(fv.points);

  fv.update(NaN);
  assert.equal(Number.isFinite(fv.points.material.opacity), true);
  assert.equal(Number.isFinite(fv.points.material.size), true);
  assert.equal(fv._activeCount, 0);

  fv.update(5);
  assert.ok(fv._activeCount <= 200);
  assert.ok(fv.points.material.opacity <= 1 && fv.points.material.opacity >= 0);

  fv.update(-10);
  assert.ok(fv.points.material.size > 0);

  assert.equal(typeof fv.dispose, 'function');
  fv.dispose();
  assert.equal(fv.points, null);
  assert.equal(scene.children.length, 0);
});
