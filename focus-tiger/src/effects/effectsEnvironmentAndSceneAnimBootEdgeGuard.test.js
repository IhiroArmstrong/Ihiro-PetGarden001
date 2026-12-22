/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards (pure Node, no Chromium) for:
 *   src/effects/DynamicMotion.js, src/effects/EyeTracking.js,
 *   src/effects/IncenseGreeting.js, src/effects/LightProgression.js,
 *   src/environment/MeditationCushion.js, src/boot/boot-scene-anim.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DynamicMotion, DYNAMIC_MOTION_CONFIG } from './DynamicMotion.js';
import { EyeTracking } from './EyeTracking.js';
import { IncenseGreeting, INCENSE_GREETING_CONFIG } from './IncenseGreeting.js';
import {
  LightProgression,
  arrivalBackdropForWarmth,
  dollyScaleForLayer,
  rimBaseOpacity,
  rimOpacityWithBreath
} from './LightProgression.js';
import {
  createMeditationCushion,
  MEDITATION_CUSHION_CONFIG
} from '../environment/MeditationCushion.js';
import {
  createBootSceneAnimState,
  mountInAppReminderBanner
} from '../boot/boot-scene-anim.js';
import { POSE_KEYS } from '../character/PoseManager.js';
import { SPRITE_OCCUPANCY } from '../core/spriteChannelArbitration.js';

function makeEl() {
  const listeners = new Map();
  return {
    id: '',
    alt: '',
    draggable: false,
    src: '',
    style: {},
    isConnected: true,
    offsetWidth: 1,
    parentElement: null,
    children: [],
    listeners,
    appendChild(c) {
      if (c && typeof c === 'object') c.parentElement = this;
      this.children.push(c);
      return c;
    },
    insertBefore(c) {
      this.children.unshift(c);
      return c;
    },
    remove() {
      this.isConnected = false;
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter((x) => x !== this);
      }
    },
    querySelector() {
      return null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    getContext() {
      return {
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        clearRect() {}
      };
    }
  };
}

function withDocument(fn) {
  const prev = globalThis.document;
  const appEl = makeEl();
  const body = makeEl();
  globalThis.document = {
    createElement: () => makeEl(),
    getElementById: (id) => (id === 'app' ? appEl : null),
    head: makeEl(),
    body
  };
  try {
    return fn({ appEl, body });
  } finally {
    globalThis.document = prev;
  }
}

function finiteTransform(obj, label) {
  for (const k of ['x', 'y', 'z']) {
    assert.ok(Number.isFinite(obj.position[k]), label + ' position.' + k);
    assert.ok(Number.isFinite(obj.scale[k]), label + ' scale.' + k);
    assert.ok(Number.isFinite(obj.rotation[k]), label + ' rotation.' + k);
  }
}

// ---------------------------------------------------------------- DynamicMotion

test('DynamicMotion: huge but non-overflowing deltas keep transforms finite and bounded in amplitude', () => {
  for (const dt of [1, 60, 3600, 1e6, 1e15, 1e300]) {
    const mount = new THREE.Object3D();
    const dm = new DynamicMotion(mount, { getVisiblePoseKey: () => POSE_KEYS.CELEBRATING });
    dm.update(dt);
    finiteTransform(mount, 'dt=' + dt);
    const { scaleAmplitude, positionAmplitude } = DYNAMIC_MOTION_CONFIG.breathing;
    const { baseLift, oscillationAmplitude } = DYNAMIC_MOTION_CONFIG.hover;
    assert.ok(Math.abs(mount.scale.y - 1) <= scaleAmplitude + 1e-9);
    assert.ok(mount.position.y >= -(positionAmplitude + oscillationAmplitude) - 1e-9);
    assert.ok(mount.position.y <= positionAmplitude + baseLift + oscillationAmplitude + 1e-9);
  }
});

