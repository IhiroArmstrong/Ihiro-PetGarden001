/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: desktop IPC handlers (global sit hotkey, guided meditation,
// updater), speech provider, and attention input signals.

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { attachGlobalSitHotkey } from './globalSitHotkey/globalSitHotkeyIpc.js';
import { registerGuidedMeditationIpc } from './guidedMeditation/guidedMeditationIpc.js';
import { attachDesktopUpdaterIpc } from './updater/updaterIpc.js';
import {
  assertConfideSpeechProvider,
  createSpeechProvider,
  mapSpeechFailureReason
} from './voiceInput/speechProvider.js';
import {
  AttentionSignals,
  DISTRACTION_LOG_THRESHOLD_MS,
  REFOCUS_DISPLAY_THRESHOLD_MS
} from '../src/input/AttentionSignals.js';
import { isAttentionAway } from '../src/input/attentionAwayGate.js';

const tmpDirs = [];
function tmpDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}
afterEach(() => {
  while (tmpDirs.length) fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
});

// ---------------------------------------------------------------- hotkey

function hotkeyHost(platform = 'darwin', opts = {}) {
  const dir = tmpDir('ft-dsa-gsh-');
  const handlers = new Map();
  const appHandlers = [];
  const regs = new Map();
  const log = [];
  const calls = [];
  const host = {
    platform,
    app: { getPath: () => dir, on: (_n, fn) => appHandlers.push(fn) },
    ipcMain: {
      handle: (ch, fn) => {
        if (handlers.has(ch)) throw new Error('duplicate handler ' + ch);
        handlers.set(ch, fn);
      }
    },
    globalShortcut: {
      register: (acc, cb) => {
        log.push('reg ' + acc);
        if (opts.registerThrows) throw new Error('register boom');
        if (regs.has(acc)) return false;
        regs.set(acc, cb);
        return true;
      },
      unregister: (acc) => {
        log.push('unreg ' + acc);
        if (opts.unregisterThrows) throw new Error('unregister boom');
        regs.delete(acc);
      }
    },
    showMainWindow: () => {
      calls.push('show');
      if (opts.showThrows) throw new Error('show boom');
    },
    navigatePractice: (url) => {
      calls.push(url);
      if (opts.navigateThrows) throw new Error('nav boom');
    }
  };
  return { host, handlers, appHandlers, regs, log, calls, dir };
}

describe('globalSitHotkeyIpc edge guard', () => {
  it('re-saving the already registered accelerator (incl. alias order) is a no-op success', async () => {
    const h = hotkeyHost();
    attachGlobalSitHotkey(h.host);
    const set = h.handlers.get('desktop:global-sit-hotkey-set');
    const before = h.handlers.get('desktop:global-sit-hotkey-get')();
    for (const alias of [before.accelerator, 'Command+Control+Shift+S', 'Shift+Ctrl+Cmd+S']) {
      const r = await set(null, alias);
      assert.equal(r.ok, true, alias);
      assert.equal(r.registered, true);
      assert.equal(r.saved, true);
      assert.equal(r.reason, 'ok');
      assert.equal(r.accelerator, before.accelerator);
    }
    assert.equal(h.regs.size, 1);
    assert.equal(h.log.filter((x) => x.startsWith('unreg')).length, 0);
  });

  it('invalid, null and object payloads are rejected without changing the binding', async () => {
    const h = hotkeyHost();
    attachGlobalSitHotkey(h.host);
    const set = h.handlers.get('desktop:global-sit-hotkey-set');
    const before = h.handlers.get('desktop:global-sit-hotkey-get')();
    for (const bad of [null, undefined, 42, {}, [], '', 'Control+Shift+Y', 'S', 'NotAKey+X']) {
      const r = await set(null, bad);
      assert.equal(r.ok, false, String(bad));
      assert.equal(r.saved, false);
      assert.equal(r.accelerator, before.accelerator);
    }
    assert.equal(h.regs.size, 1);
  });

  it('shortcut fire isolates throwing window/navigation callbacks', () => {
    const h = hotkeyHost('darwin', { showThrows: true, navigateThrows: true });
    attachGlobalSitHotkey(h.host);
    const cb = [...h.regs.values()][0];
    assert.doesNotThrow(() => cb());
    assert.equal(h.calls[0], 'show');
    assert.equal(h.calls.length, 2, 'navigation still attempted after show throws');
  });

  it('register throwing at boot leaves registered=false and set reports failure', async () => {
    const h = hotkeyHost('darwin', { registerThrows: true });
    assert.doesNotThrow(() => attachGlobalSitHotkey(h.host));
    const snap = h.handlers.get('desktop:global-sit-hotkey-get')();
    assert.equal(snap.registered, false);
    const r = await h.handlers.get('desktop:global-sit-hotkey-set')(null, 'Command+Control+Shift+D');
    assert.equal(r.ok, false);
  });

  it('will-quit cleanup is idempotent and tolerates unregister throwing', () => {
    const h = hotkeyHost('darwin', { unregisterThrows: true });
    attachGlobalSitHotkey(h.host);
    assert.equal(h.appHandlers.length, 1);
    assert.doesNotThrow(() => {
      h.appHandlers[0]();
      h.appHandlers[0]();
    });
  });

  it('changing to a new accelerator registers it and persists; unwritable prefs dir reports saved=false', async () => {
    const h = hotkeyHost();
    attachGlobalSitHotkey(h.host);
    const set = h.handlers.get('desktop:global-sit-hotkey-set');
    const r = await set(null, 'Command+Control+Shift+D');
    assert.equal(r.ok, true);
    assert.equal(r.saved, true);
    assert.equal(h.regs.size, 1);
    assert.equal([...h.regs.keys()][0], r.accelerator);
    // Make the prefs path unwritable: replace userData dir with a regular file.
    fs.rmSync(h.dir, { recursive: true, force: true });
    fs.writeFileSync(h.dir, 'not a dir');
    const again = await set(null, r.accelerator);
    assert.equal(again.ok, true);
    assert.equal(again.saved, false);
    const other = await set(null, 'Command+Control+Shift+S');
    assert.equal(other.ok, true);
    assert.equal(other.saved, false);
  });

  it('non-darwin never registers and reports unavailable on set', async () => {
    const h = hotkeyHost('linux');
    attachGlobalSitHotkey(h.host);
    const r = await h.handlers.get('desktop:global-sit-hotkey-set')(null, 'Command+Control+Shift+D');
    assert.equal(r.ok, false);
    assert.equal(r.available, false);
    assert.equal(h.regs.size, 0);
  });
});

