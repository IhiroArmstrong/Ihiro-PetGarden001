/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { IncenseGreeting } from './IncenseGreeting.js';

test('IncenseGreeting.update ignores non-finite or negative dt without killing lotus or leaking NaN particles', () => {
  const prevDocument = globalThis.document;
  const makeEl = () => ({
    id: '',
    alt: '',
    draggable: false,
    src: '',
    style: {},
    isConnected: true,
    parentElement: null,
    children: [],
    appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
    remove() { this.isConnected = false; },
    getContext() {
      return {
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        clearRect() {}
      };
    }
  });
  const appEl = makeEl();
  globalThis.document = {
    createElement: () => makeEl(),
    getElementById: () => appEl,
    body: appEl
  };

  try {
    const scene = new THREE.Scene();
    const mount = new THREE.Object3D();
    const camera = new THREE.PerspectiveCamera();
    const ig = new IncenseGreeting(scene, mount, camera, { fxContainer: appEl });

    let planted = 0;
    ig.playBirthAt({ leftPct: 50, bottomPct: 20 }, { onPlanted: () => { planted += 1; } });
    // Advance slightly so at least 1 DOM particle spawns
    ig.update(0.1);
    assert.ok(ig._domParticles.length >= 1);

    // Feed bad dt values
    for (const badDt of [NaN, Infinity, -Infinity, -0.5]) {
      ig.update(badDt);
    }

    // Must not have prematurely fired onPlanted or poisoned particle ages to NaN
    assert.equal(planted, 0);
    assert.equal(ig._birthPlaying, true);
    for (const p of ig._domParticles) {
      assert.ok(Number.isFinite(p.age), 'particle age must stay finite');
    }
  } finally {
    globalThis.document = prevDocument;
  }
});
