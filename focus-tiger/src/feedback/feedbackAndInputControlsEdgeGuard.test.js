/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for src/feedback/{Ambience,FocusVisualizer,TransitionFX}.js
// and src/input/{FocusInput,PointerInteraction,UIControls}.js.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { Ambience } from './Ambience.js';
import { FocusVisualizer } from './FocusVisualizer.js';
import { TransitionFX } from './TransitionFX.js';
import { COLORS } from '../utils/Constants.js';
import { FocusInput } from '../input/FocusInput.js';
import {
  POINTER_INTERACTION_CONFIG,
  PointerInteraction
} from '../input/PointerInteraction.js';
import { UIControls } from '../input/UIControls.js';
import { t, setLocale, getLocale } from '../locales/i18n.js';

function createMockButton() {
  const listeners = new Set();
  return {
    textContent: '',
    addEventListener(type, fn) {
      if (type === 'click') listeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === 'click') listeners.delete(fn);
    },
    click() {
      for (const fn of [...listeners]) fn();
    },
    listenerCount() {
      return listeners.size;
    }
  };
}

async function withFakeTimers(fn) {
  const scheduled = [];
  const prevSet = globalThis.setTimeout;
  const prevClear = globalThis.clearTimeout;
  globalThis.setTimeout = (callback, delay) => {
    const id = { callback, delay, cleared: false };
    scheduled.push(id);
    return id;
  };
  globalThis.clearTimeout = (id) => {
    if (id && typeof id === 'object') id.cleared = true;
  };
  try {
    return await fn(scheduled);
  } finally {
    globalThis.setTimeout = prevSet;
    globalThis.clearTimeout = prevClear;
  }
}

async function withWindow(fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const prev = globalThis.window;
  const listeners = new Map();
  globalThis.window = {
    addEventListener(type, f) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(f);
    },
    removeEventListener(type, f) {
      listeners.get(type)?.delete(f);
    },
    count(type) {
      return listeners.get(type)?.size ?? 0;
    },
    fire(type, event) {
      for (const f of [...(listeners.get(type) ?? [])]) f(event);
    }
  };
  try {
    return await fn(globalThis.window);
  } finally {
    if (had) globalThis.window = prev;
    else delete globalThis.window;
  }
}

function createMockCanvas() {
  const listeners = new Map();
  return {
    addEventListener(type, f) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(f);
    },
    removeEventListener(type, f) {
      listeners.get(type)?.delete(f);
    },
    count(type) {
      return listeners.get(type)?.size ?? 0;
    },
    fire(type, event) {
      for (const f of [...(listeners.get(type) ?? [])]) f(event);
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 800, height: 600 };
    }
  };
}

function createPointerRig({ emotionKey = 'smiling', playEmotion, onIdleNearStill } = {}) {
  const canvas = createMockCanvas();
  const root = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1));
  const camera = new THREE.PerspectiveCamera(50, 800 / 600, 0.1, 100);
  camera.position.set(0, 1, 5);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  const played = [];
  const interaction = new PointerInteraction({
    canvas,
    camera,
    poseManager: {
      getVisibleRoot: () => root,
      getVisiblePoseKey: () => null
    },
    emotionController: {
      getCurrentEmotionKey: () => emotionKey,
      playEmotion(key, options) {
        played.push({ key, options });
        playEmotion?.(key, options);
      }
    },
    onIdleNearStill
  });
  return { canvas, interaction, played };
}

function seedVisualizer(fv, scene) {
  const positions = new Float32Array(200 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  fv._positions = positions;
  for (let i = 0; i < 200; i++) {
    fv._velocities.push(new THREE.Vector3());
    fv._lifetimes.push(0);
    fv._maxLifetimes.push(1);
  }
  fv.points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 0.12, transparent: true, opacity: 0.6 })
  );
  scene.add(fv.points);
}