// ------------------------------------------------------ guided meditation

function gmHandlers(deps) {
  const handlers = new Map();
  registerGuidedMeditationIpc({ handle: (ch, fn) => handlers.set(ch, fn) }, deps);
  return handlers;
}

describe('guidedMeditationIpc edge guard', () => {
  const origFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = origFetch;
  });

  function serveBody() {
    const body = Buffer.alloc(3 * 1024 * 1024, 7);
    globalThis.fetch = async () =>
      new Response(body, { status: 200, headers: { 'content-length': String(body.length) } });
  }
  const payload = {
    lessonId: 'lesson-a',
    kind: 'video',
    url: 'https://media.twinsology.com/a.mp4',
    objectHash: 'abc123'
  };

  it('a destroyed renderer during progress does not abort the download', async () => {
    serveBody();
    const dir = tmpDir('ft-dsa-gm-');
    const h = gmHandlers({ getUserDataDir: () => dir });
    let attempts = 0;
    const sender = {
      isDestroyed: () => false,
      send: () => {
        attempts += 1;
        throw new Error('Object has been destroyed');
      }
    };
    const r = await h.get('desktop:guided-meditation-fetch')({ sender }, payload);
    assert.equal(r.ok, true);
    assert.ok(attempts >= 1);
    assert.equal(fs.existsSync(path.join(dir, 'guided-meditation', 'lesson-a', 'abc123', 'delivery.mp4')), true);
  });

  it('skips progress for a sender reporting destroyed, and tolerates missing sender', async () => {
    serveBody();
    const dir = tmpDir('ft-dsa-gm-');
    const h = gmHandlers({ getUserDataDir: () => dir });
    let sent = 0;
    const sender = { isDestroyed: () => true, send: () => { sent += 1; } };
    const r1 = await h.get('desktop:guided-meditation-fetch')({ sender }, payload);
    assert.equal(r1.ok, true);
    assert.equal(sent, 0);
    const r2 = await h.get('desktop:guided-meditation-fetch')({}, { ...payload, objectHash: 'def456' });
    assert.equal(r2.ok, true);
    const r3 = await h.get('desktop:guided-meditation-fetch')(undefined, { ...payload, objectHash: 'fed654' });
    assert.equal(r3.ok, true);
  });

  it('healthy sender still receives progress', async () => {
    serveBody();
    const dir = tmpDir('ft-dsa-gm-');
    const h = gmHandlers({ getUserDataDir: () => dir });
    const progress = [];
    const sender = { send: (ch, info) => progress.push([ch, info]) };
    const r = await h.get('desktop:guided-meditation-fetch')({ sender }, payload);
    assert.equal(r.ok, true);
    assert.ok(progress.length >= 1);
    assert.equal(progress[0][0], 'desktop:guided-meditation-progress');
    assert.equal(progress[0][1].lessonId, 'lesson-a');
  });

  it('missing or throwing getUserDataDir returns a stable failure detail', async () => {
    const h = gmHandlers({
      getUserDataDir: () => {
        throw new Error('/secret/path exploded');
      }
    });
    const r = await h.get('desktop:guided-meditation-fetch')({ sender: { send() {} } }, payload);
    assert.equal(r.ok, false);
    assert.match(r.detail, /^[a-z][a-z0-9_]*$/);
    const rm = await h.get('desktop:guided-meditation-cache-remove')({}, payload);
    assert.equal(rm.ok, false);
    assert.match(rm.detail, /^[a-z][a-z0-9_]*$/);
  });

  it('remove of a missing entry is idempotent', async () => {
    const dir = tmpDir('ft-dsa-gm-');
    const h = gmHandlers({ getUserDataDir: () => dir });
    const rm = h.get('desktop:guided-meditation-cache-remove');
    assert.deepEqual(await rm({}, payload), { ok: true });
    assert.deepEqual(await rm({}, payload), { ok: true });
  });

  it('prototype-key like lesson ids never escape the cache root', async () => {
    const dir = tmpDir('ft-dsa-gm-');
    const h = gmHandlers({ getUserDataDir: () => dir });
    for (const bad of ['__proto__x/../..', '..\\..', '/etc', 'a/b']) {
      const r = await h.get('desktop:guided-meditation-cache-remove')({}, { lessonId: bad, objectHash: 'abc' });
      assert.equal(r.ok, false, bad);
    }
  });
});

