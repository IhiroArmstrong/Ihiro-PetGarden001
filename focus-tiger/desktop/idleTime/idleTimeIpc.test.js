/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #32-K2c: read-only idle time IPC wiring (pure Node, no Electron).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createIdleTimeReader } from './idleTimeReader.js';
import {
  IDLE_TIME_IPC_CHANNEL,
  attachIdleTimeIpc,
  readIdleTimeForIpc
} from './idleTimeIpc.js';

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mainSrc = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(desktopDir, 'preload.js'), 'utf8');

function fakeIpcMain() {
  const handlers = new Map();
  return {
    handlers,
    handle(channel, fn) {
      handlers.set(channel, fn);
    }
  };
}

describe('#32-K2c idle time IPC', () => {
  it('returns the current system idle seconds', async () => {
    const ipcMain = fakeIpcMain();
    const reader = createIdleTimeReader({ powerMonitor: { getSystemIdleTime: () => 42 } });
    attachIdleTimeIpc({ ipcMain, reader });
    assert.equal(IDLE_TIME_IPC_CHANNEL, 'desktop:idle-time-get');
    const handler = ipcMain.handlers.get(IDLE_TIME_IPC_CHANNEL);
    assert.equal(typeof handler, 'function');
    assert.deepEqual(await handler({}), { ok: true, idleSeconds: 42 });
  });

  it('keeps zero as a valid idle value', () => {
    const reader = createIdleTimeReader({ powerMonitor: { getSystemIdleTime: () => 0 } });
    assert.deepEqual(readIdleTimeForIpc(reader), { ok: true, idleSeconds: 0 });
  });

  it('falls back gently when powerMonitor is unavailable', async () => {
    const ipcMain = fakeIpcMain();
    attachIdleTimeIpc({ ipcMain, reader: createIdleTimeReader({}) });
    assert.deepEqual(await ipcMain.handlers.get(IDLE_TIME_IPC_CHANNEL)({}), {
      ok: false,
      idleSeconds: null,
      reason: 'unavailable'
    });
    assert.deepEqual(readIdleTimeForIpc(null), {
      ok: false,
      idleSeconds: null,
      reason: 'unavailable'
    });
  });

  it('never lets a thrown error or stack cross IPC', async () => {
    const ipcMain = fakeIpcMain();
    const reader = createIdleTimeReader({
      powerMonitor: {
        getSystemIdleTime() {
          throw new Error('secret native failure\n    at stack');
        }
      }
    });
    attachIdleTimeIpc({ ipcMain, reader });
    const result = await ipcMain.handlers.get(IDLE_TIME_IPC_CHANNEL)({});
    assert.deepEqual(result, { ok: false, idleSeconds: null, reason: 'read-failed' });
    assert.doesNotMatch(JSON.stringify(result), /secret|stack/);

    const broken = {
      read() {
        throw new Error('reader exploded');
      }
    };
    assert.deepEqual(readIdleTimeForIpc(broken), {
      ok: false,
      idleSeconds: null,
      reason: 'read-failed'
    });
  });

  it('normalizes unexpected reader output to a fixed fallback', () => {
    assert.deepEqual(readIdleTimeForIpc({ read: () => 'nope' }), {
      ok: false,
      idleSeconds: null,
      reason: 'invalid-value'
    });
    assert.deepEqual(readIdleTimeForIpc({ read: () => ({ ok: true, idleSeconds: -3 }) }), {
      ok: false,
      idleSeconds: null,
      reason: 'invalid-value'
    });
    assert.deepEqual(
      readIdleTimeForIpc({ read: () => ({ ok: false, idleSeconds: null, reason: 'leak: /Users/x' }) }),
      { ok: false, idleSeconds: null, reason: 'invalid-value' }
    );
  });

  it('is wired read-only in main.js and preload.js', () => {
    assert.match(mainSrc, /powerMonitor/);
    assert.match(mainSrc, /createIdleTimeReader\(\{ powerMonitor \}\)/);
    assert.match(mainSrc, /attachIdleTimeIpc\(\{ ipcMain, reader: idleTimeReader \}\)/);
    assert.match(preloadSrc, /getSystemIdleTime: \(\) =>/);
    assert.match(preloadSrc, /ipcRenderer\s*\.invoke\('desktop:idle-time-get'\)/);
    assert.doesNotMatch(preloadSrc, /ipcRenderer\.send\('desktop:idle-time/);
  });
});