test('DynamicMotion: zero / string / null / undefined dt are no-ops', () => {
  const mount = new THREE.Object3D();
  const dm = new DynamicMotion(mount, { getVisiblePoseKey: () => POSE_KEYS.CELEBRATING });
  dm.update(0.25);
  const snap = [mount.rotation.y, mount.scale.y, mount.position.y, dm._elapsedSec];
  for (const dt of ['0.5', null, undefined, {}, [], true]) {
    dm.update(dt);
    assert.deepEqual([mount.rotation.y, mount.scale.y, mount.position.y, dm._elapsedSec], snap);
  }
  dm.update(0);
  assert.deepEqual([mount.rotation.y, mount.scale.y, mount.position.y, dm._elapsedSec], snap);
});

test('DynamicMotion: disabling breathing restores base scale/position; rotation toggle restores base rotation', () => {
  const mount = new THREE.Object3D();
  mount.rotation.y = 0.3;
  const dm = new DynamicMotion(mount, { getVisiblePoseKey: () => 'idle' });
  dm.update(0.9);
  assert.notEqual(mount.rotation.y, 0.3);
  dm.setRotationEnabled(false);
  assert.equal(mount.rotation.y, 0.3);
  assert.equal(dm.isRotationEnabled(), false);
  dm.setRotationEnabled(false);
  assert.equal(mount.rotation.y, 0.3);

  dm.setBreathingEnabled(false);
  dm.update(0.1);
  assert.equal(mount.scale.y, 1);
  assert.equal(mount.position.y, 0);
  assert.equal(mount.rotation.y, 0.3, 'rotation stays frozen while disabled');
  dm.setBreathingEnabled(true);
  dm.setHoverEnabled(false);
  assert.equal(dm.isHoverEnabled(), false);
  dm.update(0.1);
  finiteTransform(mount, 're-enabled');
});

test('DynamicMotion: unknown / prototype-like pose keys never enable hover lift', () => {
  for (const key of ['__proto__', 'constructor', 'toString', undefined, null, '']) {
    const mount = new THREE.Object3D();
    const dm = new DynamicMotion(mount, { getVisiblePoseKey: () => key });
    dm.setBreathingEnabled(false);
    dm.update(0.5);
    assert.equal(mount.position.y, 0, 'pose key ' + String(key));
  }
});

// ---------------------------------------------------------------- EyeTracking

test('EyeTracking: hostile coordinates / zero viewport / null nodes never throw and stay disabled', () => {
  withDocument(() => {
    const e = new EyeTracking({ width: 0, height: 0, viewport: { width: 0, height: 0 } });
    for (const v of [NaN, Infinity, -Infinity, 0, -1, null, undefined, '10']) {
      assert.doesNotThrow(() => e.update(v));
      assert.doesNotThrow(() => e.setSpritePlayer(v));
      assert.doesNotThrow(() => e.setEnabled(v));
    }
    assert.doesNotThrow(() => new EyeTracking(null));
    assert.equal(e.bind(null), undefined);
    assert.equal(e.unbind(), undefined);
    assert.equal(e.isEnabled(), false);
  });
});

// ---------------------------------------------------------------- IncenseGreeting

function makeIncense(appEl) {
  const scene = new THREE.Scene();
  const ig = new IncenseGreeting(scene, new THREE.Object3D(), new THREE.PerspectiveCamera(), {
    fxContainer: appEl
  });
  return { ig, scene };
}

test('IncenseGreeting: repeated daily trigger never stacks lotus nodes and drains cleanly', () => {
  withDocument(({ appEl }) => {
    const { ig } = makeIncense(appEl);
    for (let i = 0; i < 6; i++) {
      ig.triggerDailyIncenseComplete();
      ig.update(0.05);
      const lotusCount = ig._fxRoot.children.filter((c) => c !== ig._domLotus && !ig._domParticles.some((p) => p.el === c)).length;
      assert.equal(lotusCount, 0, 'no orphan lotus');
      assert.equal(ig._fxRoot.children.length, ig._domParticles.length + 1);
    }
    for (let i = 0; i < 1500; i++) ig.update(0.016);
    assert.equal(ig._fxRoot.children.length, 0);
    assert.equal(ig._domParticles.length, 0);
    assert.equal(ig._domLotus, null);
    assert.equal(ig._domSmokePlaying, false);
    assert.equal(ig._domLotusPlaying, false);
  });
});

