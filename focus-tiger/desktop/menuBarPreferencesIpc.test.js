/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  attachMenuBarPreferencesIpc,
  MENU_BAR_PREFERENCES_CHANNELS as C,
  MENU_BAR_PREFERENCES_FILE,
  validateMenuBarPreferences
} from './menuBarPreferencesIpc.js';
import { createWidgetAndWallpaperSenderGuard } from './widgetAndWallpaperIpc.js';
import { attachGlobalSitHotkey } from './globalSitHotkey/globalSitHotkeyIpc.js';
import {
  createMenuBarBackgroundPracticeCoordinator,
  MENU_BAR_MUTE_SYNC_CHANNEL,
  MENU_BAR_MUTE_CHANGED_CHANNEL
} from './menuBarPopover/menuBarBackgroundPractice.js';
import { createMenuBarPopoverStateController } from './menuBarPopover/popoverState.js';
import { coordinateTrayTitle } from './trayTodaySat/trayPracticeCountdown.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const mainSrc = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(dir, 'preload.js'), 'utf8');
const popoverSrc = fs.readFileSync(path.join(dir, 'menuBarPopover', 'popoverWindow.js'), 'utf8');

const DEFAULTS = Object.freeze({
  showTrayCountdown: true,
  syncMute: true,
  presetId: 'default',
  accelerator: 'Command+Control+Shift+S'
});
const CHANGED = Object.freeze({
  showTrayCountdown: false,
  syncMute: false,
  presetId: 'option-shift',
  accelerator: 'Option+Shift+S'
});
const SECRET = 'EIO secret /Users/private-person/Library/preferences Electron stack';
const plain = (v) => JSON.parse(JSON.stringify(v));
const failure = (errorCode) => ({ ok: false, status: 'failed', errorCode });

let root;
beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'menubar-prefs-')); });
afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });

function loadPreload(invoke) {
  const exposed = {};
  new Function('require', preloadSrc)((id) => {
    assert.equal(id, 'electron');
    return {
      contextBridge: { exposeInMainWorld(name, value) { exposed[name] = value; } },
      ipcRenderer: { sendSync: () => false, invoke, on() {}, removeListener() {} }
    };
  });
  return exposed.desktopShell;
}

