/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_ALWAYS_ON_TOP_PREFS,
  loadAlwaysOnTopPrefs,
  normalizeAlwaysOnTopPrefs,
  saveAlwaysOnTopPrefs
} from './alwaysOnTopPolicy.js';

describe('alwaysOnTopPolicy', () => {
  it('defaults off', () => {
    assert.equal(DEFAULT_ALWAYS_ON_TOP_PREFS.enabled, false);
    assert.equal(normalizeAlwaysOnTopPrefs(null).enabled, false);
    assert.equal(normalizeAlwaysOnTopPrefs({ enabled: 'yes' }).enabled, false);
    assert.equal(normalizeAlwaysOnTopPrefs({ enabled: true }).enabled, true);
  });

  it('round-trips userData json', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-aot-'));
    assert.equal(loadAlwaysOnTopPrefs(dir).enabled, false);
    const saved = saveAlwaysOnTopPrefs(dir, { enabled: true });
    assert.equal(saved.enabled, true);
    assert.equal(loadAlwaysOnTopPrefs(dir).enabled, true);
  });

  it('returns previous prefs when the prefs path is not writable', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-aot-ro-'));
    saveAlwaysOnTopPrefs(dir, { enabled: true });
    const file = path.join(dir, 'always-on-top.json');
    fs.chmodSync(file, 0o444);
    fs.chmodSync(dir, 0o555);
    try {
      const saved = saveAlwaysOnTopPrefs(dir, { enabled: false });
      assert.equal(saved.enabled, true);
      assert.equal(loadAlwaysOnTopPrefs(dir).enabled, true);
    } finally {
      fs.chmodSync(dir, 0o755);
      fs.chmodSync(file, 0o644);
    }
  });
});
