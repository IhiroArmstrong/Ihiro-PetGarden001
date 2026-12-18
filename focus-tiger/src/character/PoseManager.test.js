/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { PoseManager, POSE_KEYS } from './PoseManager.js';

function createFakePoseManager() {
  const mountNode = { add() {} };
  const pm = new PoseManager(mountNode);
  const rootA = { visible: true, userData: {} };
  const rootB = { visible: false, userData: {} };
  pm._roots.set(POSE_KEYS.IDLE_CLOSED_EYES, rootA);
  pm._roots.set(POSE_KEYS.SLEEPING, rootB);
  pm._materials.set(POSE_KEYS.IDLE_CLOSED_EYES, []);
  pm._materials.set(POSE_KEYS.SLEEPING, []);
  return { pm, rootA, rootB };
}

test('setPose back to source pose during fadeOut at full opacity clears transition state', () => {
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  const prevDocument = globalThis.document;
  let rafId = 1;
  const rafQueue = new Map();
  globalThis.requestAnimationFrame = (fn) => {
    const id = rafId++;
    rafQueue.set(id, fn);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    rafQueue.delete(id);
  };
  const canvas = { style: {} };
  globalThis.document = {
    getElementById: (id) => (id === 'scene-canvas' ? canvas : null)
  };

  try {
    const { pm } = createFakePoseManager();
    pm.setPose(POSE_KEYS.SLEEPING);
    assert.equal(pm._isTransitioning, true);
    assert.equal(pm._transition?.toKey, POSE_KEYS.SLEEPING);

    // Revert to IDLE_CLOSED_EYES before any rAF frame reduces opacity
    pm.setPose(POSE_KEYS.IDLE_CLOSED_EYES);
    assert.equal(pm._isTransitioning, false);
    assert.equal(pm._transition, null);
    assert.equal(pm.getActivePoseKey(), POSE_KEYS.IDLE_CLOSED_EYES);

    // Subsequent transition to SLEEPING must not be ignored
    pm.setPose(POSE_KEYS.SLEEPING);
    assert.equal(pm._isTransitioning, true);
    assert.equal(pm._transition?.toKey, POSE_KEYS.SLEEPING);
  } finally {
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
    globalThis.document = prevDocument;
  }
});

test('setCanvasOpacity ignores NaN and keeps valid numeric opacity', () => {
  const prevDocument = globalThis.document;
  const canvas = { style: {} };
  globalThis.document = {
    getElementById: (id) => (id === 'scene-canvas' ? canvas : null)
  };
  try {
    const { pm } = createFakePoseManager();
    pm.setCanvasOpacity(0.5);
    assert.equal(pm._canvasOpacity, 0.5);
    pm.setCanvasOpacity(NaN);
    assert.equal(Number.isFinite(pm._canvasOpacity), true);
    assert.notEqual(canvas.style.opacity, 'NaN');
  } finally {
    globalThis.document = prevDocument;
  }
});
