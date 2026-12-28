/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_THREE_BREATHS_ACCELERATOR,
  acceleratorsEqual,
  resolveThreeBreathsAccelerator,
  validateThreeBreathsAccelerator
} from './threeBreathsHotkeyPolicy.js';
import {
  loadThreeBreathsHotkeyPrefs,
  saveThreeBreathsHotkeyPrefs,
  threeBreathsHotkeyPrefsPath
} from './threeBreathsHotkeyPrefs.js';
import {
  attachThreeBreathsHotkey,
  yieldFocusAfterThreeBreaths
} from './threeBreathsHotkeyIpc.js';
import { threeBreathsTrayLabel } from '../trayPolicy.js';

const desktopDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sorted = (acc) => String(acc).split('+').sort().join('+');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-tb-'));
}

function mockHost(platform = 'darwin', registerImpl) {
  const dir = tmpDir();
  const handlers = new Map();
  const registered = [];
  const unregistered = [];
  const calls = [];
  const wcHandlers = new Map();
  const win = {
    destroyed: false,
    loading: false,
    isDestroyed() {
      return this.destroyed;
    },
    webContents: {
      sent: [],
      isDestroyed: () => false,
      isLoading() {
        return win.loading;
      },
      once(name, fn) {
        wcHandlers.set(name, fn);
      },
      send(channel) {
        this.sent.push(channel);
      }
    }
  };
  const host = {
    app: {
      hidden: 0,
      getPath: () => dir,
      on: () => {},
      hide() {
        this.hidden += 1;
      }
    },
    ipcMain: { handle: (channel, fn) => handlers.set(channel, fn) },
    globalShortcut: {
      register: (acc, onFire) => {
        if (typeof registerImpl === 'function') return registerImpl(acc, onFire, registered);
        registered.push({ acc, onFire });
        return true;
      },
      unregister: (acc) => {
        unregistered.push(acc);
        const i = registered.findIndex((row) => row.acc === acc);
        if (i >= 0) registered.splice(i, 1);
      }
    },
    showMainWindow: () => calls.push('show'),
    hideWindow: () => calls.push('hide-window'),
    getMainWindow: () => win,
    platform
  };
  return { host, handlers, registered, unregistered, calls, win, dir, wcHandlers };
}

describe('threeBreathsHotkeyPolicy', () => {
  it('default is Command+Control+Shift+B and does not collide with sit or T10', () => {
    assert.equal(DEFAULT_THREE_BREATHS_ACCELERATOR, 'Command+Control+Shift+B');
    const ok = validateThreeBreathsAccelerator(DEFAULT_THREE_BREATHS_ACCELERATOR);
    assert.equal(ok.ok, true);
    assert.equal(acceleratorsEqual('Cmd+Shift+Ctrl+B', DEFAULT_THREE_BREATHS_ACCELERATOR), true);
  });

  it('rejects the global sit default and the configured sit accelerator', () => {
    const sitDefault = validateThreeBreathsAccelerator('Command+Control+Shift+S');
    assert.equal(sitDefault.ok, false);
    assert.equal(sitDefault.reason, 'sit-hotkey-conflict');
    const custom = validateThreeBreathsAccelerator('Control+Shift+Command+B', {
      sitAccelerator: 'Command+Control+Shift+B'
    });
    assert.equal(custom.ok, false);
    assert.equal(custom.reason, 'sit-hotkey-conflict');
  });

  it('keeps the sit safety rejects (VoiceOver Control+Option, T10 Control+Shift+Y)', () => {
    assert.equal(validateThreeBreathsAccelerator('Control+Option+B').reason, 'control-option');
    assert.equal(validateThreeBreathsAccelerator('Control+Shift+Y').reason, 't10-reserved');
    assert.equal(validateThreeBreathsAccelerator('').reason, 'empty');
    assert.equal(validateThreeBreathsAccelerator('B').reason, 'invalid');
  });

  it('falls back to default, or to empty when the default collides with sit', () => {
    assert.equal(
      sorted(resolveThreeBreathsAccelerator('garbage')),
      sorted(DEFAULT_THREE_BREATHS_ACCELERATOR)
    );
    assert.equal(
      resolveThreeBreathsAccelerator('Command+Control+Shift+B', {
        sitAccelerator: 'Command+Control+Shift+B'
      }),
      ''
    );
  });
});

