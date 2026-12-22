/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for src/effects/EyeTracking.js, src/feedback/Ambience.js
 * and src/utils/Easing.js.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EyeTracking, EYE_TRACKING_CONFIG } from '../effects/EyeTracking.js';
import { Ambience } from './Ambience.js';
import { COLORS } from '../utils/Constants.js';
import { easeOutQuad, easeInOutQuad, sineWave } from '../utils/Easing.js';

function countScheduledTimers(fn) {
  const origTimeout = globalThis.setTimeout;
  const origInterval = globalThis.setInterval;
  const origRaf = globalThis.requestAnimationFrame;
  let n = 0;
  globalThis.setTimeout = (...a) => { n++; return origTimeout(...a); };
  globalThis.setInterval = (...a) => { n++; return origInterval(...a); };
  if (origRaf) globalThis.requestAnimationFrame = (...a) => { n++; return origRaf(...a); };
  try { fn(); } finally {
    globalThis.setTimeout = origTimeout;
    globalThis.setInterval = origInterval;
    if (origRaf) globalThis.requestAnimationFrame = origRaf;
  }
  return n;
}

describe('EyeTracking (abandoned shell API)', () => {
  it('config is frozen and marked abandoned with empty asset urls', () => {
    assert.ok(Object.isFrozen(EYE_TRACKING_CONFIG));
    assert.equal(EYE_TRACKING_CONFIG.abandoned, true);
    assert.equal(EYE_TRACKING_CONFIG.pupilLeftUrl, '');
    assert.equal(EYE_TRACKING_CONFIG.pupilRightUrl, '');
    assert.equal(EYE_TRACKING_CONFIG.pupilImageUrl, '');
  });

  it('never enables, even when asked, and tolerates nullish deps', () => {
    for (const deps of [undefined, {}, { document: null }]) {
      const e = new EyeTracking(deps);
      assert.equal(e.isEnabled(), false);
      for (const v of [true, false, 1, 'yes', null, undefined]) {
        e.setEnabled(v);
        assert.equal(e.isEnabled(), false);
      }
    }
  });

  it('bind / unbind / update / setSpritePlayer are inert no-ops without DOM, timers or rAF', () => {
    const e = new EyeTracking();
    const scheduled = countScheduledTimers(() => {
      for (let i = 0; i < 5; i++) {
        assert.equal(e.bind(), undefined);
        assert.equal(e.setSpritePlayer(null), undefined);
        for (const dt of [0, 0.016, -1, NaN, Infinity, undefined]) assert.equal(e.update(dt), undefined);
        assert.equal(e.unbind(), undefined);
        assert.equal(e.unbind(), undefined);
      }
    });
    assert.equal(scheduled, 0);
    assert.equal(e.isEnabled(), false);
  });
});

describe('Ambience', () => {
  it('setup installs an exponential ink-wash fog with the configured colour and density', () => {
    const scene = new THREE.Scene();
    new Ambience(scene).setup();
    assert.ok(scene.fog && scene.fog.isFogExp2);
    assert.equal(scene.fog.density, 0.035);
    assert.equal(scene.fog.color.getHexString(), new THREE.Color(COLORS.ambienceFog).getHexString());
  });

  it('repeated setup is idempotent in effect and replaces (not stacks) the fog', () => {
    const scene = new THREE.Scene();
    const a = new Ambience(scene);
    a.setup();
    const first = scene.fog;
    a.setup();
    assert.notEqual(scene.fog, first);
    assert.equal(scene.fog.density, first.density);
    assert.equal(scene.fog.color.getHexString(), first.color.getHexString());
    assert.equal(scene.children.length, 0);
  });

  it('constructor keeps the scene reference; a missing scene fails loudly at setup (startup-only caller)', () => {
    const scene = new THREE.Scene();
    assert.equal(new Ambience(scene).scene, scene);
    assert.throws(() => new Ambience(null).setup(), TypeError);
    assert.throws(() => new Ambience(undefined).setup(), TypeError);
  });
});

describe('Easing', () => {
  const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, a + ' !~ ' + b);

  it('endpoints: f(0)=0 and f(1)=1', () => {
    assert.equal(easeOutQuad(0), 0);
    assert.equal(easeOutQuad(1), 1);
    assert.equal(easeInOutQuad(0), 0);
    assert.equal(easeInOutQuad(1), 1);
    assert.equal(easeInOutQuad(0.5), 0.5);
    assert.equal(easeOutQuad(0.5), 0.75);
  });

  it('monotonic and within [0,1] on [0,1]', () => {
    let po = -Infinity;
    let pi = -Infinity;
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000;
      const o = easeOutQuad(t);
      const n = easeInOutQuad(t);
      assert.ok(o >= po && n >= pi);
      assert.ok(o >= 0 && o <= 1 && n >= 0 && n <= 1);
      po = o; pi = n;
    }
  });

  it('easeInOutQuad is symmetric around 0.5', () => {
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      close(easeInOutQuad(t) + easeInOutQuad(1 - t), 1);
    }
  });

  it('out-of-range inputs extrapolate (callers clamp t to [0,1]); result stays finite', () => {
    assert.equal(easeOutQuad(-1), -3);
    assert.equal(easeOutQuad(2), 0);
    assert.equal(easeInOutQuad(-1), 2);
    assert.equal(easeInOutQuad(2), -1);
    for (const t of [-1e6, 1e6]) {
      assert.ok(Number.isFinite(easeOutQuad(t)));
      assert.ok(Number.isFinite(easeInOutQuad(t)));
    }
  });

  it('non-finite inputs propagate NaN / ±Infinity rather than throwing', () => {
    assert.ok(Number.isNaN(easeOutQuad(NaN)));
    assert.ok(Number.isNaN(easeInOutQuad(NaN)));
    assert.equal(easeOutQuad(Infinity), -Infinity);
    assert.equal(easeOutQuad(-Infinity), -Infinity);
    assert.equal(easeInOutQuad(Infinity), -Infinity);
    assert.equal(easeInOutQuad(-Infinity), Infinity);
  });

  it('sineWave: unit amplitude, periodic, phase shifts by a quarter cycle', () => {
    close(sineWave(0, 4), 0);
    close(sineWave(1, 4), 1);
    close(sineWave(2, 4), 0);
    close(sineWave(3, 4), -1);
    close(sineWave(5, 4), 1);
    close(sineWave(0, 4, Math.PI / 2), 1);
    for (let i = 0; i < 500; i++) {
      const v = sineWave(i * 0.037, 3.5, 0.4);
      assert.ok(v >= -1 - 1e-12 && v <= 1 + 1e-12);
      close(v, sineWave(i * 0.037 + 3.5, 3.5, 0.4), 1e-9);
    }
  });

  it('sineWave: negative elapsed is odd-symmetric; degenerate cycle or non-finite input yields NaN without throwing', () => {
    close(sineWave(-1, 4), -sineWave(1, 4));
    for (const args of [[0, 0], [1, 0], [NaN, 1], [1, NaN], [Infinity, 1]]) {
      assert.ok(Number.isNaN(sineWave(...args)), String(args));
    }
    assert.ok(Number.isNaN(sineWave(1, 4, NaN)));
    // Infinite cycle: finite elapsed / Infinity = 0, so the wave sits at sin(phase).
    assert.equal(sineWave(1, Infinity), 0);
    assert.equal(sineWave(1, Infinity, Math.PI / 2), 1);
  });
});