function harness(options = {}) {
  const handlers = new Map();
  const calls = [];
  const sent = [];
  const shortcuts = new Map();
  const applied = [];
  const ipcMain = {
    handle(channel, fn) {
      assert.equal(handlers.has(channel), false, channel);
      handlers.set(channel, fn);
    },
    removeHandler(channel) { handlers.delete(channel); }
  };
  const frame = { url: 'focus-tiger://app/index.html?product=1' };
  const wc = { mainFrame: frame, isDestroyed: () => false, send: (ch, p) => sent.push({ ch, p }) };
  const win = { webContents: wc, isDestroyed: () => false };
  let event = { sender: wc, senderFrame: frame };
  let dev = false;
  const blocked = new Set();
  const platform = options.platform ?? 'darwin';
  const hotkey = attachGlobalSitHotkey({
    app: { getPath: () => root, on() {} },
    ipcMain,
    platform,
    globalShortcut: {
      register(accelerator, fn) {
        if (blocked.has(accelerator) || shortcuts.has(accelerator)) return false;
        shortcuts.set(accelerator, fn);
        return true;
      },
      unregister(accelerator) { shortcuts.delete(accelerator); }
    },
    showMainWindow() {},
    navigatePractice() {}
  });

  const tray = {
    title: '',
    destroyed: false,
    isDestroyed() { return this.destroyed; },
    setTitle(title) {
      if (this.error) throw this.error;
      this.title = title;
    },
    setToolTip() {}
  };
  const controller = createMenuBarPopoverStateController();
  const context = {
    attachMenuBarPreferencesIpc: (deps) => attachMenuBarPreferencesIpc({
      ...deps,
      platform,
      getHotkeyRuntime: options.noHotkey ? () => null : deps.getHotkeyRuntime,
      applyPreferences: (prefs) => {
        applied.push(plain(prefs));
        return deps.applyPreferences(prefs);
      },
      ...(options.fs ? { fs: options.fs } : {})
    }),
    createWidgetAndWallpaperSenderGuard,
    ipcMain,
    app: { getPath: () => root, getLocale: () => 'en' },
    mainWindow: win,
    isDevMode: () => dev,
    globalSitHotkeyRuntime: hotkey,
    menuBarPreferencesRuntime: null,
    menuBarPracticeCoordinator: null,
    menuBarPopoverRuntime: { controller, setLocale() {}, setSessionState() {} },
    tray,
    productLocaleId: 'en',
    resolveTrayMenuLocale: () => 'en',
    getPopoverCopy: () => ({ tooltip: 'Samatia' }),
    trayTodaySatRuntime: null,
    trayWeekendReviewRuntime: null,
    coordinateTrayTitle,
    process: { platform },
    DESKTOP_DISPLAY_NAME: 'Samatia',
    lastTrayTodaySatLabel: null
  };
  vm.createContext(context);
  const registration = mainSrc.match(/menuBarPreferencesRuntime = attachMenuBarPreferencesIpc\(\{[\s\S]*?\n  \}\);/);
  assert.ok(registration, 'desktop/main.js registers menu bar preferences IPC');
  const trayFn = mainSrc.match(/function applyTrayChrome\(\) \{[\s\S]*?\n\}/);
  assert.ok(trayFn);
  // vm script let/const declarations are lexical; expose the runtime through a function wrapper.
  vm.runInContext(
    "function install() {\n" + registration[0] + "\nreturn menuBarPreferencesRuntime;\n}\n" + trayFn[0],
    context
  );
  context.menuBarPreferencesRuntime = context.install();

  const enabled = () => context.menuBarPreferencesRuntime.isMuteSyncEnabled();
  const coordinator = createMenuBarBackgroundPracticeCoordinator({
    ipcMain,
    popoverRuntime: context.menuBarPopoverRuntime,
    getMainWindow: () => win,
    showMainWindow() {},
    navigatePractice() {},
    onTrayRefresh: () => context.applyTrayChrome(),
    isMuteSyncEnabled: enabled
  });
  context.menuBarPracticeCoordinator = coordinator;
  coordinator.applyRendererState({ active: true, mode: 'sit', remainingSec: 90, totalSec: 120 });

  const api = loadPreload(async (channel, ...args) => {
    calls.push({ channel, args });
    assert.equal(handlers.has(channel), true, channel);
    return handlers.get(channel)(event, ...args);
  });

  return {
    context, handlers, calls, sent, shortcuts, blocked, applied, tray, controller,
    coordinator, hotkey, frame, wc, win, api,
    call: (channel, ...args) => handlers.get(channel)(event, ...args),
    setEvent(next) { event = next; },
    setDev(value) { dev = value; }
  };
}

