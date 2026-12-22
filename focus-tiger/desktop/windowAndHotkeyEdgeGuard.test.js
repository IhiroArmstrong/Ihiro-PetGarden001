/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guard for windowLayoutPolicy.js / alwaysOnTopPolicy.js /
// globalSitHotkeyPrefs.js / globalSitHotkeyRegister.js. Files live in /tmp temp dirs.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import * as WL from './windowLayout/windowLayoutPolicy.js';
import * as AOT from './alwaysOnTop/alwaysOnTopPolicy.js';
import * as HK from './globalSitHotkey/globalSitHotkeyPrefs.js';
import * as HR from './globalSitHotkey/globalSitHotkeyRegister.js';
import {
  DEFAULT_GLOBAL_SIT_ACCELERATOR,
  T10_VOICE_PTT_ACCELERATOR
} from '../src/core/globalSitHotkeyPolicy.js';

const dirs = [];
function tmpDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-win-hotkey-guard-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
});

// A regular file used as the parent dir makes mkdir fail with ENOTDIR on every Node
// version (Node 20 recursive mkdirSync under /proc spins forever, so /proc is avoided).
function blockedDir() {
  const f = path.join(tmpDir(), 'not-a-dir');
  fs.writeFileSync(f, 'x');
  return path.join(f, 'child');
}

describe('windowLayoutPolicy edge guard', () => {
  it('normalizeBounds rejects non-objects, tiny, NaN and infinite sizes', () => {
    for (const bad of [null, undefined, 5, 'x', [], { width: 199, height: 600 }, { width: 800, height: 199 },
      { width: NaN, height: 600 }, { width: 800, height: Infinity }, { width: 'abc', height: 600 }]) {
      assert.equal(WL.normalizeBounds(bad), null, JSON.stringify(bad));
    }
  });

  it('normalizeBounds keeps negative (secondary display) coordinates and drops half / NaN coordinates', () => {
    assert.deepEqual(WL.normalizeBounds({ width: 800.4, height: 600.6, x: -3000, y: -20 }), {
      width: 800, height: 601, x: -3000, y: -20
    });
    assert.deepEqual(WL.normalizeBounds({ width: '800', height: '600', x: '5', y: '6' }), {
      width: 800, height: 600, x: 5, y: 6
    });
    assert.deepEqual(WL.normalizeBounds({ width: 800, height: 600, x: 5 }), { width: 800, height: 600 });
    assert.deepEqual(WL.normalizeBounds({ width: 800, height: 600, x: NaN, y: 3 }), { width: 800, height: 600 });
  });

  it('companionBoundsForWorkArea handles negative origins, tiny and invalid work areas', () => {
    assert.deepEqual(WL.companionBoundsForWorkArea({ x: -1920, y: -100, width: 1920, height: 1080 }), {
      x: -1920 + 1920 - WL.COMPANION_WIDTH - WL.COMPANION_MARGIN,
      y: -100 + 1080 - WL.COMPANION_HEIGHT - WL.COMPANION_MARGIN,
      width: WL.COMPANION_WIDTH,
      height: WL.COMPANION_HEIGHT
    });
    assert.deepEqual(WL.companionBoundsForWorkArea({ x: 0, y: 0, width: 100, height: 100 }), {
      x: 0, y: 0, width: 100, height: 100
    });
    for (const bad of [null, undefined, 'x', { x: NaN, y: 'a', width: NaN, height: undefined }]) {
      const b = WL.companionBoundsForWorkArea(bad);
      for (const k of ['x', 'y', 'width', 'height']) assert.ok(Number.isFinite(b[k]), k);
      assert.ok(b.width >= 1 && b.height >= 1);
    }
  });

  it('planWindowLayout tolerates missing / malformed input without throwing', () => {
    for (const input of [undefined, null, {}, { action: 'companion' }, { action: 'weird' },
      { action: 'fullscreen', isFullScreen: 'yes', prefs: 'bad', currentBounds: 7 }]) {
      const plan = WL.planWindowLayout(input);
      assert.ok(['regular', 'companion', 'fullscreen'].includes(plan.layout));
      assert.ok(plan.setMinimumSize.width > 0 && plan.setMinimumSize.height > 0);
    }
  });

  it('corrupt / non-object / directory prefs load as defaults', () => {
    const d = tmpDir();
    assert.deepEqual(WL.loadWindowLayoutPrefs(d), { ...WL.DEFAULT_WINDOW_LAYOUT_PREFS });
    for (const bad of ['{', '', 'null', '[]', '"str"', '{"lastLayout":"companion","normalBounds":{"width":"NaN"}}']) {
      fs.writeFileSync(WL.windowLayoutPrefsPath(d), bad);
      const p = WL.loadWindowLayoutPrefs(d);
      if (bad.includes('NaN')) {
        // Valid lastLayout is kept; only the unusable bounds are dropped.
        assert.deepEqual(p, { lastLayout: 'companion', normalBounds: null });
      } else {
        assert.equal(p.lastLayout, 'regular', bad);
      }
    }
    fs.rmSync(WL.windowLayoutPrefsPath(d));
    fs.mkdirSync(WL.windowLayoutPrefsPath(d));
    assert.deepEqual(WL.loadWindowLayoutPrefs(d), { ...WL.DEFAULT_WINDOW_LAYOUT_PREFS });
  });

  it('unknown lastLayout falls back to regular; save normalizes and creates missing dirs', () => {
    const d = path.join(tmpDir(), 'nested', 'user');
    const saved = WL.saveWindowLayoutPrefs(d, { lastLayout: 'fullscreen', normalBounds: { width: 900, height: 700 } });
    assert.deepEqual(saved, { lastLayout: 'regular', normalBounds: { width: 900, height: 700 } });
    assert.deepEqual(WL.loadWindowLayoutPrefs(d), saved);
    const saved2 = WL.saveWindowLayoutPrefs(d, { lastLayout: 'companion', normalBounds: { width: 10, height: 10 } });
    assert.deepEqual(saved2, { lastLayout: 'companion', normalBounds: null });
  });

  it('save to an unwritable location does not throw', () => {
    assert.doesNotThrow(() => WL.saveWindowLayoutPrefs(blockedDir(), { lastLayout: 'companion' }));
  });

  it('observation: restored regular bounds are not clamped to the current work area', () => {
    // Saved on a since-disconnected external display. macOS itself pulls windows
    // back on-screen; recorded here as current behaviour, not changed in this slice.
    const plan = WL.planWindowLayout({
      action: 'companion',
      currentBounds: { width: 420, height: 720, x: 2000, y: 100 },
      prefs: { lastLayout: 'companion', normalBounds: { width: 1100, height: 760, x: 2500, y: 300 } },
      workArea: { x: 0, y: 0, width: 1440, height: 900 }
    });
    assert.equal(plan.layout, 'regular');
    assert.deepEqual(plan.setBounds, { width: 1100, height: 760, x: 2500, y: 300 });
  });
});

