/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import {
  readLocalBackupCompanionFiles,
  writeLocalBackupCompanionFiles
} from './companion/localBackupCompanionFiles.js';
import {
  readYinPersonalMemoryState,
  retrieveYinMemorySummariesForL3Generate,
  retrieveYpeMemoriesForL3Generate,
  setYinPersonalMemoryConsent,
  recordYinPersonalMemoryOptOut
} from './companion/yinPersonalMemoryPersistence.js';
import { spawnInputRhythmHelper } from './inputRhythm/inputRhythmNative.js';
import { createInputRhythmSensorBridge } from './inputRhythm/sensorBridge.js';
import { attachSystemTtsIpc } from './systemTts/systemTtsIpc.js';
import { attachDesktopUpdaterIpc } from './updater/updaterIpc.js';
import {
  parseMacosSpeechHelperJsonLines,
  parseMacosSpeechHelperStdout,
  runMacosSpeechHelper,
  startMacosSpeechSpeak,
  stopMacosSpeechSpeak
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
        autoUpdater.checkForUpdates = async () => {};
        autoUpdater.downloadUpdate = async () => {};
        autoUpdater.quitAndInstall = () => {};
        export default { autoUpdater };
      `);
const { createDesktopUpdaterRuntime } = await import('./updater/updaterRuntime.js');
releaseElectronUpdaterStub();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createFakeChildProcess() {
  const child = new EventEmitter();
  const stdout = new EventEmitter();
  stdout.setEncoding = () => {};
  const stderr = new EventEmitter();
  stderr.setEncoding = () => {};
  stderr.resume = () => {};
  const stdin = new EventEmitter();
  stdin.destroyed = false;
  stdin.writableEnded = false;
  stdin.written = [];
  stdin.write = (chunk) => {
    stdin.written.push(chunk);
    return true;
  };
  stdin.end = () => {
    stdin.writableEnded = true;
  };
  child.stdout = stdout;
  child.stderr = stderr;
  child.stdin = stdin;
  child.killed = false;
  child.kill = () => {
    child.killed = true;
  };
  return child;
}

describe('Wave 11-N desktop updater / IPC / speech / persistence boundaries', () => {
  it('localBackupCompanionFiles rejects invalid userDataDir and unserializable payloads without throwing or corrupting files', async () => {
    const readBad = await readLocalBackupCompanionFiles(/** @type {any} */ (null));
    assert.deepEqual(readBad, { yinPersonalMemory: null });

    const writeBadDir = await writeLocalBackupCompanionFiles(/** @type {any} */ (''), {
      yinPersonalMemory: { ok: true }
    });
    assert.equal(writeBadDir.ok, false);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-backup-companion-'));
    try {
      const writeUnserializable = await writeLocalBackupCompanionFiles(dir, {
        yinPersonalMemory: () => 'fn'
      });
      assert.equal(writeUnserializable.ok, false);
      const memPath = path.join(dir, 'companion-l2', 'yin-personal-memory.json');
      assert.equal(fs.existsSync(memPath), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('yinPersonalMemoryPersistence guards null opts and serializes concurrent read-modify-write updates', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-ypm-persist-'));
    try {
      const summaries = await retrieveYinMemorySummariesForL3Generate(
        dir,
        'hello',
        /** @type {any} */ (null)
      );
      assert.ok(Array.isArray(summaries));
      const full = await retrieveYpeMemoriesForL3Generate(
        dir,
        'hello',
        /** @type {any} */ (null)
      );
      assert.ok(Array.isArray(full.summaries));

      const empty = await readYinPersonalMemoryState(/** @type {any} */ (''));
      assert.equal(empty.consent, null);

      await Promise.all([
        setYinPersonalMemoryConsent(dir, true),
        recordYinPersonalMemoryOptOut(dir, { turnId: 'turn-concurrent-1', scope: 'turn' })
      ]);
      const finalState = await readYinPersonalMemoryState(dir);
      assert.equal(finalState.consent, 'granted');
      assert.equal(
        finalState.rememberOptOuts.some((o) => o.turnId === 'turn-concurrent-1'),
        true
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('spawnInputRhythmHelper handles child error events without crashing and notifies onExit once', () => {
    const fakeChild = createFakeChildProcess();
    let exitCount = 0;
    const child = spawnInputRhythmHelper(
      { onExit: () => { exitCount += 1; } },
      {
        platform: 'darwin',
        ensureBuilt: () => true,
        spawn: () => fakeChild
      }
    );
    assert.equal(child, fakeChild);
    assert.doesNotThrow(() => {
      fakeChild.emit('error', new Error('ENOENT'));
      fakeChild.emit('exit', 1);
    });
    assert.equal(exitCount, 1);
  });

  it('sensorBridge ignores stale helper onExit/onDenied after restart so new child is not orphaned', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-sensor-gen-'));
    try {
      const children = [];
      const handlerSets = [];
      const bridge = createInputRhythmSensorBridge({
        userDataDir: dir,
        platform: 'darwin',
        spawnHelper: (handlers) => {
          const c = {
            killed: false,
            killCalls: 0,
            kill() {
              this.killed = true;
              this.killCalls += 1;
            }
          };
          children.push(c);
          handlerSets.push(handlers);
          return c;
        }
      });

      bridge.setEnabled(true);
      assert.equal(children.length, 1);
      handlerSets[0].onSample({ switches: 1, keys: 5, backs: 0 });
      assert.equal(bridge.snapshot().helperAlive, true);

      // Restart spawns child #2 while child #1 exit arrives asynchronously
      bridge.setEnabled(true);
      assert.equal(children.length, 2);
      handlerSets[1].onSample({ switches: 1, keys: 2, backs: 0 });
      assert.equal(bridge.snapshot().helperAlive, true);

      // Stale child #1 emits late exit & denied — must NOT clobber child #2
      handlerSets[0].onExit();
      handlerSets[0].onDenied('stale_denied');
      assert.equal(bridge.snapshot().helperAlive, true);
      assert.equal(bridge.snapshot().lastDenied, null);

      bridge.dispose();
      assert.equal(children[1].killCalls, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('preload survives sendSync errors and still exposes window.desktopShell', () => {
    const preloadSrc = readFileSync(path.join(__dirname, 'preload.js'), 'utf8');
    let exposedName = '';
    let exposedApi = null;
    const listeners = new Map();
    const mockElectron = {
      contextBridge: {
        exposeInMainWorld(name, api) {
          exposedName = name;
          exposedApi = api;
        }
      },
      ipcRenderer: {
        sendSync() {
          throw new Error('ipc_sync_unavailable');
        },
        invoke: async () => null,
        on(ch) {
          listeners.set(ch, (listeners.get(ch) || 0) + 1);
        },
        removeListener(ch) {
          listeners.set(ch, Math.max(0, (listeners.get(ch) || 0) - 1));
        }
      }
    };
    const runner = new Function('require', preloadSrc);
    assert.doesNotThrow(() => runner(() => mockElectron));
    assert.equal(exposedName, 'desktopShell');
    assert.equal(exposedApi?.isDesktop, true);

    const off = exposedApi.updater.onState(() => {});
    assert.equal(listeners.get('desktop:updater-state'), 1);
    off();
    off();
    assert.equal(listeners.get('desktop:updater-state'), 0);
  });

  it('systemTtsIpc guards missing webContents and allows safe re-attach via removeHandler', async () => {
    const handlers = new Map();
    const removed = [];
    const ipcMain = {
      handle(ch, fn) {
        if (handlers.has(ch)) throw new Error(`duplicate handler: ${ch}`);
        handlers.set(ch, fn);
      },
      removeHandler(ch) {
        removed.push(ch);
        handlers.delete(ch);
      }
    };
    const winWithNullWebContents = { isDestroyed: () => false, webContents: null };
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => winWithNullWebContents });
    assert.doesNotThrow(() => {
      attachSystemTtsIpc({ ipcMain, getMainWindow: () => winWithNullWebContents });
    });
    assert.ok(removed.includes('desktop:system-tts-gate'));
    const gateHandler = handlers.get('desktop:system-tts-gate');
    await assert.doesNotReject(() => gateHandler({}, 'en-US'));
  });

  it('updaterIpc safely handles null-prototype phase payload and supports detach/re-attach', () => {
    const handlers = new Map();
    const ipcMain = {
      handle(ch, fn) {
        if (handlers.has(ch)) throw new Error(`duplicate handler: ${ch}`);
        handlers.set(ch, fn);
      },
      removeHandler(ch) {
        handlers.delete(ch);
      }
    };
    let lastPhase = '';
    const runtime = {
      getSnapshot: () => ({ phase: lastPhase }),
      checkForUpdates: async () => ({}),
      downloadUpdate: async () => ({}),
      quitAndInstall: () => false,
      skipVersion: () => ({}),
      applyFakePhase: (p) => { lastPhase = p; }
    };
    const detach = attachDesktopUpdaterIpc({
      ipcMain,
      runtime,
      isDevMode: () => true
    });
    const fakeHandler = handlers.get('desktop:updater-fake-state');
    assert.doesNotThrow(() => {
      fakeHandler({}, { phase: Object.create(null) });
    });
    assert.equal(lastPhase, 'available');
    assert.equal(typeof detach, 'function');
    detach();
    assert.equal(handlers.size, 0);
  });

  it('updaterRuntime cancels fake download timer on dispose and prevents post-dispose ghost transitions', async () => {
    const sent = [];
    const runtime = createDesktopUpdaterRuntime({
      app: { isPackaged: false },
      env: { FT_UPDATER_DEV: '1', FT_UPDATE_CHANNEL: 'direct' },
      getMainWindow: () => ({
        isDestroyed: () => false,
        webContents: {
          isDestroyed: () => false,
          send: (_ch, snap) => sent.push(snap)
        }
      })
    });

    runtime.applyFakePhase('available');
    await runtime.downloadUpdate();
    assert.equal(runtime.getSnapshot().phase, 'downloading');

    runtime.dispose();
    const sentAtDispose = sent.length;

    await new Promise((r) => setTimeout(r, 480));
    assert.equal(runtime.getSnapshot().phase, 'downloading');
    assert.equal(sent.length, sentAtDispose);
  });

  it('macosSpeechNative resolves started on child error, handles split chunks, and guards stopMacosSpeechSpeak & non-object JSON', async () => {
    assert.equal(parseMacosSpeechHelperStdout('[1,2,3]', 0, '').ok, false);
    assert.deepEqual(parseMacosSpeechHelperJsonLines('[1,2,3]\n{"ok":true}'), [{ ok: true }]);

    // 1. child error must resolve started Promise instead of hanging forever
    const errChild = createFakeChildProcess();
    const speakErr = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => errChild
    });
    errChild.emit('error', new Error('ENOENT'));
    const startedRes = await Promise.race([
      speakErr.started,
      new Promise((_, rej) => setTimeout(() => rej(new Error('started_hung')), 200))
    ]);
    assert.equal(startedRes.ok, false);

    // 2. split JSON line across two chunks still resolves started before close
    const splitChild = createFakeChildProcess();
    const speakSplit = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => splitChild
    });
    splitChild.stdout.emit('data', '{"command":"speak","ok":true,"pha');
    splitChild.stdout.emit('data', 'se":"started"}\n');
    const splitStarted = await Promise.race([
      speakSplit.started,
      new Promise((_, rej) => setTimeout(() => rej(new Error('split_chunk_missed')), 200))
    ]);
    assert.equal(splitStarted.phase, 'started');

    // 3. runMacosSpeechHelper with timeoutMs: Infinity must NOT immediately SIGTERM child
    const infChild = createFakeChildProcess();
    const runPromise = runMacosSpeechHelper(['gate'], {
      timeoutMs: Infinity,
      _platform: 'darwin',
      _ensureBuilt: () => true,
      _spawn: () => infChild
    });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(infChild.killed, false);
    infChild.stdout.emit('data', '{"ok":true}\n');
    infChild.emit('close', 0);
    const runRes = await runPromise;
    assert.equal(runRes.ok, true);

    // 4. stopMacosSpeechSpeak catches synchronous write errors
    const badStdinChild = {
      killed: false,
      stdin: {
        destroyed: false,
        writableEnded: false,
        write() {
          throw new Error('EPIPE');
        }
      }
    };
    assert.equal(stopMacosSpeechSpeak(/** @type {any} */ (badStdinChild)), false);
  });
});