describe('Ambience edge guards', () => {
  it('setup installs an exponential fog with the ambience colour and repeat setup replaces it', () => {
    const scene = new THREE.Scene();
    const ambience = new Ambience(scene);
    ambience.setup();
    assert.ok(scene.fog instanceof THREE.FogExp2);
    assert.equal(scene.fog.density, 0.035);
    assert.equal(scene.fog.color.getHex(), new THREE.Color(COLORS.ambienceFog).getHex());
    const first = scene.fog;
    ambience.setup();
    assert.ok(scene.fog instanceof THREE.FogExp2);
    assert.notEqual(scene.fog, first);
    assert.equal(scene.children.length, 0);
  });

  it('setup without a scene fails loudly instead of silently skipping', () => {
    for (const scene of [null, undefined]) {
      assert.throws(() => new Ambience(scene).setup(), TypeError);
    }
  });

  it('setup does not touch focus-dependent scene state', () => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x123456);
    new Ambience(scene).setup();
    assert.equal(scene.background.getHex(), 0x123456);
  });
});

describe('FocusVisualizer edge guards', () => {
  it('init without a composer scene is a no-op and update stays inert', async () => {
    for (const pp of [null, undefined, {}, { passes: [] }, { passes: [{}] }]) {
      const fv = new FocusVisualizer(pp);
      await fv.init(new THREE.Object3D());
      assert.equal(fv.points, null);
      assert.doesNotThrow(() => fv.update(0.9));
      fv.dispose();
    }
  });

  it('init adds exactly one Points node and re-init does not stack nodes', async () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    const mount = new THREE.Object3D();
    await fv.init(mount);
    assert.equal(scene.children.length, 1);
    const first = fv.points;
    await fv.init(mount);
    assert.equal(scene.children.length, 1);
    assert.notEqual(fv.points, first);
    assert.equal(fv._velocities.length, 200);
    fv.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('overlapping init calls leave a single Points node', async () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    const mount = new THREE.Object3D();
    const a = fv.init(mount);
    const b = fv.init(mount);
    await Promise.all([a, b]);
    assert.equal(scene.children.length, 1);
    fv.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('dispose during a pending init prevents a late node from being added', async () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    const pending = fv.init(new THREE.Object3D());
    fv.dispose();
    await pending;
    assert.equal(scene.children.length, 0);
    assert.equal(fv.points, null);
  });

  it('dispose is idempotent and update after dispose is a no-op', async () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    fv.dispose();
    await fv.init(new THREE.Object3D());
    fv.dispose();
    fv.dispose();
    assert.equal(fv.points, null);
    assert.equal(scene.children.length, 0);
    assert.doesNotThrow(() => fv.update(1));
  });

  it('update ignores a missing mount node and non-finite levels never poison material values', () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    seedVisualizer(fv, scene);
    fv.mountNode = null;
    fv.update(1);
    assert.equal(fv._activeCount, 0);

    fv.mountNode = new THREE.Object3D();
    for (const level of [NaN, Infinity, -Infinity, undefined, 'abc', null]) {
      fv.update(level);
      assert.equal(fv._focusLevel, level === null ? 0 : fv._focusLevel);
      assert.ok(Number.isFinite(fv.points.material.opacity));
      assert.ok(Number.isFinite(fv.points.material.size));
      assert.ok(fv._activeCount >= 0 && fv._activeCount <= 200);
    }
    fv.dispose();
  });

  it('particle count grows with level, clamps above 1 and drops back to zero below 0.3', () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    seedVisualizer(fv, scene);
    fv.mountNode = new THREE.Object3D();

    fv.update(0.29);
    assert.equal(fv._activeCount, 0);
    assert.equal(fv.points.visible, false);

    fv.update(0.5);
    const mid = fv._activeCount;
    assert.ok(mid > 0 && mid < 200);

    fv.update(1);
    assert.equal(fv._activeCount, 200);
    fv.update(50);
    assert.equal(fv._activeCount, 200);
    assert.equal(fv._focusLevel, 1);
    assert.ok(fv.points.material.opacity <= 1);

    fv.update(-3);
    assert.equal(fv._activeCount, 0);
    assert.equal(fv._focusLevel, 0);
    for (let i = 0; i < 200; i++) {
      assert.ok(Number.isFinite(fv._positions[i * 3 + 1]));
    }
    fv.dispose();
  });

  it('particles follow the mount node world position', () => {
    const scene = new THREE.Scene();
    const fv = new FocusVisualizer({ passes: [{ scene }] });
    seedVisualizer(fv, scene);
    const parent = new THREE.Object3D();
    parent.position.set(2, 3, 4);
    const mount = new THREE.Object3D();
    parent.add(mount);
    fv.mountNode = mount;
    fv.update(0.8);
    assert.deepEqual(fv.points.position.toArray(), [2, 3, 4]);
    fv.dispose();
  });
});