describe('threeBreathsHotkeyPrefs', () => {
  it('stores in its own userData JSON and survives corrupt files', () => {
    const dir = tmpDir();
    assert.equal(path.basename(threeBreathsHotkeyPrefsPath(dir)), 'three-breaths-hotkey.json');
    assert.equal(
      sorted(loadThreeBreathsHotkeyPrefs(dir).accelerator),
      sorted(DEFAULT_THREE_BREATHS_ACCELERATOR)
    );
    const saved = saveThreeBreathsHotkeyPrefs(dir, { accelerator: 'Command+Control+Shift+K' });
    assert.equal(saved.saved, true);
    assert.equal(sorted(loadThreeBreathsHotkeyPrefs(dir).accelerator), sorted('Command+Control+Shift+K'));
    fs.writeFileSync(threeBreathsHotkeyPrefsPath(dir), '{bad');
    assert.equal(
      sorted(loadThreeBreathsHotkeyPrefs(dir).accelerator),
      sorted(DEFAULT_THREE_BREATHS_ACCELERATOR)
    );
    const bad = saveThreeBreathsHotkeyPrefs(dir, { accelerator: 'Command+Control+Shift+S' });
    assert.equal(bad.ok, false);
    assert.equal(bad.reason, 'sit-hotkey-conflict');
  });
});