describe('alwaysOnTopPolicy edge guard', () => {
  it('non-object and truthy non-true values normalize to off', () => {
    for (const bad of [null, undefined, 1, 'true', [], { enabled: 'true' }, { enabled: 1 }, {}]) {
      assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs(bad), { enabled: false });
    }
    assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs({ enabled: true }), { enabled: true });
  });

  it('save failure returns the persisted value without throwing', () => {
    const r = AOT.saveAlwaysOnTopPrefs(blockedDir(), { enabled: true });
    assert.deepEqual(r, { enabled: false });
  });

  it('round trip on/off and array json falls back to default', () => {
    const d = tmpDir();
    assert.deepEqual(AOT.saveAlwaysOnTopPrefs(d, { enabled: true }), { enabled: true });
    assert.deepEqual(AOT.loadAlwaysOnTopPrefs(d), { enabled: true });
    assert.deepEqual(AOT.saveAlwaysOnTopPrefs(d, { enabled: false }), { enabled: false });
    fs.writeFileSync(AOT.alwaysOnTopPrefsPath(d), '[]');
    assert.deepEqual(AOT.loadAlwaysOnTopPrefs(d), { enabled: false });
  });
});

describe('globalSitHotkeyPrefs edge guard', () => {
  it('corrupt / non-object / reserved persisted accelerators load the default', () => {
    const d = tmpDir();
    assert.deepEqual(HK.loadGlobalSitHotkeyPrefs(d), { accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR });
    for (const bad of ['{bad', '', 'null', '[]', '"str"', '{"accelerator":123}',
      '{"accelerator":"' + T10_VOICE_PTT_ACCELERATOR + '"}', '{"accelerator":"Control+Option+S"}']) {
      fs.writeFileSync(HK.globalSitHotkeyPrefsPath(d), bad);
      assert.equal(HK.loadGlobalSitHotkeyPrefs(d).accelerator, DEFAULT_GLOBAL_SIT_ACCELERATOR, bad);
    }
    fs.rmSync(HK.globalSitHotkeyPrefsPath(d));
    fs.mkdirSync(HK.globalSitHotkeyPrefsPath(d));
    assert.equal(HK.loadGlobalSitHotkeyPrefs(d).accelerator, DEFAULT_GLOBAL_SIT_ACCELERATOR);
  });

  it('invalid saves are rejected and keep the previously saved accelerator', () => {
    const d = tmpDir();
    const ok = HK.saveGlobalSitHotkeyPrefs(d, { accelerator: 'Command+Shift+F12' });
    assert.equal(ok.ok, true);
    assert.equal(ok.saved, true);
    for (const bad of [undefined, null, {}, { accelerator: '' }, { accelerator: 5 },
      { accelerator: T10_VOICE_PTT_ACCELERATOR }, { accelerator: 'CommandOrControl+S' }, { accelerator: 'Ctrl+Alt+K' }]) {
      const r = HK.saveGlobalSitHotkeyPrefs(d, bad);
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.equal(r.saved, false);
      assert.equal(r.accelerator, ok.accelerator);
      assert.equal(HK.loadGlobalSitHotkeyPrefs(d).accelerator, ok.accelerator);
    }
  });

  it('write failure reports write-failed without throwing', () => {
    const r = HK.saveGlobalSitHotkeyPrefs(blockedDir(), { accelerator: 'Command+Shift+F12' });
    assert.equal(r.ok, false);
    assert.equal(r.saved, false);
    assert.equal(r.reason, 'write-failed');
  });
});

