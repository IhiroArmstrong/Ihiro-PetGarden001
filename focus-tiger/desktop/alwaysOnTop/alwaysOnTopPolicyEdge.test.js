/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge coverage for alwaysOnTopPolicy.js (pure fs, temp dirs only).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  alwaysOnTopPrefsPath,
  DEFAULT_ALWAYS_ON_TOP_PREFS,
  loadAlwaysOnTopPrefs,
  normalizeAlwaysOnTopPrefs,
  saveAlwaysOnTopPrefs
} from './alwaysOnTopPolicy.js';

const dirs = [];
function tmpDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-aot-edge-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
});

describe('alwaysOnTopPolicy edge', () => {
  it('normalize only accepts strict boolean true', () => {
    for (const raw of [null, undefined, 1, 'x', [], true, { enabled: 'true' }, { enabled: 1 }, { enabled: 'yes' }, {}]) {
      assert.deepEqual(normalizeAlwaysOnTopPrefs(raw), { enabled: false });
    }
    assert.deepEqual(normalizeAlwaysOnTopPrefs({ enabled: true, extra: 1 }), { enabled: true });
    assert.equal(Object.isFrozen(DEFAULT_ALWAYS_ON_TOP_PREFS), true);
  });

  it('returned defaults are copies (mutation does not leak)', () => {
    const a = normalizeAlwaysOnTopPrefs(null);
    a.enabled = true;
    assert.equal(DEFAULT_ALWAYS_ON_TOP_PREFS.enabled, false);
    const dir = tmpDir();
    const b = loadAlwaysOnTopPrefs(dir);
    b.enabled = true;
    assert.equal(loadAlwaysOnTopPrefs(dir).enabled, false);
  });

  it('prefs path is always-on-top.json under userData', () => {
    assert.equal(alwaysOnTopPrefsPath('/ud'), path.join('/ud', 'always-on-top.json'));
  });

  it('corrupt / non-object json loads as default off', () => {
    const dir = tmpDir();
    for (const body of ['{bad', '', 'null', 'true', '[1]', '"on"']) {
      fs.writeFileSync(alwaysOnTopPrefsPath(dir), body);
      assert.deepEqual(loadAlwaysOnTopPrefs(dir), { enabled: false }, body);
    }
  });

  it('prefs path that is a directory loads as default off', () => {
    const dir = tmpDir();
    fs.mkdirSync(alwaysOnTopPrefsPath(dir));
    assert.deepEqual(loadAlwaysOnTopPrefs(dir), { enabled: false });
  });

  it('save creates missing nested userData dir and writes normalized json', () => {
    const dir = path.join(tmpDir(), 'nested', 'userData');
    const saved = saveAlwaysOnTopPrefs(dir, { enabled: 'true' });
    assert.deepEqual(saved, { enabled: false });
    assert.deepEqual(JSON.parse(fs.readFileSync(alwaysOnTopPrefsPath(dir), 'utf8')), { enabled: false });
    saveAlwaysOnTopPrefs(dir, { enabled: true });
    assert.equal(loadAlwaysOnTopPrefs(dir).enabled, true);
    saveAlwaysOnTopPrefs(dir, { enabled: false });
    assert.equal(loadAlwaysOnTopPrefs(dir).enabled, false);
  });

  it('save with undefined prefs writes default off', () => {
    const dir = tmpDir();
    assert.deepEqual(saveAlwaysOnTopPrefs(dir, undefined), { enabled: false });
  });
});