// ---------------------------------------------------------------- updater

function fakeIpc() {
  const handlers = new Map();
  return {
    handlers,
    handle(ch, fn) {
      if (handlers.has(ch)) throw new Error('duplicate handler ' + ch);
      handlers.set(ch, fn);
    },
    removeHandler(ch) {
      handlers.delete(ch);
    }
  };
}

describe('updaterIpc edge guard', () => {
  it('missing runtime yields a disabled snapshot instead of throwing', async () => {
    const ipcMain = fakeIpc();
    const detach = attachDesktopUpdaterIpc({ ipcMain, runtime: undefined, isDevMode: () => true });
    for (const ch of [
      'desktop:updater-get-state',
      'desktop:updater-check',
      'desktop:updater-download',
      'desktop:updater-skip',
      'desktop:updater-fake-state'
    ]) {
      const snap = await ipcMain.handlers.get(ch)({}, { phase: 'failed' });
      assert.equal(snap.enabled, false, ch);
      assert.equal(snap.phase, 'idle', ch);
    }
    assert.equal(await ipcMain.handlers.get('desktop:updater-quit-and-install')({}), false);
    detach();
    assert.equal(ipcMain.handlers.size, 0);
  });

  it('fake-state outside dev still throws dev-only even without runtime', () => {
    const ipcMain = fakeIpc();
    attachDesktopUpdaterIpc({ ipcMain, runtime: null, isDevMode: () => false });
    assert.throws(() => ipcMain.handlers.get('desktop:updater-fake-state')({}, {}), /updater_fake_state_dev_only/);
  });

  it('delegates to runtime and propagates runtime results for concurrent checks', async () => {
    const ipcMain = fakeIpc();
    let checks = 0;
    const runtime = {
      getSnapshot: () => ({ phase: 'idle', enabled: true }),
      checkForUpdates: async () => {
        checks += 1;
        return { phase: 'checking' };
      },
      downloadUpdate: async () => ({ phase: 'downloading' }),
      quitAndInstall: () => true,
      skipVersion: () => ({ phase: 'skipped' }),
      applyFakePhase: () => {}
    };
    attachDesktopUpdaterIpc({ ipcMain, runtime, isDevMode: () => true });
    const res = await Promise.all([
      ipcMain.handlers.get('desktop:updater-check')({}),
      ipcMain.handlers.get('desktop:updater-check')({})
    ]);
    assert.equal(checks, 2);
    assert.deepEqual(res[0], { phase: 'checking' });
    assert.equal(ipcMain.handlers.get('desktop:updater-quit-and-install')({}), true);
    assert.deepEqual(ipcMain.handlers.get('desktop:updater-skip')({}), { phase: 'skipped' });
    assert.deepEqual(ipcMain.handlers.get('desktop:updater-get-state')({}), { phase: 'idle', enabled: true });
  });

  it('attach works when ipcMain has no removeHandler', () => {
    const handlers = new Map();
    assert.doesNotThrow(() =>
      attachDesktopUpdaterIpc({ ipcMain: { handle: (c, f) => handlers.set(c, f) }, runtime: {}, isDevMode: () => true })
    );
    assert.equal(handlers.size, 6);
  });
});

// --------------------------------------------------------- speech provider

function mkChild() {
  const c = new EventEmitter();
  c.stdin = new EventEmitter();
  c.writes = 0;
  c.stdin.write = () => {
    c.writes += 1;
  };
  c.stdin.end = () => {};
  return c;
}

