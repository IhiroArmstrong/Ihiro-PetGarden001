/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for desktop/inputRhythm/inputRhythmPolicy.js and sensorBridge.js.
// The native helper is always a fake injected via spawnHelper; no child process is spawned.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  DEFAULT_INPUT_RHYTHM_PREFS,
  EMPTY_INPUT_RHYTHM_FEATURES,
  clearInputRhythmFeatures,
  inputRhythmFeaturesPath,
  inputRhythmPrefsPath,
  loadInputRhythmFeatures,
  loadInputRhythmPrefs,
  normalizeInputRhythmFeatures,
  normalizeInputRhythmPrefs,
  resetInputRhythmForDeleteAll,
  saveInputRhythmFeatures,
  saveInputRhythmPrefs
} from './inputRhythmPolicy.js';
import { createInputRhythmSensorBridge } from './sensorBridge.js';

const dirs = [];
function tmpDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-rhythm-edge-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
});

function fakeHelper() {
  const spawned = [];
  const spawnHelper = (handlers) => {
    const child = {
      killed: false,
      kills: 0,
      handlers,
      kill() {
        this.killed = true;
        this.kills += 1;
      }
    };
    spawned.push(child);
    return child;
  };
  return { spawned, spawnHelper, alive: () => spawned.filter((c) => !c.killed).length };
}

function bridgeFor(opts = {}) {
  const ud = opts.ud || tmpDir();
  const helper = fakeHelper();
  let t = 1_000_000;
  const bridge = createInputRhythmSensorBridge({
    userDataDir: ud,
    platform: opts.platform || 'darwin',
    spawnHelper: opts.spawnHelper || helper.spawnHelper,
    now: () => t
  });
  return { ud, helper, bridge, tick: (d) => { t += d; } };
}

describe('inputRhythmPolicy edge guards', () => {
  it('normalizes prefs strictly to enabled === true', () => {
    for (const raw of [null, undefined, 'x', 1, [], {}, { enabled: 'true' }, { enabled: 1 }, { enabled: false }]) {
      assert.deepEqual(normalizeInputRhythmPrefs(raw), { enabled: false });
    }
    assert.deepEqual(normalizeInputRhythmPrefs({ enabled: true, extra: 'keycode' }), { enabled: true });
  });

  it('normalizes features: floors counts, clamps negatives/NaN/Infinity, drops nothing unsafe into numbers', () => {
    assert.deepEqual(normalizeInputRhythmFeatures(null), { ...EMPTY_INPUT_RHYTHM_FEATURES });
    assert.deepEqual(normalizeInputRhythmFeatures([1, 2]), { ...EMPTY_INPUT_RHYTHM_FEATURES });
    const f = normalizeInputRhythmFeatures({
      switchCount5m: 3.9,
      keyCount5m: '12',
      backspaceCount5m: -0.5,
      backspaceRatio5m: 0.25,
      updatedAt: Infinity,
      keyCode: 42
    });
    assert.deepEqual(f, {
      switchCount5m: 3,
      backspaceRatio5m: 0.25,
      keyCount5m: 12,
      backspaceCount5m: 0,
      updatedAt: 0
    });
    assert.equal('keyCode' in f, false);
  });

  it('returns defaults for missing, corrupt, empty and directory-occupied prefs/features files', () => {
    const ud = tmpDir();
    assert.deepEqual(loadInputRhythmPrefs(ud), { ...DEFAULT_INPUT_RHYTHM_PREFS });
    assert.deepEqual(loadInputRhythmFeatures(ud), { ...EMPTY_INPUT_RHYTHM_FEATURES });
    for (const raw of ['{bad', '', 'null', '[]']) {
      fs.writeFileSync(inputRhythmPrefsPath(ud), raw);
      fs.writeFileSync(inputRhythmFeaturesPath(ud), raw);
      assert.deepEqual(loadInputRhythmPrefs(ud), { enabled: false });
      const feats = loadInputRhythmFeatures(ud);
      assert.equal(feats.keyCount5m, 0);
    }
    fs.rmSync(inputRhythmPrefsPath(ud));
    fs.mkdirSync(inputRhythmPrefsPath(ud));
    assert.deepEqual(loadInputRhythmPrefs(ud), { enabled: false });
  });

  it('creates a missing userData dir on save and round-trips values', () => {
    const ud = path.join(tmpDir(), 'nested', 'user');
    assert.deepEqual(saveInputRhythmPrefs(ud, { enabled: true }), { enabled: true });
    assert.deepEqual(loadInputRhythmPrefs(ud), { enabled: true });
    saveInputRhythmFeatures(ud, { keyCount5m: 7, backspaceCount5m: 2, backspaceRatio5m: 2 / 7, updatedAt: 5 });
    assert.equal(loadInputRhythmFeatures(ud).keyCount5m, 7);
  });

  it('save returns the persisted value instead of throwing when the dir path is blocked by a file', () => {
    const blocker = path.join(tmpDir(), 'file');
    fs.writeFileSync(blocker, 'x');
    const child = path.join(blocker, 'user');
    assert.deepEqual(saveInputRhythmPrefs(child, { enabled: true }), { enabled: false });
    assert.deepEqual(saveInputRhythmFeatures(child, { keyCount5m: 3 }), { ...EMPTY_INPUT_RHYTHM_FEATURES });
  });

  it('clear and delete-all are idempotent when nothing exists', () => {
    const ud = tmpDir();
    assert.deepEqual(clearInputRhythmFeatures(ud), { ...EMPTY_INPUT_RHYTHM_FEATURES });
    saveInputRhythmPrefs(ud, { enabled: true });
    saveInputRhythmFeatures(ud, { keyCount5m: 4 });
    resetInputRhythmForDeleteAll(ud);
    resetInputRhythmForDeleteAll(ud);
    assert.deepEqual(loadInputRhythmPrefs(ud), { enabled: false });
    assert.equal(fs.existsSync(inputRhythmFeaturesPath(ud)), false);
  });
});

