/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for the six src/utils modules:
 * Storage.js, localDate.js, Easing.js, Loaders.js, Constants.js, configurePBRTextures.js.
 *
 * Loaders.js talks to three.js loaders that need DOM / Worker APIs, so the
 * loader prototypes are stubbed (no network, no DOM) and restored afterwards.
 * Storage keys used here are synthetic and never use the product key namespace.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

import { getStorage, setStorage } from './Storage.js';
import { getLocalDateKey } from './localDate.js';
import { easeOutQuad, easeInOutQuad, sineWave } from './Easing.js';
import * as Constants from './Constants.js';
import { configurePBRTextures } from './configurePBRTextures.js';

const KEY_A = 'utils-edge-guard.alpha';
const KEY_B = 'utils-edge-guard.beta';

const hadLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installStorage(impl) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: impl });
}

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: (k) => { map.delete(String(k)); }
  };
}

function restoreLocalStorage() {
  if (hadLocalStorage) Object.defineProperty(globalThis, 'localStorage', hadLocalStorage);
  else delete globalThis.localStorage;
}

function withTz(tz, fn) {
  const prev = process.env.TZ;
  process.env.TZ = tz;
  try { fn(); } finally {
    if (prev === undefined) delete process.env.TZ; else process.env.TZ = prev;
  }
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

describe('Storage.js additional edge guards', () => {
  afterEach(restoreLocalStorage);

  it('overwrites an existing key and keeps other keys untouched', () => {
    const mem = memoryStorage();
    installStorage(mem);
    assert.equal(setStorage(KEY_A, { v: 1 }), true);
    assert.equal(setStorage(KEY_B, [1, 2]), true);
    assert.equal(setStorage(KEY_A, { v: 2 }), true);
    assert.deepEqual(getStorage(KEY_A, null), { v: 2 });
    assert.deepEqual(getStorage(KEY_B, null), [1, 2]);
  });

  it('returns the caller fallback object by identity when the key is missing or corrupt', () => {
    const mem = memoryStorage();
    installStorage(mem);
    const fb = { defaults: true };
    assert.equal(getStorage(KEY_A, fb), fb);
    mem.map.set(KEY_A, '{broken');
    assert.equal(getStorage(KEY_A, fb), fb);
  });

  it('keeps prototype-named storage keys as ordinary keys', () => {
    const mem = memoryStorage();
    installStorage(mem);
    for (const k of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      assert.equal(setStorage(k, { key: k }), true);
      assert.deepEqual(getStorage(k, null), { key: k });
    }
    assert.equal({}.key, undefined);
    assert.equal(Object.getPrototypeOf({}), Object.prototype);
  });

  it('coerces object / boolean keys the same way localStorage does', () => {
    const mem = memoryStorage();
    installStorage(mem);
    assert.equal(setStorage({ toString: () => 'obj-key' }, 'o'), true);
    assert.equal(getStorage('obj-key', null), 'o');
    assert.equal(setStorage(false, 'b'), true);
    assert.equal(getStorage('false', null), 'b');
  });

  it('reads JSON primitives and whitespace-padded JSON', () => {
    const mem = memoryStorage();
    installStorage(mem);
    mem.map.set(KEY_A, '  {"a":1}  ');
    assert.deepEqual(getStorage(KEY_A, null), { a: 1 });
    mem.map.set(KEY_A, '"quoted"');
    assert.equal(getStorage(KEY_A, null), 'quoted');
    mem.map.set(KEY_A, 'false');
    assert.equal(getStorage(KEY_A, null), false);
    mem.map.set(KEY_A, '0');
    assert.equal(getStorage(KEY_A, 9), 0);
  });

  it('serializes values with toJSON and drops function / symbol object properties', () => {
    const mem = memoryStorage();
    installStorage(mem);
    assert.equal(setStorage(KEY_A, { toJSON: () => ({ compact: true }) }), true);
    assert.deepEqual(getStorage(KEY_A, null), { compact: true });
    assert.equal(setStorage(KEY_B, { keep: 1, fn: () => 1, sym: Symbol('s'), gone: undefined }), true);
    assert.deepEqual(getStorage(KEY_B, null), { keep: 1 });
  });

  it('a failed quota write leaves the previous stored value readable', () => {
    const mem = memoryStorage();
    installStorage(mem);
    assert.equal(setStorage(KEY_A, { before: true }), true);
    const original = mem.setItem;
    mem.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    assert.equal(setStorage(KEY_A, { after: true }), false);
    mem.setItem = original;
    assert.deepEqual(getStorage(KEY_A, null), { before: true });
  });

  it('does not throw when localStorage is a primitive or getItem returns a non-string', () => {
    installStorage(42);
    assert.equal(getStorage(KEY_A, 'fb'), 'fb');
    assert.equal(setStorage(KEY_A, 1), false);
    installStorage({ getItem: () => 123, setItem: () => {} });
    assert.equal(getStorage(KEY_A, 'fb'), 123, 'JSON.parse coerces a numeric raw value');
    installStorage({ getItem: () => { throw new Error('boom'); }, setItem: () => {} });
    assert.equal(getStorage(KEY_A, 'fb'), 'fb');
  });

  it('stored JSON __proto__ payloads never pollute Object.prototype on repeated reads', () => {
    const mem = memoryStorage();
    installStorage(mem);
    mem.map.set(KEY_A, '{"__proto__":{"utilsEdgePolluted":1},"constructor":{"prototype":{"utilsEdgePolluted":2}}}');
    for (let i = 0; i < 3; i++) getStorage(KEY_A, null);
    assert.equal({}.utilsEdgePolluted, undefined);
    assert.equal(Object.prototype.utilsEdgePolluted, undefined);
  });
});

describe('localDate.js additional edge guards', () => {
  it('always returns a zero-padded YYYY-MM-DD key for every month', () => {
    withTz('Asia/Shanghai', () => {
      for (let m = 0; m < 12; m++) {
        const key = getLocalDateKey(new Date(2026, m, 1, 12));
        assert.match(key, DATE_KEY_RE);
        assert.equal(key, `2026-${String(m + 1).padStart(2, '0')}-01`);
      }
      for (let d = 1; d <= 9; d++) {
        assert.equal(getLocalDateKey(new Date(2026, 8, d, 12)), `2026-09-0${d}`);
      }
    });
  });

  it('rolls over century leap years correctly (2000 leap, 2100 not leap)', () => {
    withTz('Asia/Tokyo', () => {
      assert.equal(getLocalDateKey(new Date(2000, 1, 29, 12)), '2000-02-29');
      assert.equal(getLocalDateKey(new Date(2100, 1, 29, 12)), '2100-03-01');
      assert.equal(getLocalDateKey(new Date(2024, 1, 29, 23, 59, 59, 999)), '2024-02-29');
      assert.equal(getLocalDateKey(new Date(2024, 2, 1, 0, 0, 0, 0)), '2024-03-01');
    });
  });

  it('keeps the local day across DST transitions', () => {
    withTz('America/New_York', () => {
      // 2026-03-08 spring forward (02:00 -> 03:00) and 2026-11-01 fall back.
      assert.equal(getLocalDateKey(new Date(2026, 2, 8, 1, 59)), '2026-03-08');
      assert.equal(getLocalDateKey(new Date(2026, 2, 8, 3, 1)), '2026-03-08');
      assert.equal(getLocalDateKey(new Date(2026, 2, 8, 23, 59)), '2026-03-08');
      assert.equal(getLocalDateKey(new Date(2026, 2, 9, 0, 0)), '2026-03-09');
      assert.equal(getLocalDateKey(new Date(2026, 10, 1, 1, 30)), '2026-11-01');
      assert.equal(getLocalDateKey(new Date(2026, 10, 1, 23, 59)), '2026-11-01');
    });
  });

  it('accepts Date subclasses and epoch timestamps at the local day boundary', () => {
    class MyDate extends Date {}
    withTz('Asia/Shanghai', () => {
      assert.equal(getLocalDateKey(new MyDate(2026, 4, 6, 0, 0, 0)), '2026-05-06');
      const endOfDay = new Date(2026, 4, 6, 23, 59, 59, 999).getTime();
      assert.equal(getLocalDateKey(endOfDay), '2026-05-06');
      assert.equal(getLocalDateKey(endOfDay + 1), '2026-05-07');
      assert.equal(getLocalDateKey(-1), '1970-01-01', 'one ms before epoch is still 1970-01-01 in UTC+8');
    });
  });

  it('falls back to today for out-of-range timestamps, -Infinity and non-finite numeric strings', () => {
    const today = getLocalDateKey(new Date());
    for (const bad of [8.64e15 + 1, -8.64e15 - 1, -Infinity, 'Infinity', 'NaN', '  ', 'not a date']) {
      const out = getLocalDateKey(bad);
      assert.match(out, DATE_KEY_RE);
      assert.equal(out, today, String(bad));
    }
    assert.equal(getLocalDateKey(8.64e15).startsWith('+'), false);
    assert.match(getLocalDateKey(8.64e15), /^\d{4,6}-\d{2}-\d{2}$/);
  });

  it('documents JS rollover for impossible calendar strings instead of producing NaN keys', () => {
    withTz('Asia/Shanghai', () => {
      // 'YYYY-MM-DD' parses as UTC midnight; 2026-02-30 rolls to March.
      assert.match(getLocalDateKey('2026-02-30'), DATE_KEY_RE);
      assert.equal(getLocalDateKey('2026-02-30'), '2026-03-02');
    });
  });

  it('does not mutate a Date argument', () => {
    const d = new Date(2026, 6, 4, 5, 6, 7, 8);
    const before = d.getTime();
    getLocalDateKey(d);
    assert.equal(d.getTime(), before);
  });
});

describe('Easing.js contract guards (callers clamp t to [0, 1])', () => {
  it('maps endpoints exactly and stays within [0, 1] and monotonic inside [0, 1]', () => {
    assert.equal(easeOutQuad(0), 0);
    assert.equal(easeOutQuad(1), 1);
    assert.equal(easeInOutQuad(0), 0);
    assert.equal(easeInOutQuad(1), 1);
    let prevO = -Infinity;
    let prevN = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const o = easeOutQuad(t);
      const n = easeInOutQuad(t);
      assert.ok(o >= 0 && o <= 1 && n >= 0 && n <= 1, String(t));
      assert.ok(o >= prevO && n >= prevN, `monotonic at ${t}`);
      prevO = o;
      prevN = n;
    }
  });

  it('is continuous at the easeInOutQuad midpoint', () => {
    assert.ok(Math.abs(easeInOutQuad(0.5 - 1e-9) - 0.5) < 1e-6);
    assert.ok(Math.abs(easeInOutQuad(0.5) - 0.5) < 1e-12);
    assert.ok(Math.abs(easeInOutQuad(0.5 + 1e-9) - 0.5) < 1e-6);
  });

  it('keeps the documented unclamped extrapolation outside [0, 1] (no clamping added)', () => {
    assert.equal(easeOutQuad(-1), -3);
    assert.equal(easeOutQuad(2), 0);
    assert.equal(easeInOutQuad(-1), 2);
    assert.equal(easeInOutQuad(2), -1);
    assert.ok(Number.isNaN(easeOutQuad(NaN)));
    assert.ok(Number.isNaN(easeInOutQuad(NaN)));
  });

  it('numeric strings are coerced; undefined / non-numeric strings yield NaN without throwing', () => {
    assert.equal(easeOutQuad('0.5'), 0.75);
    assert.equal(easeInOutQuad('0.5'), 0.5);
    assert.ok(Number.isNaN(easeOutQuad(undefined)));
    assert.ok(Number.isNaN(easeInOutQuad('abc')));
  });

  it('sineWave stays within [-1, 1] and is continuous across many cycles', () => {
    for (let i = 0; i < 500; i++) {
      const v = sineWave(i * 0.013, 3.5, 0.7);
      assert.ok(v >= -1 - 1e-12 && v <= 1 + 1e-12);
    }
    assert.ok(Math.abs(sineWave(7, 3.5, 0.7) - sineWave(0, 3.5, 0.7)) < 1e-9);
    assert.ok(Math.abs(sineWave(1.75, 3.5, Math.PI) - 0) < 1e-9);
  });
});