test('IncenseGreeting: legacy aliases route to the DOM overlay path', () => {
  withDocument(({ appEl }) => {
    const { ig } = makeIncense(appEl);
    ig.playLotusBloom(null);
    assert.ok(ig._domLotus);
    assert.equal(ig._lotusSprite, null, '3D lotus path not used');
    ig.triggerIncenseGreeting(undefined);
    assert.equal(ig._fxRoot.children.filter((c) => c === ig._domLotus).length, 1);
    ig.playGoldenParticles();
    assert.equal(ig._domSmokePlaying, true);
  });
});

test('IncenseGreeting: birth with null slot still reports planted; replacing a birth drops the stale callback', () => {
  withDocument(({ appEl }) => {
    const { ig } = makeIncense(appEl);
    let planted = 0;
    ig.playBirthAt(null, { onPlanted: () => { planted += 1; } });
    assert.equal(planted, 1);
    assert.equal(ig._birthLotus, null);

    let first = 0;
    let second = 0;
    ig.playBirthAt({ leftPct: 10, bottomPct: 10 }, { onPlanted: () => { first += 1; } });
    const firstLotus = ig._birthLotus;
    ig.playBirthAt({ leftPct: 30, bottomPct: 10 }, { onPlanted: () => { second += 1; } });
    assert.equal(firstLotus.isConnected, false, 'previous birth lotus removed');
    ig.update(5);
    assert.equal(first, 0);
    assert.equal(second, 1);
    assert.equal(ig._birthPlaying, false);
    ig.update(5);
    assert.equal(second, 1, 'planted callback fires once');
    ig.playBirthAt({ leftPct: 30, bottomPct: 10 });
    assert.doesNotThrow(() => ig.update(5));
  });
});

test('IncenseGreeting: huge finite dt fast-forwards and drains without NaN particle state', () => {
  withDocument(({ appEl }) => {
    const { ig } = makeIncense(appEl);
    ig._smokePlaying = true;
    ig.update(0.5);
    assert.ok(ig._activeParticles.length > 0);
    ig.triggerDailyIncenseComplete();
    ig.update(1e6);
    for (const p of ig._particlePool) {
      assert.ok(Number.isFinite(p.sprite.position.x));
      assert.ok(Number.isFinite(p.sprite.scale.x));
      assert.ok(Number.isFinite(p.life));
    }
    for (let i = 0; i < 800; i++) ig.update(0.016);
    assert.equal(ig._activeParticles.length, 0);
    assert.equal(ig._smokePlaying, false);
    assert.equal(ig._domParticles.length, 0);
    assert.equal(ig._domSmokePlaying, false);
    assert.ok(ig._particlePool.length <= INCENSE_GREETING_CONFIG.particles.count);
  });
});

test('IncenseGreeting: falls back to #app then body when no fxContainer given', () => {
  withDocument(({ appEl, body }) => {
    const a = new IncenseGreeting(new THREE.Scene(), new THREE.Object3D(), new THREE.PerspectiveCamera());
    assert.equal(a._fxContainer, appEl);
    const prevGet = globalThis.document.getElementById;
    globalThis.document.getElementById = () => null;
    try {
      const b = new IncenseGreeting(new THREE.Scene(), new THREE.Object3D(), new THREE.PerspectiveCamera());
      assert.equal(b._fxContainer, body);
    } finally {
      globalThis.document.getElementById = prevGet;
    }
  });
});

test('IncenseGreeting: lotus DOM src falls back to texture path before init', () => {
  withDocument(({ appEl }) => {
    const { ig } = makeIncense(appEl);
    assert.equal(ig.getLotusDomSrc(), '/textures/lotus.png');
  });
});

