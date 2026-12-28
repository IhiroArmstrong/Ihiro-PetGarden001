/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Desktop hardening: P1-2 tray icon path, P1-4 / P2-5/9/10 fault tolerance,
// P2-6/7/11/12/13 IPC error codes, stderr stripping, URL allowlists.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { isAllowedExternalUrl, stableCloudErrorDetail } from './ipcGuard.js';
import { resolveTrayIconPath } from './trayPolicy.js';
import {
  isAllowedGuidedMeditationDownloadUrl,
  registerGuidedMeditationIpc,
  stableGuidedMeditationDetail
} from './guidedMeditation/guidedMeditationIpc.js';
import { mapTtsFailureReason } from './systemTts/ttsProvider.js';
import {
  startMacosSpeechSpeak,
  startMacosSpeechTranscribe
} from './voiceInput/macosSpeechNative.js';

// registerHooks is Node 22.15+ only; a static named import crashes the whole
// file on Node 20. Keep the in-thread registerHooks path on Node 22+, and on
// Node 20 install the same resolve hook through module.register (Node 20.6+),
// so the electron-updater stub and every assertion still run on both.
const nodeModule = await import('node:module');

async function installElectronUpdaterStub(stubSource) {
  const stubUrl = 'data:text/javascript,' + encodeURIComponent(stubSource);
  if (typeof nodeModule.registerHooks === 'function') {
    const hooks = nodeModule.registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === 'electron-updater') {
          return { url: stubUrl, shortCircuit: true };
        }
        return nextResolve(specifier, context);
      }
    });
    return () => hooks.deregister();
  }
  const loaderSource =
    'export async function resolve(specifier, context, nextResolve) {\n' +
    '  if (specifier === "electron-updater") {\n' +
    '    return { url: ' + JSON.stringify(stubUrl) + ', shortCircuit: true };\n' +
    '  }\n' +
    '  return nextResolve(specifier, context);\n' +
    '}\n';
  nodeModule.register(
    'data:text/javascript,' + encodeURIComponent(loaderSource),
    import.meta.url
  );
  // module.register has no deregister handle; the stubbed module stays cached.
  return () => {};
}

const releaseElectronUpdaterStub = await installElectronUpdaterStub(`
        import { EventEmitter } from 'node:events';
        const autoUpdater = new EventEmitter();
        autoUpdater.autoDownload = true;
        autoUpdater.autoInstallOnAppQuit = true;
        autoUpdater.setFeedURL = () => {};
        autoUpdater.checkForUpdates = async () => { throw new Error('net::ERR_INTERNET_DISCONNECTED at https://updates'); };
        autoUpdater.downloadUpdate = async () => {};
        autoUpdater.quitAndInstall = () => {};
        globalThis.__ftAutoUpdater = autoUpdater;
        export default { autoUpdater };
      `);
const { createDesktopUpdaterRuntime } = await import('./updater/updaterRuntime.js');
releaseElectronUpdaterStub();

const desktopDir = path.dirname(fileURLToPath(import.meta.url));
const mainSrc = readFileSync(path.join(desktopDir, 'main.js'), 'utf8');