describe('Constants.js integrity guards', () => {
  const HEX_RE = /^#[0-9a-f]{6}$/i;

  it('every COLORS entry is a 6-digit hex color string', () => {
    const keys = Object.keys(Constants.COLORS);
    assert.ok(keys.length >= 8);
    for (const k of keys) {
      assert.equal(typeof Constants.COLORS[k], 'string', k);
      assert.match(Constants.COLORS[k], HEX_RE, k);
    }
    for (const required of ['ambienceFog', 'focusGoldMid', 'focusGoldFull', 'accentRed', 'textInk']) {
      assert.ok(required in Constants.COLORS, required);
    }
  });

  it('every COLORS entry parses into a THREE.Color without falling back to white', () => {
    for (const [k, v] of Object.entries(Constants.COLORS)) {
      const c = new THREE.Color(v);
      const expected = new THREE.Color();
      expected.setStyle(v);
      assert.equal(c.getHex(), expected.getHex(), k);
    }
  });

  it('session default and dormant thresholds are positive finite numbers with consistent units', () => {
    assert.equal(Constants.FOCUS_SESSION_DEFAULT_MINUTES, 25);
    assert.ok(Number.isFinite(Constants.DORMANT_IDLE_HOURS) && Constants.DORMANT_IDLE_HOURS > 0);
    assert.equal(Constants.DORMANT_IDLE_MS, Constants.DORMANT_IDLE_HOURS * 60 * 60 * 1000);
    assert.equal(Constants.DORMANT_IDLE_MS, 7_200_000);
    assert.ok(Number.isFinite(Constants.DORMANT_TRIGGER_DAYS) && Constants.DORMANT_TRIGGER_DAYS > 0);
    assert.ok(Number.isFinite(Constants.WAKE_UP_RITUAL_MINUTES) && Constants.WAKE_UP_RITUAL_MINUTES > 0);
  });

  it('tiger and scene tuning values are finite and within normalized ranges', () => {
    const unit = [
      'TIGER_BRIGHTNESS_BOOST',
      'TIGER_ENV_MAP_INTENSITY',
      'TIGER_ROUGHNESS_HIGHLIGHT_REDUCTION',
      'TIGER_SPECULAR_INTENSITY_MAX',
      'SCENE_ENVIRONMENT_INTENSITY',
      'SCENE_TONE_MAPPING_EXPOSURE',
      'SCENE_LIGHT_HEMISPHERE',
      'SCENE_LIGHT_AMBIENT'
    ];
    for (const k of unit) {
      const v = Constants[k];
      assert.ok(Number.isFinite(v), k);
      assert.ok(v >= 0 && v <= 1, `${k}=${v}`);
    }
    assert.ok(Number.isFinite(Constants.TIGER_SATURATION_BOOST) && Constants.TIGER_SATURATION_BOOST > 0);
    assert.ok(Number.isFinite(Constants.SCENE_LIGHT_MAIN) && Constants.SCENE_LIGHT_MAIN > 0);
    assert.ok(Number.isFinite(Constants.SCENE_LIGHT_FILL) && Constants.SCENE_LIGHT_FILL >= 0);
  });

  it('exports only the documented constant names', () => {
    assert.deepEqual(Object.keys(Constants).sort(), [
      'COLORS',
      'DORMANT_IDLE_HOURS',
      'DORMANT_IDLE_MS',
      'DORMANT_TRIGGER_DAYS',
      'FOCUS_SESSION_DEFAULT_MINUTES',
      'SCENE_ENVIRONMENT_INTENSITY',
      'SCENE_LIGHT_AMBIENT',
      'SCENE_LIGHT_FILL',
      'SCENE_LIGHT_HEMISPHERE',
      'SCENE_LIGHT_MAIN',
      'SCENE_TONE_MAPPING_EXPOSURE',
      'TIGER_BRIGHTNESS_BOOST',
      'TIGER_ENV_MAP_INTENSITY',
      'TIGER_ROUGHNESS_HIGHLIGHT_REDUCTION',
      'TIGER_SATURATION_BOOST',
      'TIGER_SPECULAR_INTENSITY_MAX',
      'WAKE_UP_RITUAL_MINUTES'
    ]);
  });
});