test('IncenseGreeting: deprecated debug button without controller warns and returns null; with controller delays trigger', () => {
  withDocument(({ appEl }) => {
    const { ig } = makeIncense(appEl);
    const prevWarn = console.warn;
    console.warn = () => {};
    try {
      assert.equal(ig.createDebugButton(null), null);
    } finally {
      console.warn = prevWarn;
    }
    const calls = [];
    const prevST = globalThis.window;
    const timers = [];
    globalThis.window = { setTimeout: (fn, ms) => { timers.push([fn, ms]); return 1; } };
    try {
      assert.equal(ig.createDebugButton(null, { playEmotion: (k) => calls.push(k) }), null);
    } finally {
      globalThis.window = prevST;
    }
    assert.deepEqual(calls, ['idle']);
    assert.equal(timers.length, 1);
    assert.equal(timers[0][1], 560);
    timers[0][0]();
    assert.deepEqual(calls, ['idle', 'incenseComplete']);
  });
});

// ---------------------------------------------------------------- LightProgression

test('LightProgression: warmth / focus / breath helpers clamp hostile inputs', () => {
  const cold = arrivalBackdropForWarmth(0);
  const warm = arrivalBackdropForWarmth(1);
  for (const t of [NaN, Infinity, -Infinity, undefined, null, 'x']) {
    assert.equal(arrivalBackdropForWarmth(t), cold, 'warmth ' + String(t));
  }
  assert.equal(arrivalBackdropForWarmth(-5), cold);
  assert.equal(arrivalBackdropForWarmth(5), warm);
  assert.match(arrivalBackdropForWarmth(0.5), /rgb\(237,229,213\)/);

  for (const f of [NaN, null, undefined, 'x', {}, -1, -Infinity]) {
    assert.equal(rimBaseOpacity(f), 0, 'focus ' + String(f));
  }
  assert.equal(rimBaseOpacity(Infinity), 0.7);
  assert.equal(rimBaseOpacity(10), 0.7);

  for (const layer of ['yin', '__proto__', 'constructor', undefined, null]) {
    assert.equal(dollyScaleForLayer(layer, true), dollyScaleForLayer('yin', true));
    assert.equal(dollyScaleForLayer(layer, false), 1);
  }

  for (const e of [Infinity, -Infinity, NaN]) {
    const v = rimOpacityWithBreath(0.5, e);
    assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
  }
  assert.equal(rimOpacityWithBreath(NaN, 1), 0);
  assert.equal(rimOpacityWithBreath(-1, 1), 0);
  assert.ok(rimOpacityWithBreath(5, 1) <= 1);
});

test('LightProgression: huge finite delta keeps rim opacity numeric; repeated recover keeps one timer; dispose is idempotent', () => {
  withDocument(({ appEl }) => {
    const lp = new LightProgression({ appEl });
    lp.updateFocusGlow(0.6, 1e308);
    assert.ok(!String(lp._rimGlow.style.opacity).includes('NaN'));
    lp.updateFocusGlow(0.6, 1e308);
    lp.updateFocusGlow(0.6, 0.016);
    const op = Number(lp._rimGlow.style.opacity);
    assert.ok(Number.isFinite(op) && op >= 0 && op <= 1);
    assert.ok(!String(lp._rimGlow.style.transform).includes('NaN'));

    lp.playRecoverDisturbance();
    const t1 = lp._recoverTimer;
    lp.playRecoverDisturbance();
    assert.notEqual(lp._recoverTimer, null);
    globalThis.clearTimeout(t1);
    lp.dispose();
    assert.equal(lp._recoverTimer, null);
    assert.doesNotThrow(() => lp.dispose());
    assert.equal(lp._backdrop, null);
    assert.equal(lp._rimGlow, null);
  });
});

