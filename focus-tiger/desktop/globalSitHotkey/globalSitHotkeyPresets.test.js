/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { attachGlobalSitHotkey } from './globalSitHotkeyIpc.js';
import {
  GLOBAL_SIT_HOTKEY_PRESETS,
  describeGlobalSitHotkeyPresets,
  nextGlobalSitHotkeyPreset,
  presetIdForAccelerator,
  resolveGlobalSitHotkeyPreset
} from './globalSitHotkeyPresets.js';
import { loadGlobalSitHotkeyPrefs } from './globalSitHotkeyPrefs.js';

function harness(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-hotkey-preset-'));
  const handlers = new Map();
  const registered = new Set();
  const taken = new Set(opts.taken || []);
  const quit = [];
  const runtime = attachGlobalSitHotkey({
    app: { getPath: () => dir, on: (_e, fn) => quit.push(fn) },
    ipcMain: { handle: (ch, fn) => handlers.set(ch, fn) },
    globalShortcut: {
      register: (acc) => {
        if (taken.has(acc) || registered.has(acc)) return false;
        registered.add(acc);
        return true;
      },
      unregister: (acc) => registered.delete(acc)
    },
    showMainWindow: () => {},
    navigatePractice: () => {},
    platform: 'darwin'
  });
  return { dir, handlers, registered, runtime };
}

describe('T148-K2: global sit hotkey presets', () => {
  it('offers default Command+Control+Shift+S and Option+Shift+S', () => {
    assert.deepEqual(
      GLOBAL_SIT_HOTKEY_PRESETS.map((p) => p.accelerator),
      ['Command+Control+Shift+S', 'Option+Shift+S']
    );
    assert.equal(resolveGlobalSitHotkeyPreset('option-shift').accelerator, 'Option+Shift+S');
    assert.equal(resolveGlobalSitHotkeyPreset('nope'), null);
    assert.equal(presetIdForAccelerator('Alt+Shift+S'), 'option-shift');
    assert.equal(presetIdForAccelerator('Command+Shift+K'), null);
    assert.equal(nextGlobalSitHotkeyPreset('Control+Shift+Command+S').id, 'option-shift');
    assert.equal(nextGlobalSitHotkeyPreset('Option+Shift+S').id, 'default');
  });

  it('flags a conflict when the shortcut could not be registered', () => {
    assert.equal(describeGlobalSitHotkeyPresets({ accelerator: 'Option+Shift+S', registered: false, available: true }).conflict, true);
    assert.equal(describeGlobalSitHotkeyPresets({ accelerator: 'Option+Shift+S', registered: true, available: true }).conflict, false);
    assert.equal(describeGlobalSitHotkeyPresets({ registered: false, available: false }).conflict, false);
  });

  it('switches presets through the existing prefs file and keeps the default on failure', async () => {
    const h = harness();
    assert.equal(h.handlers.get('desktop:global-sit-hotkey-get')().accelerator, 'Control+Shift+Command+S');
    const listed = h.handlers.get('desktop:global-sit-hotkey-presets-get')();
    assert.equal(listed.presetId, 'default');
    assert.equal(listed.presets.length, 2);

    const switched = h.handlers.get('desktop:global-sit-hotkey-preset-set')({}, 'option-shift');
    assert.equal(switched.ok, true);
    assert.equal(switched.accelerator, 'Option+Shift+S');
    assert.equal(switched.presets.presetId, 'option-shift');
    assert.equal(loadGlobalSitHotkeyPrefs(h.dir).accelerator, 'Option+Shift+S');
    assert.deepEqual([...h.registered], ['Option+Shift+S']);

    const unknown = h.handlers.get('desktop:global-sit-hotkey-preset-set')({}, 'weird');
    assert.equal(unknown.ok, false);
    assert.equal(unknown.reason, 'unknown-preset');

    const back = await h.runtime.setAccelerator('Control+Shift+Command+S');
    assert.equal(back.ok, true);
    assert.equal(h.runtime.snapshot().accelerator, 'Control+Shift+Command+S');
  });

  it('keeps the previous preset when the other one is taken (conflict)', () => {
    const h = harness({ taken: ['Option+Shift+S'] });
    const res = h.handlers.get('desktop:global-sit-hotkey-preset-set')({}, 'option-shift');
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'register-failed');
    assert.equal(h.runtime.snapshot().accelerator, 'Control+Shift+Command+S');
    assert.deepEqual([...h.registered], ['Control+Shift+Command+S']);
  });
});