describe('globalSitHotkeyRegister edge guard', () => {
  function fakeShortcut(opts = {}) {
    const calls = [];
    return {
      calls,
      register(acc) {
        calls.push('reg ' + acc);
        if (opts.throwOnRegister) throw new Error('boom');
        return !(opts.failFor && opts.failFor.has(acc));
      },
      unregister(acc) {
        calls.push('unreg ' + acc);
        if (opts.throwOnUnregister) throw new Error('gone');
      }
    };
  }

  it('conflict keeps the previous binding and does not unregister it', () => {
    const gs = fakeShortcut({ failFor: new Set(['Shift+Command+X']) });
    const r = HR.registerGlobalSitHotkey({
      globalShortcut: gs, accelerator: 'Command+Shift+X', previousAccelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR, onFire() {}
    });
    assert.deepEqual(r, { registered: false, accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR, reason: 'register-failed' });
    assert.deepEqual(gs.calls, ['reg Shift+Command+X']);
  });

  it('register throwing is treated as register-failed', () => {
    const gs = fakeShortcut({ throwOnRegister: true });
    const r = HR.registerGlobalSitHotkey({ globalShortcut: gs, accelerator: 'Command+K', previousAccelerator: 'Command+J', onFire() {} });
    assert.equal(r.registered, false);
    assert.equal(r.reason, 'register-failed');
    assert.equal(r.accelerator, 'Command+J');
  });

  it('re-registering the same accelerator does not unregister it', () => {
    const gs = fakeShortcut();
    // Callers pass the normalized current accelerator (load/resolve normalize it).
    const current = 'Control+Shift+Command+S';
    const r = HR.registerGlobalSitHotkey({
      globalShortcut: gs, accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR, previousAccelerator: current, onFire() {}
    });
    assert.equal(r.registered, true);
    assert.equal(gs.calls.some((c) => c.startsWith('unreg')), false);
  });

  it('switching unregisters the previous, but never the T10 voice accelerator', () => {
    const gs = fakeShortcut();
    HR.registerGlobalSitHotkey({ globalShortcut: gs, accelerator: 'Command+K', previousAccelerator: 'Command+J', onFire() {} });
    assert.deepEqual(gs.calls, ['reg Command+K', 'unreg Command+J']);
    const gs2 = fakeShortcut();
    HR.registerGlobalSitHotkey({ globalShortcut: gs2, accelerator: 'Command+K', previousAccelerator: T10_VOICE_PTT_ACCELERATOR, onFire() {} });
    assert.deepEqual(gs2.calls, ['reg Command+K']);
  });

  it('invalid accelerator is refused before touching globalShortcut', () => {
    const gs = fakeShortcut();
    for (const bad of [T10_VOICE_PTT_ACCELERATOR, 'Control+Option+S', 42, {}]) {
      const r = HR.registerGlobalSitHotkey({ globalShortcut: gs, accelerator: bad, previousAccelerator: 'Command+J', onFire() {} });
      assert.equal(r.registered, false, String(bad));
    }
    assert.deepEqual(gs.calls, []);
  });

  it('unregister is idempotent, ignores empty / T10, and swallows errors', () => {
    const gs = fakeShortcut({ throwOnUnregister: true });
    assert.doesNotThrow(() => {
      HR.unregisterGlobalSitHotkey(gs, 'Command+K');
      HR.unregisterGlobalSitHotkey(gs, 'Command+K');
      HR.unregisterGlobalSitHotkey(gs, '');
      HR.unregisterGlobalSitHotkey(gs, null);
      HR.unregisterGlobalSitHotkey(gs, T10_VOICE_PTT_ACCELERATOR);
      HR.unregisterGlobalSitHotkey(undefined, 'Command+K');
    });
    assert.deepEqual(gs.calls, ['unreg Command+K', 'unreg Command+K']);
  });
});