describe('TransitionFX edge guards', () => {
  it('setTigerPosition ignores null and non-finite coordinates', () => {
    const fx = new TransitionFX(new THREE.Scene());
    fx.setTigerPosition(new THREE.Vector3(1, 2, 3));
    for (const bad of [null, undefined, {}, { x: NaN, y: 0, z: 0 }, { x: 0, y: Infinity, z: 0 }, { x: 0, y: 0, z: 'a' }]) {
      fx.setTigerPosition(bad);
      assert.deepEqual(fx._tigerPosition.toArray(), [1, 2, 3]);
    }
    fx.playCelebrateBurst();
    assert.deepEqual(fx._activeBursts[0].mesh.position.toArray(), [1, 2.15, 3]);
    fx.dispose();
  });

  it('repeated celebrate bursts are independent and all cleaned up', () => {
    const scene = new THREE.Scene();
    const fx = new TransitionFX(scene);
    for (let i = 0; i < 5; i++) fx.playCelebrateBurst();
    assert.equal(scene.children.length, 5);
    assert.equal(fx._activeBursts.length, 5);
    fx.update(0.75);
    assert.equal(fx._activeBursts.length, 5);
    for (const burst of fx._activeBursts) {
      assert.ok(burst.mesh.scale.x > 1);
      assert.ok(burst.mesh.material.opacity < 0.85);
    }
    fx.update(0.75);
    assert.equal(fx._activeBursts.length, 0);
    assert.equal(scene.children.length, 0);
  });

  it('zero, negative and non-finite deltas never advance or corrupt a burst', () => {
    const scene = new THREE.Scene();
    const fx = new TransitionFX(scene);
    fx.playCelebrateBurst();
    for (const dt of [0, -0.5, NaN, Infinity, -Infinity, undefined, null, '1']) {
      fx.update(dt);
    }
    assert.equal(fx._activeBursts[0].age, 0);
    assert.equal(fx._activeBursts[0].mesh.scale.x, 1);
    assert.equal(scene.children.length, 1);
    fx.dispose();
  });

  it('dispose clears every burst, is idempotent, and tolerates a missing scene', () => {
    const scene = new THREE.Scene();
    const fx = new TransitionFX(scene);
    fx.dispose();
    fx.playCelebrateBurst();
    fx.playCelebrateBurst();
    fx.dispose();
    fx.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(fx._activeBursts.length, 0);
    fx.playCelebrateBurst();
    assert.equal(scene.children.length, 1);
    fx.update(2);
    assert.equal(scene.children.length, 0);

    const orphan = new TransitionFX(null);
    orphan._activeBursts.push({
      mesh: new THREE.Mesh(new THREE.RingGeometry(0.1, 0.2, 8), new THREE.MeshBasicMaterial()),
      age: 0,
      duration: 1.5
    });
    assert.doesNotThrow(() => orphan.dispose());
    assert.equal(orphan._activeBursts.length, 0);
  });
});