describe('attachThreeBreathsHotkey', () => {
  it('registers the default on darwin; hotkey shows the window and triggers the renderer', async () => {
    const { host, handlers, registered, calls, win } = mockHost('darwin');
    attachThreeBreathsHotkey(host);
    assert.equal(registered.length, 1);
    assert.equal(sorted(registered[0].acc), sorted(DEFAULT_THREE_BREATHS_ACCELERATOR));
    const snap = await handlers.get('desktop:three-breaths-hotkey-get')();
    assert.deepEqual(
      { registered: snap.registered, available: snap.available },
      { registered: true, available: true }
    );
    registered[0].onFire();
    assert.deepEqual(calls, ['show']);
    assert.deepEqual(win.webContents.sent, ['desktop:three-breaths-trigger']);
  });

  it('tray entry uses the same trigger path', () => {
    const { host, calls, win } = mockHost('darwin');
    const runtime = attachThreeBreathsHotkey(host);
    runtime.triggerFromTray();
    assert.deepEqual(calls, ['show']);
    assert.deepEqual(win.webContents.sent, ['desktop:three-breaths-trigger']);
  });

  it('waits for did-finish-load when the page is still loading', () => {
    const { host, win, wcHandlers } = mockHost('darwin');
    const runtime = attachThreeBreathsHotkey(host);
    win.loading = true;
    runtime.triggerFromTray();
    runtime.triggerFromTray();
    assert.deepEqual(win.webContents.sent, []);
    win.loading = false;
    wcHandlers.get('did-finish-load')();
    assert.deepEqual(win.webContents.sent, ['desktop:three-breaths-trigger']);
  });

  it('does not register on non-darwin', async () => {
    const { host, handlers, registered } = mockHost('linux');
    attachThreeBreathsHotkey(host);
    assert.equal(registered.length, 0);
    const snap = await handlers.get('desktop:three-breaths-hotkey-get')();
    assert.equal(snap.available, false);
  });

  it('does not steal the sit binding when the user set sit to Command+Control+Shift+B', async () => {
    const { host, handlers, registered, dir } = mockHost('darwin');
    fs.writeFileSync(
      path.join(dir, 'global-sit-hotkey.json'),
      JSON.stringify({ accelerator: 'Command+Control+Shift+B' })
    );
    attachThreeBreathsHotkey(host);
    assert.equal(registered.length, 0);
    const snap = await handlers.get('desktop:three-breaths-hotkey-get')();
    assert.equal(snap.registered, false);
  });

  it('set rejects sit conflict and T10, accepts a free accelerator and persists it', async () => {
    const { host, handlers, registered, dir } = mockHost('darwin');
    attachThreeBreathsHotkey(host);
    const set = handlers.get('desktop:three-breaths-hotkey-set');
    const conflict = await set(null, 'Command+Control+Shift+S');
    assert.equal(conflict.ok, false);
    assert.equal(conflict.reason, 'sit-hotkey-conflict');
    const t10 = await set(null, 'Control+Shift+Y');
    assert.equal(t10.reason, 't10-reserved');
    const ok = await set(null, 'Command+Control+Shift+K');
    assert.equal(ok.ok, true);
    assert.equal(ok.saved, true);
    assert.equal(registered.length, 1);
    assert.equal(sorted(registered[0].acc), sorted('Command+Control+Shift+K'));
    assert.equal(
      sorted(loadThreeBreathsHotkeyPrefs(dir).accelerator),
      sorted('Command+Control+Shift+K')
    );
  });

  it('keeps the previous binding when the new registration fails', async () => {
    let allow = true;
    const { host, handlers, registered } = mockHost('darwin', (acc, onFire, list) => {
      if (!allow) return false;
      list.push({ acc, onFire });
      return true;
    });
    attachThreeBreathsHotkey(host);
    allow = false;
    const result = await handlers.get('desktop:three-breaths-hotkey-set')(
      null,
      'Command+Control+Shift+K'
    );
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'register-failed');
    assert.equal(result.registered, true);
    assert.equal(sorted(result.accelerator), sorted(DEFAULT_THREE_BREATHS_ACCELERATOR));
    assert.equal(registered.length, 1);
  });

  it('yield-focus calls app.hide() on macOS and hides the window elsewhere', async () => {
    const mac = mockHost('darwin');
    mac.host.hideWindow = () => mac.calls.push('hide-window');
    attachThreeBreathsHotkey(mac.host);
    const r1 = await mac.handlers.get('desktop:three-breaths-yield-focus')();
    assert.deepEqual(r1, { ok: true, mode: 'app-hide' });
    assert.equal(mac.host.app.hidden, 1);
    assert.deepEqual(mac.calls, []);

    const other = mockHost('linux');
    attachThreeBreathsHotkey(other.host);
    const r2 = await other.handlers.get('desktop:three-breaths-yield-focus')();
    assert.deepEqual(r2, { ok: true, mode: 'window-hide' });
    assert.equal(other.host.app.hidden, 0);
    assert.deepEqual(other.calls, ['hide-window']);
  });

  it('yieldFocusAfterThreeBreaths degrades to noop without hooks', () => {
    assert.deepEqual(yieldFocusAfterThreeBreaths({ platform: 'linux' }), {
      ok: false,
      mode: 'noop'
    });
  });
});

describe('Three Breaths desktop wiring contract', () => {
  it('tray label is localized EN / JA / ZH', () => {
    assert.equal(threeBreathsTrayLabel('en'), 'Three Breaths');
    assert.equal(threeBreathsTrayLabel('ja-JP'), '三息');
    assert.equal(threeBreathsTrayLabel('zh-CN'), '三息清屏');
    assert.equal(threeBreathsTrayLabel(undefined), 'Three Breaths');
  });

  it('preload exposes trigger, get/set and focus-return', () => {
    const preload = fs.readFileSync(path.join(desktopDir, 'preload.js'), 'utf8');
    assert.match(preload, /desktop:three-breaths-trigger/);
    assert.match(preload, /desktop:three-breaths-hotkey-get/);
    assert.match(preload, /desktop:three-breaths-hotkey-set/);
    assert.match(preload, /desktop:three-breaths-yield-focus/);
    assert.match(preload, /desktop:global-sit-hotkey-get/);
  });

  it('main attaches the runtime and adds the tray entry; module is packed', () => {
    const main = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
    assert.match(main, /attachThreeBreathsHotkey\(/);
    assert.match(main, /threeBreathsTrayLabel\(/);
    assert.match(main, /triggerFromTray/);
    const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
    assert.ok(pkg.build.files.includes('threeBreathsHotkey/**/*.js'));
  });
});
