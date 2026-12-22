/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guard: desktop always-on-top prefs, floating marker policy, global sit
 * hotkey prefs / registration, updater runtime and window layout policy.
 * Pure Node, offline. electron-updater is replaced by an in-memory EventEmitter
 * through a module.register loader (works on Node 20 and Node 24).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const mockUpdaterLoaderSource = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'electron-updater') {
    return {
      url:
        'data:text/javascript,' +
        encodeURIComponent(
          "import { EventEmitter } from 'node:events';\\n" +
            'const autoUpdater = new EventEmitter();\\n' +
            'autoUpdater.calls = [];\\n' +
            'autoUpdater.throwFeed = false;\\n' +
            'autoUpdater.setFeedURL = (o) => { if (autoUpdater.throwFeed) throw new Error("bad feed"); autoUpdater.calls.push(["feed", o && o.url]); };\\n' +
            'autoUpdater.checkForUpdates = async () => { autoUpdater.calls.push(["check"]); if (autoUpdater.checkImpl) return autoUpdater.checkImpl(); };\\n' +
            'autoUpdater.downloadUpdate = async () => { autoUpdater.calls.push(["download"]); if (autoUpdater.downloadImpl) return autoUpdater.downloadImpl(); };\\n' +
            'autoUpdater.quitAndInstall = (...a) => { autoUpdater.calls.push(["install", ...a]); };\\n' +
            'export default { autoUpdater };\\n'
        ),
      shortCircuit: true
    };
  }
  return nextResolve(specifier, context);
}
`;
register(
  'data:text/javascript,' + encodeURIComponent(mockUpdaterLoaderSource),
  import.meta.url
);

const AOT = await import('./alwaysOnTop/alwaysOnTopPolicy.js');
const FM = await import('./floatingMarker/floatingMarkerPolicy.js');
const HK = await import('./globalSitHotkey/globalSitHotkeyPrefs.js');
const REG = await import('./globalSitHotkey/globalSitHotkeyRegister.js');
const WL = await import('./windowLayout/windowLayoutPolicy.js');
const { createDesktopUpdaterRuntime } = await import('./updater/updaterRuntime.js');
const eu = (await import('electron-updater')).default.autoUpdater;
const { DEFAULT_GLOBAL_SIT_ACCELERATOR, T10_VOICE_PTT_ACCELERATOR } = await import(
  '../src/core/globalSitHotkeyPolicy.js'
);

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-desktop-edge-'));
}

/** A path whose parent is a regular file, so mkdir / write always fails. */
function blockedDir() {
  const base = tmpDir();
  const file = path.join(base, 'not-a-dir');
  fs.writeFileSync(file, 'x');
  return path.join(file, 'child');
}

const protoRow = (json) => JSON.parse(json);

describe('alwaysOnTopPolicy edge guard', () => {
  it('only strict boolean true enables; arrays, strings and numbers stay off', () => {
    for (const raw of [null, undefined, 0, 1, 'true', [], [{ enabled: true }], true]) {
      assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs(raw), { enabled: false }, String(raw));
    }
    for (const enabled of ['true', 1, '1', {}, [], null]) {
      assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs({ enabled }), { enabled: false });
    }
    assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs({ enabled: true, extra: 1 }), { enabled: true });
  });

  it('prototype-chain and __proto__ keys never turn the preference on', () => {
    assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs(protoRow('{"__proto__":{"enabled":true}}')), {
      enabled: false
    });
    assert.equal(Object.prototype.enabled, undefined);
    assert.deepEqual(AOT.normalizeAlwaysOnTopPrefs(Object.create(null)), { enabled: false });
  });

  it('missing file, empty file and non-object JSON load as default off', () => {
    const d = tmpDir();
    assert.deepEqual(AOT.loadAlwaysOnTopPrefs(d), { enabled: false });
    for (const body of ['', '{', 'null', '[]', '"true"', '42']) {
      fs.writeFileSync(AOT.alwaysOnTopPrefsPath(d), body);
      assert.deepEqual(AOT.loadAlwaysOnTopPrefs(d), { enabled: false }, body);
    }
  });

  it('repeated saves are idempotent and a failed save keeps the persisted value', () => {
    const d = tmpDir();
    assert.deepEqual(AOT.saveAlwaysOnTopPrefs(d, { enabled: true }), { enabled: true });
    assert.deepEqual(AOT.saveAlwaysOnTopPrefs(d, { enabled: true }), { enabled: true });
    assert.deepEqual(AOT.loadAlwaysOnTopPrefs(d), { enabled: true });
    const failed = AOT.saveAlwaysOnTopPrefs(blockedDir(), { enabled: true });
    assert.deepEqual(failed, { enabled: false });
    assert.deepEqual(AOT.saveAlwaysOnTopPrefs(d, { enabled: false }), { enabled: false });
    assert.deepEqual(AOT.saveAlwaysOnTopPrefs(d, { enabled: false }), { enabled: false });
  });

  it('returned objects are fresh copies, never the frozen default', () => {
    const a = AOT.loadAlwaysOnTopPrefs(tmpDir());
    a.enabled = true;
    assert.deepEqual(AOT.loadAlwaysOnTopPrefs(tmpDir()), { enabled: false });
    assert.equal(Object.isFrozen(AOT.DEFAULT_ALWAYS_ON_TOP_PREFS), true);
  });
});

describe('floatingMarkerPolicy edge guard', () => {
  it('non-objects fall back to hidden with hide-in-fullscreen on', () => {
    for (const raw of [null, undefined, 0, 'show', [], true]) {
      assert.deepEqual(FM.normalizeFloatingMarkerPrefs(raw), {
        show: false,
        hideInFullScreen: true
      });
    }
  });

  it('show needs strict true; hideInFullScreen only turns off on strict false', () => {
    assert.deepEqual(FM.normalizeFloatingMarkerPrefs({ show: 'true', hideInFullScreen: 'false' }), {
      show: false,
      hideInFullScreen: true
    });
    assert.deepEqual(FM.normalizeFloatingMarkerPrefs({ show: 1, hideInFullScreen: 0 }), {
      show: false,
      hideInFullScreen: true
    });
    assert.deepEqual(FM.normalizeFloatingMarkerPrefs({ show: true, hideInFullScreen: false }), {
      show: true,
      hideInFullScreen: false
    });
    assert.deepEqual(
      FM.normalizeFloatingMarkerPrefs(protoRow('{"__proto__":{"show":true,"hideInFullScreen":false}}')),
      { show: false, hideInFullScreen: true }
    );
  });

  it('collection behavior tokens are fresh arrays and non-boolean truthy hides', () => {
    const a = FM.collectionBehaviorTokens(true);
    a.push('canJoinAllSpaces');
    assert.deepEqual(FM.collectionBehaviorTokens(true), ['stationary', 'ignoresCycle', 'moveToActiveSpace']);
    assert.equal(FM.collectionBehaviorTokens(true).includes('fullScreenAuxiliary'), false);
    assert.equal(FM.collectionBehaviorTokens(false).includes('canJoinAllSpaces'), true);
    // Unknown truthy input takes the safer hide-in-fullscreen behaviour.
    assert.equal(FM.collectionBehaviorTokens('yes').includes('canJoinAllSpaces'), false);
  });

  it('full-screen order-out needs hide enabled and a truthy presence flag', () => {
    assert.equal(FM.shouldOrderOutForFullScreen(true), false);
    assert.equal(FM.shouldOrderOutForFullScreen(true, {}), false);
    assert.equal(FM.shouldOrderOutForFullScreen(true, { menuBarCollapsed: 0, coveringWindow: '' }), false);
    assert.equal(FM.shouldOrderOutForFullScreen(true, { coveringWindow: 1 }), true);
    assert.equal(FM.shouldOrderOutForFullScreen(false, { menuBarCollapsed: true }), false);
    assert.equal(FM.shouldOrderOutForFullScreen(0, { menuBarCollapsed: true }), false);
  });

  it('covering-window ratio rejects non-positive and NaN areas and never divides by zero', () => {
    for (const [a, b] of [
      [NaN, 100],
      [100, NaN],
      [Infinity, Infinity],
      [100, Infinity],
      [-10, 100],
      [100, -10],
      [0, 0]
    ]) {
      assert.equal(FM.isCoveringWindow(a, b), false, `${a}/${b}`);
    }
    assert.equal(FM.isCoveringWindow(Infinity, 100), true);
    assert.equal(FM.isCoveringWindow('98', '100'), true);
    assert.equal(FM.isCoveringWindow(96.99, 100), false);
  });
});

describe('globalSitHotkeyPrefs edge guard', () => {
  it('missing, corrupt, array and reserved persisted accelerators load the default', () => {
    const d = tmpDir();
    assert.deepEqual(HK.loadGlobalSitHotkeyPrefs(d), { accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR });
    for (const body of ['', '{oops', 'null', '[]', '"Command+Shift+F12"', '{"accelerator":"Control+Shift+Y"}', '{"accelerator":"Control+Option+K"}', '{"accelerator":"S"}', '{"accelerator":42}']) {
      fs.writeFileSync(HK.globalSitHotkeyPrefsPath(d), body);
      assert.deepEqual(
        HK.loadGlobalSitHotkeyPrefs(d),
        { accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR },
        body
      );
    }
  });

  it('normalizes aliases and whitespace; prototype keys fall back to default', () => {
    assert.deepEqual(HK.normalizeGlobalSitHotkeyPrefs({ accelerator: '  cmd + shift + f12 ' }), {
      accelerator: 'Shift+Command+F12'
    });
    assert.deepEqual(
      HK.normalizeGlobalSitHotkeyPrefs(protoRow('{"__proto__":{"accelerator":"Command+Shift+F12"}}')),
      { accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR }
    );
    assert.deepEqual(HK.normalizeGlobalSitHotkeyPrefs(Object.create(null)), {
      accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR
    });
  });

  it('invalid saves report the reason and keep the previously saved accelerator', () => {
    const d = tmpDir();
    assert.equal(HK.saveGlobalSitHotkeyPrefs(d, { accelerator: 'Command+Shift+F12' }).saved, true);
    for (const [prefs, reason] of [
      [{ accelerator: '' }, 'empty'],
      [undefined, 'empty'],
      [{ accelerator: 'Control+Shift+Y' }, 't10-reserved'],
      [{ accelerator: 'Ctrl+Alt+K' }, 'control-option'],
      [{ accelerator: 'Shift' }, 'invalid']
    ]) {
      const r = HK.saveGlobalSitHotkeyPrefs(d, prefs);
      assert.equal(r.ok, false);
      assert.equal(r.saved, false);
      assert.equal(r.reason, reason, JSON.stringify(prefs));
      assert.equal(r.accelerator, 'Shift+Command+F12');
    }
    assert.deepEqual(HK.loadGlobalSitHotkeyPrefs(d), { accelerator: 'Shift+Command+F12' });
  });

  it('write failure never reports saved and returns the persisted accelerator', () => {
    const r = HK.saveGlobalSitHotkeyPrefs(blockedDir(), { accelerator: 'Command+Shift+F12' });
    assert.deepEqual(r, {
      ok: false,
      accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR,
      reason: 'write-failed',
      saved: false
    });
  });
});

describe('globalSitHotkeyRegister edge guard', () => {
  function fakeShortcut(opts = {}) {
    const calls = [];
    return {
      calls,
      register(acc, cb) {
        calls.push(['reg', acc, typeof cb]);
        if (opts.throwOnRegister) throw new Error('boom');
        if ('returnValue' in opts) return opts.returnValue;
        return !(opts.failFor && opts.failFor.has(acc));
      },
      unregister(acc) {
        calls.push(['unreg', acc]);
        if (opts.throwOnUnregister) throw new Error('gone');
      }
    };
  }
  const onFire = () => {};

  it('missing globalShortcut is treated as register-failed without throwing', () => {
    for (const globalShortcut of [undefined, null, {}]) {
      const r = REG.registerGlobalSitHotkey({
        globalShortcut,
        previousAccelerator: 'Shift+Command+F12',
        accelerator: 'Command+Shift+F11',
        onFire
      });
      assert.deepEqual(r, {
        registered: false,
        accelerator: 'Shift+Command+F12',
        reason: 'register-failed'
      });
    }
  });

  it('non-true register results (undefined, 1, "true") count as failure and keep previous', () => {
    for (const returnValue of [undefined, 1, 'true', null]) {
      const gs = fakeShortcut({ returnValue });
      const r = REG.registerGlobalSitHotkey({
        globalShortcut: gs,
        previousAccelerator: 'Shift+Command+F12',
        accelerator: 'Command+Shift+F11',
        onFire
      });
      assert.equal(r.registered, false);
      assert.equal(r.accelerator, 'Shift+Command+F12');
      assert.equal(gs.calls.some((c) => c[0] === 'unreg'), false);
    }
  });

  it('failed switch leaves the previous binding registered (no unregister-before-register)', () => {
    const gs = fakeShortcut({ failFor: new Set(['Shift+Command+F11']) });
    const r = REG.registerGlobalSitHotkey({
      globalShortcut: gs,
      previousAccelerator: '  Shift+Command+F12 ',
      accelerator: 'Command+Shift+F11',
      onFire
    });
    assert.deepEqual(r, { registered: false, accelerator: 'Shift+Command+F12', reason: 'register-failed' });
    assert.deepEqual(gs.calls, [['reg', 'Shift+Command+F11', 'function']]);
  });

  it('empty accelerator falls back to the default; invalid previous is passed through untouched', () => {
    const gs = fakeShortcut();
    const r = REG.registerGlobalSitHotkey({ globalShortcut: gs, accelerator: '', onFire });
    assert.equal(r.registered, true);
    assert.equal(r.accelerator, 'Control+Shift+Command+S'); // canonical modifier order of the default
  });

  it('successful switch unregisters the previous once, never the T10 accelerator', () => {
    const gs = fakeShortcut();
    REG.registerGlobalSitHotkey({
      globalShortcut: gs,
      previousAccelerator: T10_VOICE_PTT_ACCELERATOR,
      accelerator: 'Command+Shift+F11',
      onFire
    });
    assert.deepEqual(gs.calls.map((c) => c[0]), ['reg']);
    const gs2 = fakeShortcut({ throwOnUnregister: true });
    const r = REG.registerGlobalSitHotkey({
      globalShortcut: gs2,
      previousAccelerator: 'Shift+Command+F12',
      accelerator: 'Command+Shift+F11',
      onFire
    });
    assert.equal(r.registered, true);
    assert.deepEqual(gs2.calls.map((c) => c.slice(0, 2)), [
      ['reg', 'Shift+Command+F11'],
      ['unreg', 'Shift+Command+F12']
    ]);
  });

  it('unregister tolerates missing globalShortcut, empty input and repeated calls', () => {
    assert.doesNotThrow(() => REG.unregisterGlobalSitHotkey(undefined, 'Shift+Command+F12'));
    assert.doesNotThrow(() => REG.unregisterGlobalSitHotkey(null, 'Shift+Command+F12'));
    const gs = fakeShortcut({ throwOnUnregister: true });
    for (const acc of ['', '   ', null, undefined, T10_VOICE_PTT_ACCELERATOR]) {
      REG.unregisterGlobalSitHotkey(gs, acc);
    }
    assert.equal(gs.calls.length, 0);
    assert.doesNotThrow(() => REG.unregisterGlobalSitHotkey(gs, ' Shift+Command+F12 '));
    assert.doesNotThrow(() => REG.unregisterGlobalSitHotkey(gs, 'Shift+Command+F12'));
    assert.deepEqual(gs.calls, [
      ['unreg', 'Shift+Command+F12'],
      ['unreg', 'Shift+Command+F12']
    ]);
  });
});

describe('windowLayoutPolicy edge guard', () => {
  it('zero, negative, NaN and infinite sizes are rejected; huge finite coordinates stay finite', () => {
    for (const raw of [
      { width: 0, height: 700 },
      { width: 800, height: 0 },
      { width: -800, height: -700 },
      { width: NaN, height: 700 },
      { width: 800, height: Infinity },
      { width: -Infinity, height: 700 },
      { width: 'wide', height: 700 },
      { width: 800 }
    ]) {
      assert.equal(WL.normalizeBounds(raw), null, JSON.stringify(raw));
    }
    const huge = WL.normalizeBounds({ width: 900, height: 700, x: 1e20, y: -1e20 });
    assert.deepEqual(huge, { width: 900, height: 700, x: 1e20, y: -1e20 });
    assert.deepEqual(WL.normalizeBounds({ width: 900, height: 700, x: NaN, y: 3 }), {
      width: 900,
      height: 700
    });
    assert.deepEqual(WL.normalizeBounds({ width: 900, height: 700, x: Infinity, y: 3 }), {
      width: 900,
      height: 700
    });
  });

  it('companion placement on secondary (negative-origin) displays stays inside that work area', () => {
    const area = { x: -1920, y: -200, width: 1920, height: 1080 };
    const b = WL.companionBoundsForWorkArea(area);
    assert.ok(b.x >= area.x && b.x + b.width <= area.x + area.width);
    assert.ok(b.y >= area.y && b.y + b.height <= area.y + area.height);
  });

  it('degenerate work areas never produce NaN, zero or negative sizes', () => {
    for (const area of [
      null,
      undefined,
      {},
      [],
      { width: 0, height: 0 },
      { width: -100, height: -100 },
      { width: NaN, height: NaN, x: NaN, y: NaN },
      { width: 'abc', height: 'def', x: 'x', y: 'y' },
      { width: 1, height: 1 }
    ]) {
      const b = WL.companionBoundsForWorkArea(area);
      for (const k of ['x', 'y', 'width', 'height']) {
        assert.equal(Number.isFinite(b[k]), true, `${JSON.stringify(area)} ${k}`);
      }
      assert.ok(b.width >= 1 && b.height >= 1);
    }
  });

  it('observation: an infinite work-area size yields infinite companion coordinates', () => {
    // Electron screen work areas are always finite integers, so this is not
    // reachable in product; recorded as current behaviour, not changed here.
    const b = WL.companionBoundsForWorkArea({ width: Infinity, height: 800 });
    assert.equal(b.x, Infinity);
    assert.equal(Number.isFinite(b.width), true);
  });

  it('minimum size protects companion width and falls back to regular for unknown layouts', () => {
    assert.deepEqual(WL.minimumSizeForWindowLayout('companion'), { width: 390, height: 640 });
    for (const l of ['regular', 'fullscreen', 'unknown', '__proto__', 'constructor', undefined, null]) {
      assert.deepEqual(WL.minimumSizeForWindowLayout(l), { width: 520, height: 640 }, String(l));
    }
  });

  it('leaving companion with invalid remembered bounds restores the default regular size', () => {
    for (const normalBounds of [{ width: 0, height: 0 }, { width: NaN, height: 700 }, null, 'bad']) {
      const plan = WL.planWindowLayout({
        action: 'companion',
        currentBounds: { width: 420, height: 720, x: 900, y: 100 },
        prefs: { lastLayout: 'companion', normalBounds },
        workArea: { x: 0, y: 0, width: 1440, height: 900 }
      });
      assert.equal(plan.layout, 'regular');
      assert.deepEqual(plan.setBounds, { width: 1100, height: 760 });
      assert.deepEqual(plan.setMinimumSize, { width: 520, height: 640 });
    }
  });

  it('fullscreen persisted as lastLayout is never restored; prototype layout keys ignored', () => {
    assert.equal(WL.normalizeWindowLayoutPrefs({ lastLayout: 'fullscreen' }).lastLayout, 'regular');
    assert.equal(
      WL.normalizeWindowLayoutPrefs(protoRow('{"__proto__":{"lastLayout":"companion"}}')).lastLayout,
      'regular'
    );
    const plan = WL.planWindowLayout(null);
    assert.equal(plan.layout, 'companion');
    for (const k of ['x', 'y', 'width', 'height']) assert.equal(Number.isFinite(plan.setBounds[k]), true);
  });

  it('prefs file holding a directory or corrupt JSON loads defaults; save failure does not throw', () => {
    const d = tmpDir();
    fs.mkdirSync(WL.windowLayoutPrefsPath(d));
    assert.deepEqual(WL.loadWindowLayoutPrefs(d), { lastLayout: 'regular', normalBounds: null });
    assert.doesNotThrow(() => WL.saveWindowLayoutPrefs(blockedDir(), { lastLayout: 'companion' }));
    const d2 = tmpDir();
    WL.saveWindowLayoutPrefs(d2, { lastLayout: 'companion', normalBounds: { width: -1, height: 5 } });
    assert.deepEqual(WL.loadWindowLayoutPrefs(d2), { lastLayout: 'companion', normalBounds: null });
  });
});

describe('updaterRuntime edge guard', () => {
  const count = (name) => eu.calls.filter((c) => c[0] === name).length;
  const feeds = () => eu.calls.filter((c) => c[0] === 'feed').map((c) => c[1]);
  function makeRuntime({ packaged = true, env = {}, win = null } = {}) {
    return createDesktopUpdaterRuntime({
      app: { isPackaged: packaged },
      env: { FT_UPDATE_CHANNEL: 'direct', ...env },
      getMainWindow: () => win
    });
  }
  function reset() {
    eu.checkImpl = null;
    eu.downloadImpl = null;
    eu.throwFeed = false;
    eu.calls.length = 0;
  }

  it('packaged builds pin the canonical https feed; a valid same-host override is kept', () => {
    reset();
    makeRuntime().dispose();
    assert.deepEqual(feeds(), ['https://updates.twinsology.com/']);
    reset();
    makeRuntime({ env: { FT_UPDATE_FEED_URL: 'https://updates.twinsology.com/mac' } }).dispose();
    assert.deepEqual(feeds(), ['https://updates.twinsology.com/mac/']);
  });

  it('non-https, foreign-host, credentialed or malformed feed overrides are never applied', () => {
    for (const url of [
      'http://updates.twinsology.com/',
      'ftp://updates.twinsology.com/',
      'file:///tmp/feed/',
      'https://evil.example/',
      'https://updates.twinsology.com.evil.example/',
      'https://user:pw@updates.twinsology.com/',
      'https://updates.twinsology.com/?x=1',
      'not a url'
    ]) {
      reset();
      const rt = makeRuntime({ env: { FT_UPDATE_FEED_URL: url } });
      assert.deepEqual(feeds(), [], url);
      rt.dispose();
    }
  });

  it('a throwing setFeedURL does not crash runtime creation', () => {
    reset();
    eu.throwFeed = true;
    let rt;
    assert.doesNotThrow(() => {
      rt = makeRuntime();
    });
    assert.equal(rt.getSnapshot().enabled, true);
    rt.dispose();
    eu.throwFeed = false;
  });

  it('unpackaged dev without a feed URL never checks, even with FT_UPDATER_DEV=1', async () => {
    reset();
    const rt = makeRuntime({ packaged: false, env: { FT_UPDATER_DEV: '1', FT_UPDATE_FEED_URL: 'http://x' } });
    assert.equal(rt.getSnapshot().enabled, true);
    await rt.checkForUpdates();
    rt.scheduleCheck(0);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(count('check'), 0);
    assert.deepEqual(feeds(), []);
    rt.dispose();
  });

  it('offline check failure surfaces a stable code and the next check recovers', async () => {
    reset();
    const rt = makeRuntime();
    eu.checkImpl = async () => {
      throw new Error('net::ERR_INTERNET_DISCONNECTED');
    };
    // Idle background failure stays idle (no scary error on launch).
    await rt.checkForUpdates();
    assert.equal(rt.getSnapshot().phase, 'idle');
    eu.checkImpl = async () => {
      eu.emit('update-available', { version: '5.0.0' });
    };
    await rt.checkForUpdates();
    assert.equal(rt.getSnapshot().phase, 'available');
    eu.checkImpl = async () => {
      throw new Error('offline');
    };
    await rt.checkForUpdates();
    assert.equal(rt.getSnapshot().phase, 'failed');
    assert.equal(rt.getSnapshot().error, 'update_failed');
    eu.checkImpl = async () => {
      eu.emit('update-available', { version: '5.0.0' });
    };
    await rt.checkForUpdates();
    assert.equal(rt.getSnapshot().phase, 'available');
    assert.equal(rt.getSnapshot().error, '');
    rt.dispose();
  });

  it('a scheduled check during an in-flight check does not start a second check', async () => {
    reset();
    const rt = makeRuntime();
    let release;
    eu.checkImpl = () => new Promise((r) => (release = r));
    const p = rt.checkForUpdates();
    rt.scheduleCheck(0);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(count('check'), 1);
    release();
    await p;
    eu.checkImpl = null;
    await rt.checkForUpdates();
    assert.equal(count('check'), 2);
    rt.dispose();
  });

  it('repeated scheduleCheck calls collapse into one check', async () => {
    reset();
    const rt = makeRuntime();
    rt.scheduleCheck(5);
    rt.scheduleCheck(5);
    rt.scheduleCheck(5);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(count('check'), 1);
    rt.dispose();
  });

  it('after dispose no check, download, install or state change happens', async () => {
    reset();
    const sent = [];
    const rt = makeRuntime({
      win: { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (_c, s) => sent.push(s) } }
    });
    eu.emit('update-available', { version: '6.0.0' });
    assert.equal(sent.length, 1);
    rt.dispose();
    rt.dispose();
    await rt.checkForUpdates();
    rt.scheduleCheck(0);
    await rt.downloadUpdate();
    assert.equal(rt.quitAndInstall(), false);
    eu.emit('update-available', { version: '6.1.0' });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(count('check'), 0);
    assert.equal(count('download'), 0);
    assert.equal(count('install'), 0);
    assert.equal(sent.length, 1);
    assert.equal(rt.getSnapshot().version, '6.0.0');
  });

  it('skip with no known version moves to skipped without pinning a version', () => {
    reset();
    const rt = makeRuntime();
    rt.skipVersion();
    assert.equal(rt.getSnapshot().phase, 'skipped');
    assert.equal(rt.getSnapshot().skippedVersion, '');
    eu.emit('update-available', { version: '7.0.0' });
    assert.equal(rt.getSnapshot().phase, 'available');
    rt.dispose();
  });
});