describe('FocusInput edge guards', () => {
  it('binding a missing button throws after releasing the previous binding', () => {
    const fi = new FocusInput(() => {}, () => {});
    const btn = createMockButton();
    fi.bindManualButton(btn);
    assert.equal(btn.listenerCount(), 1);
    for (const missing of [null, undefined]) {
      assert.throws(() => fi.bindManualButton(missing), TypeError);
      assert.equal(btn.listenerCount(), 0);
      assert.equal(fi._button, missing);
      fi.bindManualButton(btn);
    }
    fi.unbind();
  });

  it('rebinding to another button moves the listener and unbind is idempotent', () => {
    let starts = 0;
    const fi = new FocusInput(() => {
      starts += 1;
    }, () => {});
    const a = createMockButton();
    const b = createMockButton();
    fi.bindManualButton(a);
    fi.bindManualButton(b);
    assert.equal(a.listenerCount(), 0);
    assert.equal(b.listenerCount(), 1);
    a.click();
    assert.equal(starts, 0);
    b.click();
    assert.equal(starts, 1);
    fi.unbind();
    fi.unbind();
    assert.equal(b.listenerCount(), 0);
    assert.equal(fi._button, null);
  });

  it('Sit / Rise toggles follow callback return values, including deferred and cancelled', () => {
    let startResult;
    let stopResult;
    const fi = new FocusInput(() => startResult, () => stopResult);
    const btn = createMockButton();
    fi.bindManualButton(btn);
    const startLabel = t('BTN_FOCUS_START');
    const stopLabel = t('BTN_FOCUS_STOP');
    assert.equal(btn.textContent, startLabel);

    startResult = false;
    btn.click();
    assert.equal(fi._focusing, false);
    assert.equal(btn.textContent, startLabel);

    startResult = undefined;
    btn.click();
    assert.equal(fi._focusing, true);
    assert.equal(btn.textContent, stopLabel);

    stopResult = false;
    btn.click();
    assert.equal(fi._focusing, true);
    assert.equal(btn.textContent, stopLabel);
    assert.equal(fi.requestRise(), false);
    assert.equal(fi._focusing, true);

    stopResult = undefined;
    assert.equal(fi.requestRise(), true);
    assert.equal(fi._focusing, false);
    assert.equal(btn.textContent, startLabel);
    assert.equal(fi.requestRise(), false);
    fi.unbind();
  });

  it('a throwing Sit / Rise callback leaves the button state unchanged and surfaces the error', () => {
    const fi = new FocusInput(
      () => {
        throw new Error('start boom');
      },
      () => {
        throw new Error('stop boom');
      }
    );
    const btn = createMockButton();
    fi.bindManualButton(btn);
    assert.throws(() => btn.click(), /start boom/);
    assert.equal(fi._focusing, false);
    assert.equal(btn.textContent, t('BTN_FOCUS_START'));

    fi.beginFocusing();
    assert.equal(btn.textContent, t('BTN_FOCUS_STOP'));
    assert.throws(() => btn.click(), /stop boom/);
    assert.equal(fi._focusing, true);
    assert.throws(() => fi.requestRise(), /stop boom/);
    assert.equal(fi._focusing, true);
    fi.unbind();
  });

  it('beginFocusing / resetButton tolerate missing buttons and requestRise works while unbound', () => {
    let stops = 0;
    const fi = new FocusInput(() => {}, () => {
      stops += 1;
    });
    assert.doesNotThrow(() => fi.beginFocusing());
    assert.doesNotThrow(() => fi.resetButton(null));
    fi.beginFocusing(null);
    assert.equal(fi.requestRise(), true);
    assert.equal(stops, 1);
    assert.equal(fi._focusing, false);
  });

  it('locale changes refresh the bound label and stop after unbind', () => {
    const before = getLocale();
    const fi = new FocusInput(() => {}, () => {});
    const btn = createMockButton();
    try {
      fi.bindManualButton(btn);
      btn.textContent = 'stale';
      setLocale(before === 'ja' ? 'en' : 'ja');
      assert.equal(btn.textContent, t('BTN_FOCUS_START'));
      fi.unbind();
      btn.textContent = 'after-unbind';
      setLocale(before);
      assert.equal(btn.textContent, 'after-unbind');
    } finally {
      setLocale(before);
      fi.unbind();
    }
  });

  it('reserved pomodoro / sensor hooks are safe no-ops', () => {
    const fi = new FocusInput(() => {}, () => {});
    assert.equal(fi.bindPomodoroTimer(), undefined);
    assert.equal(fi.bindSensor(), undefined);
  });
});