describe('configurePBRTextures.js edge guards', () => {
  const rendererWith = (max) => ({ capabilities: { getMaxAnisotropy: () => max } });

  function meshWith(material) {
    return new THREE.Mesh(new THREE.BufferGeometry(), material);
  }

  it('sets sRGB on color maps, leaves data maps linear, and applies max anisotropy to both', () => {
    const mat = new THREE.MeshStandardMaterial();
    const map = new THREE.Texture();
    const emissiveMap = new THREE.Texture();
    const normalMap = new THREE.Texture();
    const roughnessMap = new THREE.Texture();
    mat.map = map;
    mat.emissiveMap = emissiveMap;
    mat.normalMap = normalMap;
    mat.roughnessMap = roughnessMap;
    const normalCsBefore = normalMap.colorSpace;
    const root = new THREE.Group();
    root.add(meshWith(mat));

    configurePBRTextures(root, rendererWith(16));

    assert.equal(map.colorSpace, THREE.SRGBColorSpace);
    assert.equal(emissiveMap.colorSpace, THREE.SRGBColorSpace);
    assert.equal(map.anisotropy, 16);
    assert.equal(emissiveMap.anisotropy, 16);
    assert.equal(normalMap.colorSpace, normalCsBefore);
    assert.notEqual(normalMap.colorSpace, THREE.SRGBColorSpace);
    assert.equal(normalMap.anisotropy, 16);
    assert.equal(roughnessMap.anisotropy, 16);
    assert.ok(map.version > 0, 'color maps are flagged for re-upload');
  });

  it('tolerates meshes without materials, null material slots, and materials without textures', () => {
    const root = new THREE.Group();
    const noMat = meshWith(undefined);
    noMat.material = undefined;
    const nullMat = meshWith(null);
    const bare = meshWith(new THREE.MeshStandardMaterial());
    const multi = meshWith([null, undefined, new THREE.MeshStandardMaterial()]);
    root.add(noMat, nullMat, bare, multi, new THREE.Group(), new THREE.Object3D());
    assert.doesNotThrow(() => configurePBRTextures(root, rendererWith(4)));
    assert.doesNotThrow(() => configurePBRTextures(new THREE.Group(), rendererWith(4)));
  });

  it('handles multi-material arrays and nested children', () => {
    const a = new THREE.MeshStandardMaterial();
    const b = new THREE.MeshStandardMaterial();
    a.map = new THREE.Texture();
    b.aoMap = new THREE.Texture();
    const inner = new THREE.Group();
    inner.add(meshWith([a, b]));
    const root = new THREE.Group();
    root.add(inner);
    configurePBRTextures(root, rendererWith(2));
    assert.equal(a.map.colorSpace, THREE.SRGBColorSpace);
    assert.equal(a.map.anisotropy, 2);
    assert.equal(b.aoMap.anisotropy, 2);
  });

  it('configures the root itself when the root is a mesh, and is idempotent', () => {
    const mat = new THREE.MeshStandardMaterial();
    mat.map = new THREE.Texture();
    const mesh = meshWith(mat);
    configurePBRTextures(mesh, rendererWith(8));
    configurePBRTextures(mesh, rendererWith(8));
    assert.equal(mat.map.colorSpace, THREE.SRGBColorSpace);
    assert.equal(mat.map.anisotropy, 8);
  });

  it('skips non-mesh objects even if they carry a material property', () => {
    const obj = new THREE.Object3D();
    const tex = new THREE.Texture();
    const before = tex.colorSpace;
    obj.material = { map: tex };
    const root = new THREE.Group();
    root.add(obj);
    configurePBRTextures(root, rendererWith(8));
    assert.equal(tex.colorSpace, before);
    assert.equal(tex.anisotropy, 1);
  });

  it('propagates a missing renderer as TypeError (callers always pass the live renderer)', () => {
    assert.throws(() => configurePBRTextures(new THREE.Group(), null), TypeError);
    assert.throws(() => configurePBRTextures(null, rendererWith(1)), TypeError);
  });
});

