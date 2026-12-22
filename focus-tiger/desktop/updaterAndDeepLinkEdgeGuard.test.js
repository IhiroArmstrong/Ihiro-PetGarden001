/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guard: desktop updater runtime / IPC and practice deep-link classifier.
 * electron-updater is replaced by an in-memory EventEmitter; no network.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// module.register works on Node 20 and Node 24; registerHooks is Node 22.15+ only.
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
            'autoUpdater.autoDownload = true;\\n' +
            'autoUpdater.autoInstallOnAppQuit = true;\\n' +
            'autoUpdater.setFeedURL = (o) => { autoUpdater.calls.push(["feed", o && o.url]); };\\n' +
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


const { createDesktopUpdaterRuntime } = await import('./updater/updaterRuntime.js');
const eu = (await import('electron-updater')).default.autoUpdater;

import { attachDesktopUpdaterIpc } from './updater/updaterIpc.js';
import {
  classifyDesktopDeepLink,
  desktopPracticeLoadUrl
} from './practiceDeepLinkDispatch.js';

const count = (name) => eu.calls.filter((c) => c[0] === name).length;

function makeRuntime({ packaged = true, env = { FT_UPDATE_CHANNEL: 'direct' }, win } = {}) {
  const sent = [];
  const runtime = createDesktopUpdaterRuntime({
    app: { isPackaged: packaged },
    env,
    getMainWindow: () =>
      win === undefined
        ? {
            isDestroyed: () => false,
            webContents: { isDestroyed: () => false, send: (_c, s) => sent.push({ ...s }) }
          }
        : win
  });
  return { runtime, sent };
}

function resetUpdater() {
  eu.checkImpl = null;
  eu.downloadImpl = null;
  eu.calls.length = 0;
}