describe('PointerInteraction edge guards', () => {
  it('bind is idempotent and dispose removes every listener', async () => {
    await withWindow(async (win) => {
      await withFakeTimers(async () => {
        const { canvas, interaction } = createPointerRig();
        interaction.bind();
        interaction.bind();
        interaction.bind();
        assert.equal(canvas.count('pointermove'), 1);
        assert.equal(canvas.count('pointerdown'), 1);
        assert.equal(canvas.count('pointerleave'), 1);
        assert.equal(win.count('pointerup'), 1);
        assert.equal(win.count('pointercancel'), 1);
        interaction.dispose();
        interaction.dispose();
        assert.equal(canvas.count('pointermove'), 0);
        assert.equal(canvas.count('pointerdown'), 0);
        assert.equal(canvas.count('pointerleave'), 0);
        assert.equal(win.count('pointerup'), 0);
        assert.equal(win.count('pointercancel'), 0);
        interaction.bind();
        assert.equal(canvas.count('pointermove'), 1);
        assert.equal(interaction._disposed, false);
        interaction.dispose();
      });
    });
  });

  it('bind / dispose without a canvas throw TypeError', async () => {
    await withWindow(async () => {
      const interaction = new PointerInteraction({
        canvas: null,
        camera: {},
        poseManager: {},
        emotionController: {}
      });
      assert.throws(() => interaction.bind(), TypeError);
      assert.throws(() => interaction.dispose(), TypeError);
    });
  });

  it('NaN pointer coordinates do not throw and the next valid move recovers travel tracking', async () => {
    await withWindow(async () => {
      await withFakeTimers(async () => {
        const { canvas, interaction, played } = createPointerRig();
        interaction.bind();
        const rect = interaction.updateTigerScreenRect();
        assert.ok(rect && rect.w > 0 && rect.h > 0);
        const hx = rect.cx;
        const hy = rect.top + rect.h * 0.2;
        canvas.fire('pointerdown', { button: 0, pointerType: 'mouse', clientX: hx, clientY: hy });
        assert.equal(interaction._pointerDown, true);
        assert.doesNotThrow(() => canvas.fire('pointermove', { clientX: NaN, clientY: NaN }));
        assert.ok(Number.isNaN(interaction._travelPx));
        canvas.fire('pointermove', { clientX: hx + 1, clientY: hy });
        assert.equal(interaction._travelPx, 1);
        assert.equal(interaction._petFired, false);
        assert.ok(Number.isFinite(interaction._stillAnchor.x));
        canvas.fire('pointermove', { clientX: hx + POINTER_INTERACTION_CONFIG.petMinTravelPx + 5, clientY: hy });
        assert.equal(played.filter((p) => p.key === 'petHead').length, 1);
        interaction.dispose();
      });
    });
  });

  it('a null pointer event throws but pointerup has already cleared the pressed state', async () => {
    await withWindow(async (win) => {
      await withFakeTimers(async () => {
        const { canvas, interaction } = createPointerRig();
        interaction.bind();
        assert.throws(() => canvas.fire('pointerdown', undefined), TypeError);
        assert.equal(interaction._pointerDown, false);
        const rect = interaction.updateTigerScreenRect();
        canvas.fire('pointerdown', {
          button: 0,
          pointerType: 'mouse',
          clientX: rect.cx,
          clientY: rect.top + rect.h * 0.2
        });
        assert.equal(interaction._pointerDown, true);
        assert.throws(() => win.fire('pointerup', undefined), TypeError);
        assert.equal(interaction._pointerDown, false);
        interaction.dispose();
      });
    });
  });

  it('non-primary mouse buttons are ignored on pointerdown', async () => {
    await withWindow(async () => {
      await withFakeTimers(async () => {
        const { canvas, interaction } = createPointerRig();
        interaction.bind();
        const rect = interaction.updateTigerScreenRect();
        canvas.fire('pointerdown', { button: 2, pointerType: 'mouse', clientX: rect.cx, clientY: rect.cy });
        assert.equal(interaction._pointerDown, false);
        canvas.fire('pointerdown', { button: 0, pointerType: 'touch', clientX: rect.cx, clientY: rect.cy });
        assert.equal(interaction._pointerDown, true);
        canvas.fire('pointerleave', {});
        assert.equal(interaction._isNear, false);
        interaction.dispose();
      });
    });
  });

  it('pointercancel and pointerleave reset gesture state and clear the still timer', async () => {
    await withWindow(async (win) => {
      await withFakeTimers(async (scheduled) => {
        const { canvas, interaction } = createPointerRig();
        interaction.bind();
        const rect = interaction.updateTigerScreenRect();
        canvas.fire('pointermove', { clientX: rect.cx, clientY: rect.cy });
        assert.equal(interaction._isNear, true);
        assert.ok(scheduled.some((s) => !s.cleared));
        canvas.fire('pointerdown', { button: 0, pointerType: 'mouse', clientX: rect.cx, clientY: rect.top + 5 });
        win.fire('pointercancel', {});
        assert.equal(interaction._pointerDown, false);
        assert.equal(interaction._downInHead, false);
        canvas.fire('pointerleave', {});
        assert.equal(interaction._isNear, false);
        assert.equal(interaction._stillTimer, null);
        assert.ok(scheduled.every((s) => s.cleared));
        interaction.dispose();
      });
    });
  });

  it('a zero-size or missing tiger root yields no rect and moves are ignored', async () => {
    await withWindow(async () => {
      await withFakeTimers(async () => {
        const { canvas, interaction, played } = createPointerRig();
        interaction.poseManager = { getVisibleRoot: () => null, getActiveRoot: () => null };
        assert.equal(interaction.updateTigerScreenRect(), null);
        interaction.bind();
        assert.doesNotThrow(() => canvas.fire('pointermove', { clientX: 10, clientY: 10 }));
        assert.doesNotThrow(() => canvas.fire('pointerdown', { button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 }));
        assert.equal(interaction._pointerDown, false);
        assert.equal(played.length, 0);
        interaction.dispose();
      });
    });
  });

  it('degenerate canvas dimensions produce a non-finite rect without throwing', async () => {
    await withWindow(async () => {
      await withFakeTimers(async () => {
        const { canvas, interaction } = createPointerRig();
        canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: NaN, height: 0 });
        const rect = interaction.updateTigerScreenRect();
        assert.ok(rect);
        assert.ok(Number.isNaN(rect.w));
        interaction.bind();
        assert.doesNotThrow(() => canvas.fire('pointermove', { clientX: 100, clientY: 100 }));
        interaction.dispose();
      });
    });
  });

  it('dispose clears a pending still timer so no emotion fires afterwards', async () => {
    await withWindow(async () => {
      await withFakeTimers(async (scheduled) => {
        const { canvas, interaction, played } = createPointerRig();
        interaction.bind();
        const rect = interaction.updateTigerScreenRect();
        canvas.fire('pointermove', { clientX: rect.cx, clientY: rect.cy });
        const pending = scheduled.filter((s) => !s.cleared);
        assert.ok(pending.length >= 1);
        interaction.dispose();
        assert.ok(scheduled.every((s) => s.cleared));
        for (const s of pending) s.callback();
        assert.equal(played.length, 0);
      });
    });
  });
});

