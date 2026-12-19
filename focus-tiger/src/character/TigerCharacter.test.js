/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { playAction, ACTIONS } from './Actions.js';
import { TigerCharacter } from './TigerCharacter.js';

test('playAction guards missing character, clips, or mixer without throwing', () => {
  assert.doesNotThrow(() => playAction(null, ACTIONS.SIT));
  assert.doesNotThrow(() => playAction({ clips: { SIT: {} }, mixer: null }, ACTIONS.SIT));
});

test('TigerCharacter ignores non-finite focusLevel and non-finite/negative update dt', () => {
  const mount = new THREE.Object3D();
  const tc = new TigerCharacter(mount);
  tc.setFocusLevel(0.6);
  tc.setFocusLevel(NaN);
  assert.equal(tc._focusLevel, 0.6);

  let updatedWith = null;
  tc.mixer = /** @type {any} */ ({
    update(dt) {
      updatedWith = dt;
    }
  });
  tc.update(NaN);
  tc.update(-0.5);
  tc.update(Infinity);
  assert.equal(updatedWith, null);

  tc.update(0.016);
  assert.equal(updatedWith, 0.016);
});

test('TigerCharacter.getWorldPosition handles missing mountNode', () => {
  const tc = new TigerCharacter(null);
  const out = tc.getWorldPosition();
  assert.equal(out.x, 0);
  assert.equal(out.y, 0);
  assert.equal(out.z, 0);
});