describe('P1-2 tray icon path', () => {
  const desktop = '/Applications/Samatia.app/Contents/Resources/app/desktop';
  it('packaged reads dist/icons next to main.js; dev reads public/icons', () => {
    const seen = [];
    const existsSync = (p) => {
      seen.push(p);
      return true;
    };
    assert.equal(
      resolveTrayIconPath({ desktopDir: desktop, isPackaged: true, existsSync }),
      path.join(desktop, 'dist', 'icons', 'pwa-192.png')
    );
    assert.equal(
      resolveTrayIconPath({ desktopDir: '/repo/focus-tiger/desktop', isPackaged: false, existsSync }),
      path.join('/repo/focus-tiger/desktop', '..', 'public', 'icons', 'pwa-192.png')
    );
    assert.equal(seen.length, 2);
  });

  it('returns null (no throw) when the icon is missing or existsSync throws', () => {
    assert.equal(
      resolveTrayIconPath({ desktopDir: desktop, isPackaged: true, existsSync: () => false }),
      null
    );
    assert.equal(
      resolveTrayIconPath({
        desktopDir: desktop,
        isPackaged: false,
        existsSync: () => {
          throw new Error('EACCES');
        }
      }),
      null
    );
  });

  it('main.js uses the resolver and degrades to an empty image', () => {
    assert.match(mainSrc, /resolveTrayIconPath\(\{\s*desktopDir: __dirname,\s*isPackaged: app\.isPackaged/);
    assert.match(mainSrc, /if \(!iconPath\) return nativeImage\.createEmpty\(\)/);
    assert.doesNotMatch(mainSrc, /path\.join\(__dirname, '\.\.', 'public', 'icons', 'pwa-192\.png'\)/);
  });
});

describe('P1-4 / P2-5/9/10 main-process fault tolerance', () => {
  it('main.js installs uncaughtException and unhandledRejection log guards', () => {
    assert.match(mainSrc, /process\.on\('uncaughtException'/);
    assert.match(mainSrc, /process\.on\('unhandledRejection'/);
    assert.doesNotMatch(mainSrc, /showErrorBox/);
  });

  it('main.js guards will-redirect with the same navigation rule', () => {
    assert.match(mainSrc, /win\.webContents\.on\('will-navigate', guardNavigation\)/);
    assert.match(mainSrc, /win\.webContents\.on\('will-redirect', guardNavigation\)/);
  });

  it('custom protocol decodeURIComponent is wrapped and returns 400', () => {
    assert.match(
      mainSrc,
      /try \{\s*pathname = decodeURIComponent\(url\.pathname \|\| '\/'\);\s*\} catch \{\s*[^]*?status: 400/
    );
  });

  it('floating marker helper child listens for error events', () => {
    const src = readFileSync(path.join(desktopDir, 'floatingMarker', 'floatingMarkerNative.js'), 'utf8');
    assert.match(src, /child\.on\('error'/);
  });
});

describe('P2-6/7 speech + TTS user messages drop low-level detail', () => {
  it('TTS mapping never appends detail / stderr', () => {
    const crashed = mapTtsFailureReason({ error: 'helper_crashed', detail: 'exit 134 stderr: boom' });
    assert.equal(crashed, 'Speech helper crashed before finishing.');
    const other = mapTtsFailureReason({ error: 'spawn ENOENT', detail: '/x/helper' });
    assert.equal(other, 'System TTS failed. Please try again.');
  });
});

describe('P2 cloud-post stable error detail', () => {
  it('keeps snake_case server codes and replaces raw text', () => {
    assert.equal(stableCloudErrorDetail('wrong_passphrase', 'cloud_http_error'), 'wrong_passphrase');
    assert.equal(stableCloudErrorDetail('practice_backup_disabled', 'cloud_http_error'), 'practice_backup_disabled');
    assert.equal(stableCloudErrorDetail('HTTP 503', 'cloud_http_error'), 'cloud_http_error');
    assert.equal(stableCloudErrorDetail('rate limited', 'cloud_http_error'), 'cloud_http_error');
    assert.equal(stableCloudErrorDetail(undefined, 'cloud_http_error'), 'cloud_http_error');
    assert.equal(stableCloudErrorDetail({ a: 1 }, 'cloud_http_error'), 'cloud_http_error');
  });

  it('main.js cloud-post no longer builds `HTTP ${status}` or forwards err.message', () => {
    const start = mainSrc.indexOf("ipcMain.handle('desktop:cloud-post'");
    const block = mainSrc.slice(start, mainSrc.indexOf("ipcMain.handle('desktop:version'"));
    assert.doesNotMatch(block, /HTTP \$\{/);
    assert.doesNotMatch(block, /detail: err instanceof Error \? err\.message/);
    assert.match(block, /detail: 'cloud_network_error'/);
  });
});

describe('P2-11 guided meditation download URL allowlist', () => {
  it('allows only https media.twinsology.com', () => {
    assert.equal(isAllowedGuidedMeditationDownloadUrl('https://media.twinsology.com/v1/a.m4a'), true);
    assert.equal(isAllowedGuidedMeditationDownloadUrl('https://MEDIA.twinsology.com/v1/a.mp4'), true);
    for (const bad of [
      'http://media.twinsology.com/v1/a.m4a',
      'https://evil.example/a.m4a',
      'https://media.twinsology.com.evil.example/a.m4a',
      'https://sub.media.twinsology.com/a.m4a',
      'https://user:pw@media.twinsology.com/a.m4a',
      'https://media.twinsology.com:8443/a.m4a',
      'file:///etc/passwd',
      'http://127.0.0.1:8787/a.m4a',
      'not a url',
      '',
      null
    ]) {
      assert.equal(isAllowedGuidedMeditationDownloadUrl(bad), false, String(bad));
    }
  });

  it('IPC fetch rejects non-allowlisted URLs before any download', async () => {
    const handlers = new Map();
    registerGuidedMeditationIpc(
      { handle: (channel, fn) => handlers.set(channel, fn) },
      { getUserDataDir: () => '/nonexistent-ft-test' }
    );
    const res = await handlers.get('desktop:guided-meditation-fetch')(
      { sender: { send: () => {} } },
      {
        lessonId: 'concepts-habits-intro',
        objectHash: 'testhash',
        kind: 'audio',
        url: 'https://example.test/a.m4a'
      }
    );
    assert.deepEqual(res, { ok: false, detail: 'guided_meditation_url_blocked' });
  });

  it('stable detail keeps codes and drops raw exception text', () => {
    assert.equal(
      stableGuidedMeditationDetail(new Error('guided_meditation_sha256_mismatch'), 'x'),
      'guided_meditation_sha256_mismatch'
    );
    assert.equal(stableGuidedMeditationDetail(new Error('model_download_http_404'), 'x'), 'model_download_http_404');
    assert.equal(stableGuidedMeditationDetail(new Error('fetch failed'), 'guided_meditation_fetch_failed'), 'guided_meditation_fetch_failed');
    assert.equal(stableGuidedMeditationDetail('oops', 'guided_meditation_fetch_failed'), 'guided_meditation_fetch_failed');
  });
});

describe('P2-12 external URL loopback only in dev', () => {
  it('denies loopback http unless allowLocalHttp is true', () => {
    assert.equal(isAllowedExternalUrl('http://localhost:5173/'), false);
    assert.equal(isAllowedExternalUrl('http://localhost:5173/', { allowLocalHttp: false }), false);
    assert.equal(isAllowedExternalUrl('http://localhost:5173/', { allowLocalHttp: 'yes' }), false);
    assert.equal(isAllowedExternalUrl('http://localhost:5173/', { allowLocalHttp: true }), true);
    assert.equal(isAllowedExternalUrl('https://samatia.app/', {}), true);
  });

  it('main.js ties loopback allowance to !app.isPackaged', () => {
    assert.match(mainSrc, /allowLocalHttp: !app\.isPackaged/);
    assert.equal((mainSrc.match(/isAllowedExternalUrl\(url, externalUrlPolicy\(\)\)/g) || []).length, 3);
  });
});

describe('P2-13 macos speech helper synchronous spawn failures', () => {
  const boom = () => {
    throw new Error('spawn EAGAIN');
  };
  it('transcribe returns child null with a settled failure', async () => {
    const session = startMacosSpeechTranscribe('en-US', 5, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: boom
    });
    assert.equal(session.child, null);
    const result = await session.finished;
    assert.equal(result.ok, false);
    assert.equal(result.json.error, 'helper_crashed');
  });

  it('speak returns child null with settled started/finished failures', async () => {
    const session = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: boom
    });
    assert.equal(session.child, null);
    const started = await session.started;
    assert.equal(started.ok, false);
    const finished = await session.finished;
    assert.equal(finished.ok, false);
  });
});

describe('updater error snapshot uses a stable code', () => {
  it('check failure stores update_failed instead of raw exception text', async () => {
    const runtime = createDesktopUpdaterRuntime({
      app: { isPackaged: true },
      env: { FT_UPDATE_CHANNEL: 'direct' },
      getMainWindow: () => null
    });
    // Move out of idle with a version so onUpdaterError records the failure.
    globalThis.__ftAutoUpdater.emit('update-available', { version: '1.2.3' });
    assert.equal(runtime.getSnapshot().phase, 'available');
    const snap = await runtime.checkForUpdates();
    runtime.dispose();
    assert.equal(snap.phase, 'failed');
    assert.equal(snap.error, 'update_failed');
    assert.doesNotMatch(String(snap.error || ''), /ERR_INTERNET|https:/);
  });
});