describe('sensorBridge edge guards', () => {
  it('repeated enable keeps exactly one live helper and kills the previous ones', () => {
    const { bridge, helper } = bridgeFor();
    for (let i = 0; i < 5; i++) assert.equal(bridge.setEnabled(true).enabled, true);
    assert.equal(helper.spawned.length, 5);
    assert.equal(helper.alive(), 1);
  });

  it('disable and dispose are idempotent and leave no live helper', () => {
    const { bridge, helper } = bridgeFor();
    bridge.setEnabled(true);
    bridge.setEnabled(false);
    bridge.setEnabled(false);
    bridge.dispose();
    bridge.dispose();
    assert.equal(helper.alive(), 0);
    assert.equal(bridge.snapshot().helperAlive, false);
  });

  it('ignores late samples and denials from a superseded helper generation', () => {
    const { bridge, helper } = bridgeFor();
    bridge.setEnabled(true);
    const first = helper.spawned[0];
    bridge.setEnabled(true);
    first.handlers.onSample({ t: 1_000_000, keys: 50, backs: 0, switches: 0 });
    first.handlers.onDenied('late_denied');
    const s = bridge.snapshot();
    assert.equal(s.features.keyCount5m, 0);
    assert.equal(s.lastDenied, null);
    assert.equal(helper.alive(), 1);
  });

  it('permission denied stops the helper, records the reason and keeps the user switch on', () => {
    const { bridge, helper, ud } = bridgeFor();
    bridge.setEnabled(true);
    const c = helper.spawned[0];
    c.handlers.onSample({ t: 1_000_000, keys: 2, backs: 0, switches: 0 });
    assert.equal(bridge.snapshot().authorized, true);
    c.handlers.onDenied('input_monitoring_denied');
    const s = bridge.snapshot();
    assert.equal(s.enabled, true);
    assert.equal(loadInputRhythmPrefs(ud).enabled, true);
    assert.equal(s.authorized, false);
    assert.equal(s.helperAlive, false);
    assert.equal(s.lastDenied, 'input_monitoring_denied');
    assert.equal(c.killed, true);
    c.handlers.onSample({ t: 1_000_000, keys: 9, backs: 0, switches: 0 });
    const after = bridge.snapshot();
    assert.equal(after.authorized, false);
    assert.equal(after.helperAlive, false);
  });

  it('helper exit marks the helper not alive and clears the child reference', () => {
    const { bridge, helper } = bridgeFor();
    bridge.setEnabled(true);
    const c = helper.spawned[0];
    c.handlers.onSample({ t: 1_000_000, keys: 2, backs: 0, switches: 0 });
    assert.equal(bridge.snapshot().helperAlive, true);
    c.handlers.onExit();
    const s = bridge.snapshot();
    assert.equal(s.helperAlive, false);
    assert.equal(s.enabled, true);
    bridge.dispose();
    assert.equal(c.kills, 0);
  });

  it('tolerates abnormal sample payloads without throwing or persisting invalid counts', () => {
    const { bridge, helper } = bridgeFor();
    bridge.setEnabled(true);
    const c = helper.spawned[0];
    for (const sample of [{}, { keys: NaN, backs: -3, switches: Infinity }, { keys: 'abc', t: 'x' }, { keys: -10 }, { t: Infinity, keys: 1 }, { t: -1, backs: 1e6 }]) {
      c.handlers.onSample(sample);
    }
    const s = bridge.snapshot();
    for (const k of ['switchCount5m', 'backspaceRatio5m', 'keyCount5m', 'backspaceCount5m', 'updatedAt']) {
      assert.ok(Number.isFinite(s.features[k]) && s.features[k] >= 0, k);
    }
  });

  it('spawn throwing reverts the switch and reports the helper as not alive', () => {
    const { bridge } = bridgeFor({ spawnHelper: () => { throw new Error('boom'); } });
    const s = bridge.setEnabled(true);
    assert.equal(s.enabled, false);
    assert.equal(s.helperAlive, false);
  });

  it('non-darwin never spawns, never persists enabled, and bootIfEnabled is harmless', () => {
    const { bridge, helper, ud } = bridgeFor({ platform: 'win32' });
    saveInputRhythmPrefs(ud, { enabled: true });
    bridge.bootIfEnabled();
    assert.equal(helper.spawned.length, 0);
    const s = bridge.setEnabled(true);
    assert.equal(s.enabled, false);
    assert.equal(s.available, false);
  });

  it('bootIfEnabled starts only when enabled, and repeated boots keep one live helper', () => {
    const { bridge, helper, ud } = bridgeFor();
    bridge.bootIfEnabled();
    assert.equal(helper.spawned.length, 0);
    saveInputRhythmPrefs(ud, { enabled: true });
    bridge.bootIfEnabled();
    bridge.bootIfEnabled();
    assert.equal(helper.spawned.length, 2);
    assert.equal(helper.alive(), 1);
  });

  it('clear stops the helper, disables the switch and drops features', () => {
    const { bridge, helper, ud } = bridgeFor();
    bridge.setEnabled(true);
    helper.spawned[0].handlers.onSample({ t: 1_000_000, keys: 4, backs: 1, switches: 0 });
    const s = bridge.clear();
    assert.equal(helper.alive(), 0);
    assert.equal(s.enabled, false);
    assert.equal(loadInputRhythmPrefs(ud).enabled, false);
    assert.equal(fs.existsSync(inputRhythmFeaturesPath(ud)), false);
    assert.equal(s.features.keyCount5m, 0);
  });

  it('samples age out of the 5 minute window', () => {
    const { bridge, helper, tick } = bridgeFor();
    bridge.setEnabled(true);
    helper.spawned[0].handlers.onSample({ t: 1_000_000, keys: 4, backs: 1, switches: 1 });
    assert.equal(bridge.snapshot().observed.switchCount, 1);
    tick(10 * 60 * 1000);
    assert.equal(bridge.snapshot().observed.switchCount, 0);
  });
});