describe('Loaders.js edge guards (three.js loader prototypes stubbed)', () => {
  let loaders;
  const orig = {
    gltfLoad: GLTFLoader.prototype.load,
    texLoad: THREE.TextureLoader.prototype.load,
    dracoSetPath: DRACOLoader.prototype.setDecoderPath,
    ktxSetPath: KTX2Loader.prototype.setTranscoderPath,
    ktxDetect: KTX2Loader.prototype.detectSupport
  };
  const calls = { gltf: [], tex: [], dracoPath: [], ktxPath: [], detect: [] };

  beforeEach(async () => {
    calls.gltf = [];
    calls.tex = [];
    calls.dracoPath = [];
    calls.ktxPath = [];
    calls.detect = [];
    DRACOLoader.prototype.setDecoderPath = function (p) { calls.dracoPath.push(p); return orig.dracoSetPath.call(this, p); };
    KTX2Loader.prototype.setTranscoderPath = function (p) { calls.ktxPath.push(p); return orig.ktxSetPath.call(this, p); };
    KTX2Loader.prototype.detectSupport = function (r) { calls.detect.push(r); return this; };
    loaders = await import('./Loaders.js');
  });

  afterEach(() => {
    GLTFLoader.prototype.load = orig.gltfLoad;
    THREE.TextureLoader.prototype.load = orig.texLoad;
    DRACOLoader.prototype.setDecoderPath = orig.dracoSetPath;
    KTX2Loader.prototype.setTranscoderPath = orig.ktxSetPath;
    KTX2Loader.prototype.detectSupport = orig.ktxDetect;
  });

  it('resolves with the loaded glTF and configures Draco + KTX2 decoder paths once', async () => {
    const gltf = { scene: new THREE.Group(), animations: [] };
    GLTFLoader.prototype.load = function (path, onLoad) { calls.gltf.push({ path, loader: this }); queueMicrotask(() => onLoad(gltf)); };
    const renderer = { id: 'r' };
    const [a, b] = await Promise.all([loaders.loadGLTF('/models/a.glb', renderer), loaders.loadGLTF('/models/b.glb', renderer)]);
    assert.equal(a, gltf);
    assert.equal(b, gltf);
    assert.deepEqual(calls.gltf.map((c) => c.path), ['/models/a.glb', '/models/b.glb']);
    assert.equal(calls.gltf[0].loader, calls.gltf[1].loader, 'GLTFLoader instance is reused');
    assert.ok(calls.gltf[0].loader.dracoLoader instanceof DRACOLoader);
    assert.ok(calls.gltf[0].loader.ktx2Loader instanceof KTX2Loader);
    assert.deepEqual(calls.dracoPath, ['/draco/']);
    assert.deepEqual(calls.ktxPath, ['/basis/']);
    assert.deepEqual(calls.detect, [renderer]);
  });

  it('rejects with the loader error for failed, empty, or invalid glTF paths', async () => {
    GLTFLoader.prototype.load = function (path, onLoad, onProgress, onError) {
      calls.gltf.push(path);
      queueMicrotask(() => onError(new Error(`failed:${String(path)}`)));
    };
    for (const p of ['/missing.glb', '', undefined, null]) {
      await assert.rejects(loaders.loadGLTF(p, { id: 'r' }), (err) => err instanceof Error && err.message === `failed:${String(p)}`);
    }
    assert.deepEqual(calls.gltf, ['/missing.glb', '', undefined, null]);
  });

  it('rejects (does not hang) when the underlying glTF load throws synchronously', async () => {
    GLTFLoader.prototype.load = function () { throw new TypeError('sync boom'); };
    await assert.rejects(loaders.loadGLTF('/x.glb', { id: 'r' }), /sync boom/);
  });

  it('settles each concurrent request independently when one fails', async () => {
    GLTFLoader.prototype.load = function (path, onLoad, onProgress, onError) {
      queueMicrotask(() => (path === '/bad.glb' ? onError(new Error('bad')) : onLoad({ path })));
    };
    const results = await Promise.allSettled([
      loaders.loadGLTF('/ok1.glb', { id: 'r' }),
      loaders.loadGLTF('/bad.glb', { id: 'r' }),
      loaders.loadGLTF('/ok1.glb', { id: 'r' })
    ]);
    assert.deepEqual(results.map((r) => r.status), ['fulfilled', 'rejected', 'fulfilled']);
    assert.equal(results[0].value.path, '/ok1.glb');
    assert.equal(results[2].value.path, '/ok1.glb');
  });

  it('loadTexture resolves the texture, uses a fresh TextureLoader per call, and rejects on error', async () => {
    const instances = new Set();
    const texture = new THREE.Texture();
    THREE.TextureLoader.prototype.load = function (path, onLoad, onProgress, onError) {
      instances.add(this);
      calls.tex.push(path);
      queueMicrotask(() => (path === '/bad.png' || !path ? onError(new Error('tex fail')) : onLoad(texture)));
      return texture;
    };
    assert.equal(await loaders.loadTexture('/textures/a.png'), texture);
    assert.equal(await loaders.loadTexture('/textures/b.png'), texture);
    assert.equal(instances.size, 2);
    await assert.rejects(loaders.loadTexture('/bad.png'), /tex fail/);
    await assert.rejects(loaders.loadTexture(''), /tex fail/);
    assert.deepEqual(calls.tex, ['/textures/a.png', '/textures/b.png', '/bad.png', '']);
  });

  it('loadTexture rejects when the image loader throws synchronously (e.g. non-string path in Node)', async () => {
    THREE.TextureLoader.prototype.load = function () { throw new ReferenceError('document is not defined'); };
    await assert.rejects(loaders.loadTexture(undefined), /document is not defined/);
  });
});