describe('desktop updater runtime edge guard', () => {
  it('stays disabled for mas / setapp channels and never calls the updater', async () => {
    for (const channel of ['mas', 'setapp']) {
      resetUpdater();
      const { runtime } = makeRuntime({ env: { FT_UPDATE_CHANNEL: channel } });
      assert.equal(runtime.getSnapshot().enabled, false);
      await runtime.checkForUpdates();
      await runtime.downloadUpdate();
      assert.equal(runtime.quitAndInstall(), false);
      runtime.scheduleCheck(0);
      assert.equal(count('check') + count('download') + count('install'), 0);
      assert.equal(eu.listenerCount('update-available'), 0);
      runtime.dispose();
    }
  });

  it('stays disabled in unpackaged dev unless FT_UPDATER_DEV=1', async () => {
    resetUpdater();
    const { runtime } = makeRuntime({ packaged: false });
    assert.equal(runtime.getSnapshot().enabled, false);
    await runtime.checkForUpdates();
    assert.equal(count('check'), 0);
    runtime.dispose();
  });

  it('single-flights concurrent checks', async () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    let release;
    eu.checkImpl = () => new Promise((r) => (release = r));
    const a = runtime.checkForUpdates();
    const b = runtime.checkForUpdates();
    const c = runtime.checkForUpdates();
    release();
    await Promise.all([a, b, c]);
    assert.equal(count('check'), 1);
    runtime.dispose();
  });

  it('recovers from a rejected check with a stable error code and allows the next check', async () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    eu.checkImpl = async () => {
      eu.emit('update-available', { version: '2.0.0' });
    };
    await runtime.checkForUpdates();
    assert.equal(runtime.getSnapshot().phase, 'available');
    eu.checkImpl = async () => {
      throw new Error('net::ERR_INTERNET_DISCONNECTED /Users/me/secret');
    };
    await runtime.checkForUpdates();
    const snap = runtime.getSnapshot();
    assert.equal(snap.phase, 'failed');
    assert.equal(snap.error, 'update_failed');
    assert.doesNotMatch(JSON.stringify(snap), /ERR_INTERNET|Users/);
    eu.checkImpl = async () => {
      eu.emit('update-available', { version: '2.0.0' });
    };
    await runtime.checkForUpdates();
    assert.equal(count('check'), 3);
    runtime.dispose();
  });

  it('single-flights concurrent downloads, sanitizes failures and retries from failed', async () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    eu.emit('update-available', { version: '2.0.0', urgency: 'optional' });
    assert.equal(runtime.getSnapshot().phase, 'available');

    let release;
    eu.downloadImpl = () => new Promise((r) => (release = r));
    const d1 = runtime.downloadUpdate();
    const d2 = runtime.downloadUpdate();
    assert.equal(runtime.getSnapshot().phase, 'downloading');
    release();
    await Promise.all([d1, d2]);
    assert.equal(count('download'), 1);

    // downloading again while not available/failed is ignored
    await runtime.downloadUpdate();
    assert.equal(count('download'), 1);

    eu.emit('update-available', { version: '2.0.1' });
    eu.downloadImpl = async () => {
      throw new Error('ENOSPC: no space left on device, write /Users/me/cache');
    };
    await runtime.downloadUpdate();
    assert.equal(runtime.getSnapshot().phase, 'failed');
    assert.equal(runtime.getSnapshot().error, 'update_failed');

    eu.downloadImpl = async () => {
      eu.emit('download-progress', { percent: Number.NaN });
      assert.equal(runtime.getSnapshot().progressPercent, null);
      eu.emit('download-progress', { percent: 150.4 });
      assert.equal(runtime.getSnapshot().progressPercent, 100);
      eu.emit('download-progress', { percent: -20 });
      assert.equal(runtime.getSnapshot().progressPercent, 0);
      eu.emit('download-progress', undefined);
      assert.equal(runtime.getSnapshot().progressPercent, null);
      eu.emit('update-downloaded', { version: '2.0.1' });
    };
    await runtime.downloadUpdate();
    assert.equal(runtime.getSnapshot().phase, 'readyToInstall');
    assert.equal(runtime.quitAndInstall(), true);
    assert.deepEqual(eu.calls.find((c) => c[0] === 'install'), ['install', false, true]);
    runtime.dispose();
  });

  it('does not install before readyToInstall and ignores updater errors while idle', () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    assert.equal(runtime.quitAndInstall(), false);
    eu.emit('error', new Error('background check failed'));
    assert.equal(runtime.getSnapshot().phase, 'idle');
    eu.emit('update-available', {});
    assert.equal(runtime.quitAndInstall(), false);
    assert.equal(count('install'), 0);
    runtime.dispose();
  });

  it('honours a skipped version until a different version is offered', () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    eu.emit('update-available', { version: '3.0.0' });
    runtime.skipVersion();
    assert.equal(runtime.getSnapshot().phase, 'skipped');
    eu.emit('update-available', { version: '3.0.0' });
    assert.equal(runtime.getSnapshot().phase, 'skipped');
    eu.emit('update-available', { version: '3.1.0' });
    assert.equal(runtime.getSnapshot().phase, 'available');
    assert.equal(runtime.getSnapshot().version, '3.1.0');
    runtime.dispose();
  });

  it('tolerates missing, destroyed or throwing window targets and returns copies of the snapshot', () => {
    resetUpdater();
    for (const win of [
      null,
      { isDestroyed: () => true, webContents: { send() { throw new Error('no'); } } },
      { isDestroyed: () => false, webContents: null },
      { isDestroyed: () => false, webContents: { isDestroyed: () => true, send() { throw new Error('no'); } } }
    ]) {
      const { runtime } = makeRuntime({ win });
      assert.doesNotThrow(() => eu.emit('update-available', { version: '4.0.0' }));
      const snap = runtime.getSnapshot();
      snap.phase = 'tampered';
      assert.notEqual(runtime.getSnapshot().phase, 'tampered');
      runtime.dispose();
    }
  });

  it('falls back to the default delay for invalid scheduleCheck values and cancels timers on dispose', async () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    for (const bad of [Number.NaN, -5, 'soon', null, Infinity]) {
      runtime.scheduleCheck(bad);
    }
    runtime.scheduleCheck(5);
    runtime.dispose();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(count('check'), 0);
    assert.equal(eu.listenerCount('download-progress'), 0);
    assert.equal(eu.listenerCount('error'), 0);
    assert.equal(runtime.quitAndInstall(), false);
    assert.deepEqual(await runtime.downloadUpdate(), runtime.getSnapshot());
  });
});