describe('speechProvider edge guard', () => {
  it('null opts construct with defaults; null failure json maps to generic message', () => {
    assert.doesNotThrow(() => createSpeechProvider(null));
    assert.doesNotThrow(() => assertConfideSpeechProvider(null));
    assert.throws(() => assertConfideSpeechProvider({ allowCloudStt: true }), /confide_cloud_stt_forbidden/);
    assert.equal(typeof mapSpeechFailureReason(null), 'string');
    assert.equal(typeof mapSpeechFailureReason(undefined), 'string');
  });

  it('stop while the gate is still probing cancels the start and never spawns the helper', async () => {
    let resolveGate;
    let spawned = 0;
    const p = createSpeechProvider({
      platform: 'darwin',
      gateRunner: () => new Promise((r) => { resolveGate = r; }),
      transcribeStarter: () => {
        spawned += 1;
        return { child: mkChild(), finished: Promise.resolve({ ok: true, json: { ok: true } }) };
      }
    });
    const startP = p.startListening();
    const stopR = await p.stopListening();
    assert.equal(stopR.ok, false);
    resolveGate({ gatePassed: true, json: {} });
    const startR = await startP;
    assert.equal(startR.ok, false);
    assert.equal(spawned, 0);
    assert.equal(p.status, 'idle');
  });

  it('a cancelled start does not poison the next start', async () => {
    let resolveGate;
    let spawned = 0;
    const p = createSpeechProvider({
      platform: 'darwin',
      gateRunner: () => new Promise((r) => { resolveGate = r; }),
      transcribeStarter: () => {
        spawned += 1;
        return { child: mkChild(), finished: Promise.resolve({ ok: true, json: { ok: true } }) };
      }
    });
    const s1 = p.startListening();
    await p.stopListening();
    resolveGate({ gatePassed: true, json: {} });
    await s1;
    const s2 = p.startListening();
    resolveGate({ gatePassed: true, json: {} });
    const r2 = await s2;
    assert.equal(r2.ok, true);
    assert.equal(spawned, 1);
    assert.equal(p.status, 'listening');
  });

  it('stop during a gate that later throws settles to idle, not error', async () => {
    let rejectGate;
    const p = createSpeechProvider({
      platform: 'darwin',
      gateRunner: () => new Promise((_r, rej) => { rejectGate = rej; }),
      transcribeStarter: () => ({ child: mkChild(), finished: Promise.resolve(null) })
    });
    const s = p.startListening();
    await p.stopListening();
    rejectGate(new Error('gate boom'));
    const r = await s;
    assert.equal(r.status, 'idle');
  });

  it('missing native helper (child null) and throwing starter settle to error and allow retry', async () => {
    let mode = 'null-child';
    let child;
    const p = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({ gatePassed: true, json: {} }),
      transcribeStarter: () => {
        if (mode === 'null-child') {
          return { child: null, finished: Promise.resolve({ ok: false, json: { ok: false, error: 'helper_build_failed' } }) };
        }
        if (mode === 'throw') throw new Error('spawn failed');
        child = mkChild();
        return { child, finished: Promise.resolve({ ok: true, json: { ok: true, transcript: 'ok' } }) };
      }
    });
    assert.equal((await p.startListening()).ok, false);
    assert.equal(p.status, 'error');
    mode = 'throw';
    assert.equal((await p.startListening()).ok, false);
    mode = 'ok';
    assert.equal((await p.startListening()).ok, true);
    const stop = await p.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, 'ok');
  });

  it('helper rejection / abnormal exit settles to error; duplicate stop does not write twice', async () => {
    let rejectFin;
    let child;
    const p = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({ gatePassed: true, json: {} }),
      transcribeStarter: () => {
        child = mkChild();
        return { child, finished: new Promise((_r, rej) => { rejectFin = rej; }) };
      }
    });
    await p.startListening();
    const a = p.stopListening();
    const b = await p.stopListening();
    assert.equal(b.ok, false);
    assert.equal(child.writes, 1);
    rejectFin(new Error('helper exited'));
    const ra = await a;
    assert.equal(ra.ok, false);
    assert.equal(ra.status, 'error');
    const again = await p.stopListening();
    assert.equal(again.ok, false);
  });

  it('concurrent starts spawn only one helper', async () => {
    let spawned = 0;
    const p = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({ gatePassed: true, json: {} }),
      transcribeStarter: () => {
        spawned += 1;
        return { child: mkChild(), finished: new Promise(() => {}) };
      }
    });
    const [a, b] = await Promise.all([p.startListening(), p.startListening()]);
    assert.equal(spawned, 1);
    assert.equal(a.ok || b.ok, true);
  });
});