describe('UIControls edge guards', () => {
  async function withDocument(doc, fn) {
    const had = Object.prototype.hasOwnProperty.call(globalThis, 'document');
    const prev = globalThis.document;
    if (doc === undefined) delete globalThis.document;
    else globalThis.document = doc;
    try {
      return await fn();
    } finally {
      if (had) globalThis.document = prev;
      else delete globalThis.document;
    }
  }

  it('bindAll is a no-op when #btn-focus is missing', async () => {
    await withDocument({ getElementById: () => null }, () => {
      let binds = 0;
      new UIControls({ bindManualButton: () => { binds += 1; } }).bindAll();
      assert.equal(binds, 0);
      assert.doesNotThrow(() => new UIControls(null).bindAll());
    });
  });

  it('bindAll forwards the found button and repeated calls rely on FocusInput rebind idempotency', async () => {
    const btn = createMockButton();
    await withDocument({ getElementById: (id) => (id === 'btn-focus' ? btn : null) }, () => {
      let starts = 0;
      const fi = new FocusInput(() => {
        starts += 1;
      }, () => {});
      const controls = new UIControls(fi);
      controls.bindAll();
      controls.bindAll();
      controls.bindAll();
      assert.equal(btn.listenerCount(), 1);
      btn.click();
      assert.equal(starts, 1);
      fi.unbind();
      assert.equal(btn.listenerCount(), 0);
    });
  });

  it('bindAll without a document throws ReferenceError', async () => {
    await withDocument(undefined, () => {
      assert.throws(() => new UIControls({ bindManualButton() {} }).bindAll(), ReferenceError);
    });
  });

  it('bindAll surfaces a throwing bindManualButton', async () => {
    const btn = createMockButton();
    await withDocument({ getElementById: () => btn }, () => {
      assert.throws(
        () =>
          new UIControls({
            bindManualButton() {
              throw new Error('bind boom');
            }
          }).bindAll(),
        /bind boom/
      );
    });
  });
});