describe('desktop updater IPC edge guard', () => {
  function fakeIpc() {
    const handlers = new Map();
    return {
      handlers,
      handle(ch, fn) {
        if (handlers.has(ch)) throw new Error('duplicate ' + ch);
        handlers.set(ch, fn);
      },
      removeHandler(ch) {
        handlers.delete(ch);
      }
    };
  }

  it('re-attaches cleanly and detaches all six channels', () => {
    const ipcMain = fakeIpc();
    const runtime = {
      getSnapshot: () => ({ phase: 'idle' }),
      checkForUpdates: async () => ({}),
      downloadUpdate: async () => ({}),
      quitAndInstall: () => false,
      skipVersion: () => ({}),
      applyFakePhase: () => {}
    };
    attachDesktopUpdaterIpc({ ipcMain, runtime, isDevMode: () => false });
    assert.equal(ipcMain.handlers.size, 6);
    const detach = attachDesktopUpdaterIpc({ ipcMain, runtime, isDevMode: () => false });
    assert.equal(ipcMain.handlers.size, 6);
    detach();
    assert.equal(ipcMain.handlers.size, 0);
  });

  it('rejects fake state outside dev mode and normalizes odd payloads in dev mode', () => {
    resetUpdater();
    const { runtime } = makeRuntime();
    const prod = fakeIpc();
    attachDesktopUpdaterIpc({ ipcMain: prod, runtime, isDevMode: () => false });
    assert.throws(
      () => prod.handlers.get('desktop:updater-fake-state')({}, { phase: 'readyToInstall' }),
      /updater_fake_state_dev_only/
    );
    assert.equal(runtime.getSnapshot().phase, 'idle');

    const dev = fakeIpc();
    attachDesktopUpdaterIpc({ ipcMain: dev, runtime, isDevMode: () => true });
    const fake = dev.handlers.get('desktop:updater-fake-state');
    for (const payload of [null, undefined, 'downloading', 5, ['failed'], { phase: 7 }, { phase: '   ' }]) {
      const snap = fake({}, payload);
      assert.equal(snap.phase, 'available', JSON.stringify(payload));
    }
    assert.equal(fake({}, { phase: ' failed ' }).phase, 'failed');
    assert.equal(fake({}, { phase: 'failed' }).error, 'download_failed');
    assert.equal(fake({}, { phase: 'unknown-phase' }).phase, 'idle');
    runtime.dispose();
  });
});

describe('practice deep link dispatch edge guard', () => {
  it('treats non-string and hostile inputs as foreign without throwing', () => {
    for (const raw of [null, undefined, 0, 1, true, {}, [], () => {}, 'focus-tiger://', 'focus-tiger:/app?start=sit']) {
      let out;
      assert.doesNotThrow(() => {
        out = classifyDesktopDeepLink(raw);
      });
      assert.equal(out.kind, 'foreign', String(raw));
      assert.equal(out.search, '');
    }
  });

  it('never lets path segments or encoded junk change the production load origin', () => {
    const traversal = classifyDesktopDeepLink('focus-tiger://app/../../etc/passwd?start=sit&min=5');
    assert.equal(traversal.search, '?start=sit&min=5');
    for (const search of [traversal.search, '?x=../../', null, undefined, '']) {
      const url = desktopPracticeLoadUrl(search);
      assert.equal(url.startsWith('focus-tiger://app/index.html?'), true);
      assert.equal(new URL(url).host, 'app');
    }
    assert.equal(desktopPracticeLoadUrl('?a=1', { isDev: true }), 'http://127.0.0.1:5173/?a=1');
  });

  it('discards out-of-range, non-numeric and duplicated start/min values', () => {
    for (const q of [
      'start=sit&min=-1',
      'start=sit&min=0',
      'start=sit&min=1e9',
      'start=sit&min=NaN',
      'start=sit&min=Infinity',
      'start=sit',
      'start=sit%00&min=5',
      'min=5'
    ]) {
      const kind = classifyDesktopDeepLink('focus-tiger://app/?' + q).kind;
      assert.notEqual(kind, 'practice', q);
      assert.equal(['discard', 'open'].includes(kind), true, q + ' -> ' + kind);
    }
  });

  it('bounds practiceShare ids to 10..32 alphanumerics and keeps checkout precedence', () => {
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=abcdefghij').kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(32)).kind, 'practiceShare');
    for (const id of ['a'.repeat(9), 'a'.repeat(33), 'abcdefghi-', 'abc%2Fdefghij', '%2e%2e%2fetcpasswd']) {
      assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + id).kind, 'open', id);
    }
  });

  it('rejects look-alike hosts, ports and schemes', () => {
    for (const raw of [
      'focus-tiger://app.evil/?start=sit&min=5',
      'focus-tiger://evil/?start=sit&min=5',
      'focus-tiger://app:1234/?start=sit&min=5',
      'focus-tigers://app/?start=sit&min=5',
      'https://app/?start=sit&min=5',
      'file:///etc/passwd?start=sit'
    ]) {
      assert.equal(classifyDesktopDeepLink(raw).kind, 'foreign', raw);
    }
  });
});