describe('menu bar preferences IPC', () => {
  it('wires the preload methods, main process and packaging allowlist', async () => {
    const h = harness();
    assert.equal(C.update, 'desktop:menubar-preferences-update');
    assert.equal(typeof h.api.updateMenuBarPreferences, 'function');
    const result = await h.api.updateMenuBarPreferences({ ...DEFAULTS });
    assert.equal(result.ok, true);
    assert.deepEqual(h.calls[0], { channel: C.update, args: [{ ...DEFAULTS }] });
    assert.match(mainSrc, /import \{ attachMenuBarPreferencesIpc \} from '\.\/menuBarPreferencesIpc\.js';/);
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    assert.ok(pkg.build.files.includes('menuBarPreferencesIpc.js'));
    assert.equal((mainSrc.match(/isMuteSyncEnabled: \(\) => menuBarPreferencesRuntime\?\.isMuteSyncEnabled\(\) !== false/g) || []).length, 2);
  });

  it('allows only the main window top-level product page on both channels', async () => {
    const h = harness();
    const trusted = { sender: h.wc, senderFrame: h.frame };
    const rejected = [
      undefined,
      {},
      { sender: { mainFrame: h.frame }, senderFrame: h.frame },
      { sender: h.wc, senderFrame: { url: h.frame.url } },
      { sender: h.wc, senderFrame: null }
    ];
    for (const event of rejected) {
      const get = await h.handlers.get(C.get)(event);
      const update = await h.handlers.get(C.update)(event, { ...CHANGED });
      assert.deepEqual(get, failure('forbidden'));
      assert.deepEqual(update, failure('forbidden'));
    }
    h.setEvent(trusted);
    for (const url of [
      'https://example.com/index.html',
      'file:///tmp/index.html',
      'focus-tiger://other/index.html',
      'focus-tiger://user:pass@app/index.html',
      'http://127.0.0.1:5173/?product=1',
      'not a url'
    ]) {
      h.frame.url = url;
      assert.deepEqual(plain(await h.api.updateMenuBarPreferences({ ...CHANGED })), failure('forbidden'));
      assert.deepEqual(plain(await h.api.getMenuBarPreferences()), failure('forbidden'));
    }
    h.frame.url = 'focus-tiger://app.evil/index.html';
    assert.deepEqual(plain(await h.call(C.update, { ...CHANGED })), failure('forbidden'));
    assert.equal(h.applied.length, 0);

    h.setDev(true);
    h.frame.url = 'http://127.0.0.1:5173/?product=1';
    assert.equal((await h.api.getMenuBarPreferences()).ok, true);
    h.frame.url = 'http://localhost:5173/?product=1';
    assert.deepEqual(plain(await h.api.getMenuBarPreferences()), failure('forbidden'));

    h.setDev(false);
    h.frame.url = 'focus-tiger://app/index.html?product=1';
    h.win.isDestroyed = () => true;
    assert.deepEqual(plain(await h.api.updateMenuBarPreferences({ ...CHANGED })), failure('forbidden'));
  });

  it('strictly rejects malformed, unknown, missing and out-of-range fields', async () => {
    const h = harness();
    const missing = { ...DEFAULTS };
    delete missing.syncMute;
    const accessor = { ...DEFAULTS };
    Object.defineProperty(accessor, 'syncMute', { enumerable: true, get() { throw new Error(SECRET); } });
    const bad = [
      undefined, null, [], 'default', 1, true, {}, missing, accessor,
      { ...DEFAULTS, extra: true },
      { ...DEFAULTS, showTrayCountdown: 'true' },
      { ...DEFAULTS, showTrayCountdown: 1 },
      { ...DEFAULTS, syncMute: null },
      { ...DEFAULTS, presetId: 'custom' },
      { ...DEFAULTS, presetId: '__proto__' },
      { ...DEFAULTS, presetId: 2 },
      { ...DEFAULTS, accelerator: 'Control+Option+S' },
      { ...DEFAULTS, accelerator: 'Option+Shift+S' },
      { ...DEFAULTS, accelerator: 99 },
      Object.assign(Object.create({ inherited: true }), DEFAULTS),
      JSON.parse(JSON.stringify(DEFAULTS).slice(0, -1) + ',"__proto__":{"polluted":true}}'),
      new Proxy({ ...DEFAULTS }, {})
    ];
    for (const payload of bad) {
      assert.deepEqual(plain(await h.call(C.update, payload)), failure('invalid_payload'));
    }
    assert.deepEqual(plain(await h.call(C.update, { ...DEFAULTS }, { ...CHANGED })), failure('invalid_payload'));
    assert.deepEqual(plain(await h.call(C.get, 'extra')), failure('invalid_payload'));
    assert.equal(h.applied.length, 0);
    assert.deepEqual([...h.shortcuts.keys()], ['Control+Shift+Command+S']);
    assert.equal(fs.existsSync(path.join(root, MENU_BAR_PREFERENCES_FILE)), false);
    assert.deepEqual(validateMenuBarPreferences({ ...CHANGED }), CHANGED);
  });

  it('applies live tray countdown, mute sync and global hotkey changes and restores them', async () => {
    const h = harness();
    assert.equal(h.tray.title, '1:30');
    await h.call(MENU_BAR_MUTE_SYNC_CHANNEL, { muted: true });
    assert.equal(h.controller.getState().muted, true);

    const result = plain(await h.api.updateMenuBarPreferences({ ...CHANGED }));
    assert.deepEqual(result, { ok: true, status: 'applied', saved: true, preferences: CHANGED });
    assert.deepEqual(h.applied, [CHANGED]);
    assert.equal(h.tray.title, '');
    assert.deepEqual([...h.shortcuts.keys()], ['Option+Shift+S']);

    await h.call(MENU_BAR_MUTE_SYNC_CHANNEL, { muted: false });
    assert.equal(h.controller.getState().muted, true, 'main window no longer changes popover mute');
    h.coordinator.handlePopoverMuteChanged(true);
    assert.equal(h.sent.length, 0);
    h.coordinator.applyRendererState({ active: true, mode: 'sit', remainingSec: 80, totalSec: 120 });
    assert.equal(h.tray.title, '', 'later timer updates keep the countdown hidden');

    const restarted = attachMenuBarPreferencesIpc({
      ipcMain: { handle() {} },
      getUserDataDir: () => root,
      getHotkeyRuntime: () => h.hotkey,
      platform: 'darwin'
    });
    assert.deepEqual(restarted.getPreferences(), { showTrayCountdown: false, syncMute: false });
    assert.deepEqual(plain(await h.api.getMenuBarPreferences()), { ok: true, preferences: CHANGED });

    await h.api.updateMenuBarPreferences({ ...DEFAULTS });
    assert.equal(h.tray.title, '1:20');
    assert.equal(h.controller.getState().muted, false, 'reenabling sync adopts the main window state');
    assert.deepEqual([...h.shortcuts.keys()], ['Control+Shift+Command+S']);
    h.coordinator.handlePopoverMuteChanged(true);
    assert.deepEqual(h.sent, [{ ch: MENU_BAR_MUTE_CHANGED_CHANNEL, p: { muted: true } }]);
  });

  it('stops the popover toggle from notifying the main window while mute sync is off', () => {
    const block = popoverSrc.match(/ipcMain\.handle\('menubar-popover:toggle-mute',[\s\S]*?\n    \}\);/);
    assert.ok(block);
    let handler;
    let enabled = false;
    const sent = [];
    const callbacks = [];
    const controller = createMenuBarPopoverStateController();
    vm.runInNewContext(block[0], {
      ipcMain: { handle(_ch, fn) { handler = fn; } },
      isFromPopover: () => true,
      controller,
      opts: { isMuteSyncEnabled: () => enabled },
      onMuteChanged: (muted) => callbacks.push(muted),
      getMainWindow: () => ({
        isDestroyed: () => false,
        webContents: { isDestroyed: () => false, send: (ch, p) => sent.push({ ch, p }) }
      })
    });
    handler({});
    assert.equal(sent.length, 0);
    assert.equal(callbacks.length, 0);
    enabled = true;
    handler({});
    assert.equal(sent.length, 1);
    assert.deepEqual(callbacks, [false]);
  });

  it('keeps previous settings when the new shortcut is unavailable', async () => {
    const h = harness();
    h.blocked.add('Option+Shift+S');
    assert.deepEqual(plain(await h.api.updateMenuBarPreferences({ ...CHANGED })), failure('hotkey_failed'));
    assert.equal(h.tray.title, '1:30');
    assert.equal(h.applied.length, 0);
    assert.deepEqual([...h.shortcuts.keys()], ['Control+Shift+Command+S']);
  });

  it('degrades gently on non-macOS platforms and with missing tray or hotkey runtime', async () => {
    const linux = harness({ platform: 'linux' });
    assert.deepEqual(plain(await linux.api.updateMenuBarPreferences({ ...CHANGED })), {
      ok: false, status: 'unavailable', available: false, errorCode: 'unavailable'
    });
    assert.equal(linux.applied.length, 0);

    const missing = harness({ platform: 'darwin', noHotkey: true });
    assert.equal((await missing.api.updateMenuBarPreferences({ ...CHANGED })).errorCode, 'unavailable');
  });

  it('still applies settings when the tray is absent or destroyed', async () => {
    const h = harness();
    h.context.tray = null;
    assert.equal((await h.api.updateMenuBarPreferences({ ...CHANGED })).ok, true);
    h.context.tray = h.tray;
    h.tray.destroyed = true;
    assert.equal((await h.api.updateMenuBarPreferences({ ...DEFAULTS })).ok, true);
  });

  it('translates tray, hotkey, persistence and preload errors into fixed codes', async () => {
    const h = harness();
    h.tray.error = Object.assign(new Error(SECRET), { code: 'EACCES' });
    const denied = plain(await h.api.updateMenuBarPreferences({ ...CHANGED }));
    assert.deepEqual(denied, failure('permission_denied'));
    assert.deepEqual([...h.shortcuts.keys()], ['Control+Shift+Command+S'], 'rollback restores the previous shortcut');

    h.tray.error = new Error(SECRET);
    assert.deepEqual(plain(await h.api.updateMenuBarPreferences({ ...CHANGED })), failure('apply_failed'));

    h.tray.error = null;
    const original = h.hotkey.setAccelerator;
    h.hotkey.setAccelerator = () => { throw new Error(SECRET); };
    assert.deepEqual(plain(await h.api.updateMenuBarPreferences({ ...CHANGED })), failure('hotkey_failed'));
    h.hotkey.setAccelerator = original;

    const brokenFs = {
      ...fs,
      writeFileSync() { throw new Error(SECRET); }
    };
    const p = harness({ fs: brokenFs });
    const unsaved = plain(await p.api.updateMenuBarPreferences({ ...CHANGED }));
    assert.equal(unsaved.ok, true);
    assert.equal(unsaved.saved, false);
    assert.equal(JSON.stringify(unsaved).includes('private-person'), false);

    const rejecting = loadPreload(async () => { throw new Error(SECRET); });
    assert.deepEqual(plain(await rejecting.updateMenuBarPreferences({ ...DEFAULTS })), failure('apply_failed'));
    assert.deepEqual(plain(await rejecting.getMenuBarPreferences()), failure('read_failed'));

    const leaking = loadPreload(async () => ({
      ok: false, errorCode: SECRET, message: SECRET, stack: SECRET
    }));
    assert.deepEqual(plain(await leaking.updateMenuBarPreferences({ ...DEFAULTS })), failure('apply_failed'));

    h.hotkey.snapshot = () => { throw new Error(SECRET); };
    assert.deepEqual(plain(await h.api.getMenuBarPreferences()), failure('read_failed'));
  });

  it('fails closed when no sender guard is provided and falls back on corrupt saved settings', async () => {
    fs.writeFileSync(path.join(root, MENU_BAR_PREFERENCES_FILE), '{broken');
    const handlers = new Map();
    const runtime = attachMenuBarPreferencesIpc({
      ipcMain: { handle: (ch, fn) => handlers.set(ch, fn) },
      getUserDataDir: () => root
    });
    assert.deepEqual(runtime.getPreferences(), { showTrayCountdown: true, syncMute: true });
    assert.deepEqual(await handlers.get(C.update)({}, { ...DEFAULTS }), failure('forbidden'));
  });
});
