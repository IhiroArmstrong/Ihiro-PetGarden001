/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  arrivalBackdropForWarmth,
  ARRIVAL_WARM_TRANSITION_MS,
  DOLLY_BG_SCALE,
  DOLLY_YIN_SCALE,
  dollyScaleForLayer,
  GOLD_BREATH_PERIOD_SEC,
  LightProgression,
  RECOVER_BRIGHTNESS_DIP,
  RECOVER_SETTLE_MS,
  rimBaseOpacity,
  rimOpacityWithBreath
} from './LightProgression.js';

test('arrival backdrop interpolates cold gray toward warm gold tint', () => {
  const cold = arrivalBackdropForWarmth(0);
  const warm = arrivalBackdropForWarmth(1);
  const mid = arrivalBackdropForWarmth(0.5);

  assert.match(cold, /rgb\(232,230,225\)/);
  assert.match(warm, /rgb\(242,228,200\)/);
  assert.match(mid, /rgb\(237,229,213\)/);
  assert.notEqual(cold, warm);
});

test('recover settle timing stays at 5s with ~20% brightness dip', () => {
  assert.equal(RECOVER_SETTLE_MS, 5000);
  assert.equal(RECOVER_BRIGHTNESS_DIP, 0.8);
  assert.equal(ARRIVAL_WARM_TRANSITION_MS, 1500);
});

test('dolly parallax: background slower than yin midground', () => {
  assert.equal(dollyScaleForLayer('bg', false), 1);
  assert.equal(dollyScaleForLayer('yin', false), 1);
  assert.equal(dollyScaleForLayer('bg', true), DOLLY_BG_SCALE);
  assert.equal(dollyScaleForLayer('yin', true), DOLLY_YIN_SCALE);
  assert.ok(DOLLY_YIN_SCALE > DOLLY_BG_SCALE);
  assert.ok(DOLLY_BG_SCALE > 1);
  assert.ok(DOLLY_YIN_SCALE <= 1.15);
});

test('rim base opacity stays off near idle and rises with focusLevel', () => {
  assert.equal(rimBaseOpacity(0), 0);
  assert.equal(rimBaseOpacity(0.05), 0);
  assert.ok(rimBaseOpacity(0.3) > 0.2);
  assert.ok(rimBaseOpacity(1) > rimBaseOpacity(0.3));
  assert.ok(rimBaseOpacity(1) <= 0.75);
});

test('rim breath modulation uses 4s period and stays in range', () => {
  assert.equal(GOLD_BREATH_PERIOD_SEC, 4);
  const base = rimBaseOpacity(0.6);
  const a = rimOpacityWithBreath(base, 0);
  const b = rimOpacityWithBreath(base, 1);
  const c = rimOpacityWithBreath(base, 2);
  assert.ok(a >= 0 && a <= 1);
  assert.ok(b >= 0 && b <= 1);
  assert.ok(c >= 0 && c <= 1);
  assert.notEqual(a, b);
  assert.equal(rimOpacityWithBreath(0, 1), 0);
});

test('dolly zoom targets #sprite-stage so lotus pond chrome stays fixed', () => {
  const src = readFileSync(
    new URL('./LightProgression.js', import.meta.url),
    'utf8'
  );
  assert.match(src, /querySelector\('#sprite-stage'\)/);
  assert.match(src, /overlay\.style\.transform = 'translateZ\(0\) scale\(1\)'/);
});

test('clearArrivalAtmosphere snap keeps warmth cut instant; animate fades with CapCut ms', () => {
  const previous = globalThis.document;
  const fakeEl = () => ({
    style: {},
    isConnected: true,
    appendChild() {},
    remove() {},
    offsetWidth: 1
  });
  globalThis.document = {
    getElementById: () => null,
    createElement: () => fakeEl(),
    head: { appendChild() {} },
    body: { appendChild() {} }
  };
  try {
    const appEl = {
      firstChild: null,
      insertBefore() {},
      appendChild() {}
    };
    const lp = new LightProgression({ appEl });
    lp.beginArrival();
    lp._backdrop.style.opacity = '1';
    lp._backdrop.style.background = arrivalBackdropForWarmth(1);
    lp.clearArrivalAtmosphere();
    assert.equal(lp._backdrop.style.opacity, '0');
    assert.match(lp._backdrop.style.background, /rgb\(232,230,225\)/);

    lp._backdrop.style.opacity = '1';
    lp._backdrop.style.background = arrivalBackdropForWarmth(1);
    lp.clearArrivalAtmosphere({ animate: true, durationMs: 1000 });
    assert.match(String(lp._backdrop.style.transition), /opacity 1000ms/);
    assert.equal(lp._backdrop.style.opacity, '0');
    assert.match(lp._backdrop.style.background, /rgb\(232,230,225\)/);
  } finally {
    globalThis.document = previous;
  }
});

test('LightProgression guards non-finite deltaSec/periodSec/warmth and cleans up cushion animationend listener', () => {
  assert.equal(arrivalBackdropForWarmth(NaN), arrivalBackdropForWarmth(0));
  assert.equal(rimOpacityWithBreath(0.5, NaN), 0.5);
  assert.equal(rimOpacityWithBreath(0.5, 1, 0), 0.5);
  assert.equal(rimOpacityWithBreath(0.5, 1, Infinity), 0.5);

  const prevDocument = globalThis.document;
  const makeEl = () => {
    const listeners = new Map();
    return {
      style: {},
      isConnected: true,
      offsetWidth: 1,
      listeners,
      appendChild() {},
      insertBefore() {},
      remove() { this.isConnected = false; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      }
    };
  };
  globalThis.document = {
    getElementById: () => null,
    createElement: () => makeEl(),
    head: { appendChild() {} },
    body: { appendChild() {} }
  };

  try {
    const appEl = makeEl();
    const lp = new LightProgression({ appEl });

    // Non-finite deltaSec must not poison _rimElapsed or set opacity='NaN'
    lp.updateFocusGlow(0.6, 0.5);
    lp.updateFocusGlow(0.6, NaN);
    lp.updateFocusGlow(0.6, Infinity);
    assert.ok(Number.isFinite(lp._rimElapsed));
    assert.notEqual(lp._rimGlow.style.opacity, 'NaN');

    // Repeated onChooseConfirmed must not stack animationend listeners
    lp.onChooseConfirmed();
    lp.onChooseConfirmed();
    lp.onChooseConfirmed();
    assert.equal(lp._cushion.listeners.get('animationend')?.size, 1);

    // dispose() must remove animationend listener without needing window global
    const cushion = lp._cushion;
    lp.dispose();
    assert.equal(cushion.listeners.get('animationend')?.size ?? 0, 0);
  } finally {
    globalThis.document = prevDocument;
  }
});