test('LightProgression: arrival lifecycle repeats without stacking nodes; null sprite overlay tolerated', () => {
  withDocument(({ appEl }) => {
    const lp = new LightProgression({ appEl, getSpriteOverlay: () => null });
    for (let i = 0; i < 3; i++) {
      lp.beginArrival();
      lp.onNoticeSelected();
      lp.beginBreath();
      lp.beginBreath();
      lp.endBreath({ releaseDolly: false });
      lp.onChooseConfirmed();
      lp.clearArrivalAtmosphere({ animate: true, durationMs: NaN });
      lp.releaseDolly();
      lp.clearArrivalEffects();
    }
    assert.equal(appEl.children.filter((c) => c === lp._backdrop).length, 1);
    assert.equal(lp._breathActive, false);
    assert.equal(lp._backdrop.style.opacity, '0');
    lp.dispose();
  });
});

test('LightProgression: missing appEl fails loudly at construction (caller contract)', () => {
  withDocument(() => {
    assert.throws(() => new LightProgression({ appEl: null }), TypeError);
  });
});

// ---------------------------------------------------------------- MeditationCushion

test('createMeditationCushion: returns independent static groups with finite placement for hostile Y', () => {
  const groups = [];
  for (const y of [-5, 0, 1e6, -Infinity, '0.5', null, {}, [], true]) {
    const g = createMeditationCushion(y);
    assert.equal(g.name, 'meditation-cushion');
    assert.equal(g.children.length, 2);
    for (const c of g.children) assert.ok(Number.isFinite(c.position.y), 'y=' + String(y));
    groups.push(g);
  }
  const a = createMeditationCushion();
  const b = createMeditationCushion();
  assert.notEqual(a, b);
  assert.notEqual(a.children[0].geometry, b.children[0].geometry);
  assert.notEqual(a.children[0].material, b.children[0].material);
  const { bodyHeight, rimHeight } = MEDITATION_CUSHION_CONFIG;
  assert.equal(a.children[0].position.y, 0.15 - bodyHeight / 2);
  assert.equal(a.children[1].position.y, 0.15 - rimHeight / 2 - 0.004);
  assert.equal(a.children[0].receiveShadow, true);
  assert.equal(a.children[0].castShadow, false);
  // string '0.5' is non-finite for Number.isFinite -> default
  assert.equal(groups[4].children[0].position.y, a.children[0].position.y);
  assert.equal(groups[0].children[0].position.y, -5 - bodyHeight / 2);
});

// ---------------------------------------------------------------- boot-scene-anim

test('boot-scene-anim: each state is fresh and isolated; occupancy starts at idle baseline', () => {
  const a = createBootSceneAnimState();
  const b = createBootSceneAnimState();
  assert.notEqual(a, b);
  assert.notEqual(a.sceneAnimationDispatch, b.sceneAnimationDispatch);
  a.sceneAnimationDispatch.lastPlay = { event: 'x', emotionKey: 'y', reason: 'z' };
  a.spriteOccupancy = 'other';
  assert.equal(b.sceneAnimationDispatch.lastPlay, null);
  assert.equal(b.spriteOccupancy, SPRITE_OCCUPANCY.IDLE_BASELINE);
});

test('boot-scene-anim: banner constructor failure propagates without corrupting state; remount replaces instance', () => {
  const state = createBootSceneAnimState();
  class Boom {
    constructor() {
      throw new Error('banner boom');
    }
  }
  assert.throws(() => mountInAppReminderBanner(state, {}, {}, { BannerUI: Boom }), /banner boom/);
  assert.equal(state.inAppReminderBannerUI, null);

  class Ok {
    constructor(root, handlers) {
      this.root = root;
      this.handlers = handlers;
    }
  }
  const first = mountInAppReminderBanner(state, { id: 'o' }, { onDismiss() {} }, { BannerUI: Ok });
  assert.equal(state.inAppReminderBannerUI, first);
  const second = mountInAppReminderBanner(state, { id: 'o2' }, {}, { BannerUI: Ok });
  assert.equal(state.inAppReminderBannerUI, second);
  assert.notEqual(first, second);
  assert.throws(() => mountInAppReminderBanner(null, {}, {}, { BannerUI: Ok }), TypeError);
});
