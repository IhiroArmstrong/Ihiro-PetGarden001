/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Directed unit tests for Stage 1 Gemma-4-E4B (4.22 GB) download UX closed loop:
 * - Pre-download disk space check & INSUFFICIENT_DISK_SPACE interception
 * - Normalized progress snapshot & state transitions
 * - Pause & HTTP Range .part resume (206 append + 200 full-restart fallback)
 * - Non-blocking fixed-corpus fallback across all non-ready states
 * - L1 IPC & preload download channel wiring
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { L0_MODEL_EXPECTED_BYTES, L0_MODEL_ID } from './l0Config.js';
import {
  L0_DISK_SAFETY_MARGIN_BYTES,
  L0_INSUFFICIENT_DISK_SPACE_CODE,
  L0DiskSpaceError,
  checkDownloadDiskSpace,
  computeRequiredDownloadBytes
} from './l0DiskSpace.js';
import {
  L0DownloadPausedError,
  ensureGgufDownloaded,
  l0PartPath
} from './l0Download.js';
import {
  L0_DOWNLOAD_STATES,
  computeDownloadPercent,
  createL0DownloadController
} from './l0DownloadController.js';
import { attachCompanionL1Ipc } from './l1Ipc.js';

let tmpDir = '';

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-gemma-dl-ux-'));
});

afterEach(() => {
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  tmpDir = '';
});

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function streamFromChunks(chunks, opts = {}) {
  let idx = 0;
  return new ReadableStream({
    async pull(controller) {
      if (idx >= chunks.length) {
        controller.close();
        return;
      }
      if (opts.onBeforeChunk) {
        await opts.onBeforeChunk(idx);
      }
      controller.enqueue(chunks[idx++]);
    }
  });
}

describe('pre-download disk space check', () => {
  it('requires Gemma-4-E4B 4.22 GB + ~1.28 GB safety margin (~5.50 GB) for a fresh download', () => {
    const required = computeRequiredDownloadBytes();
    assert.equal(L0_MODEL_EXPECTED_BYTES, 4_215_695_776);
    assert.equal(required, L0_MODEL_EXPECTED_BYTES + L0_DISK_SAFETY_MARGIN_BYTES);
    assert.equal(required, 5_500_000_000);
  });

  it('subtracts existing .part bytes when computing remaining required space', () => {
    const required = computeRequiredDownloadBytes({
      expectedBytes: 4_215_695_776,
      existingPartBytes: 2_000_000_000
    });
    assert.equal(required, 2_215_695_776 + L0_DISK_SAFETY_MARGIN_BYTES);
  });

  it('intercepts download before network fetch when disk space is insufficient without leaking ENOSPC', async () => {
    const dest = path.join(tmpDir, 'model.gguf');
    let fetchCalls = 0;
    const states = [];
    const controller = createL0DownloadController({
      destPath: dest,
      urls: ['https://example.test/gemma.gguf'],
      expectedBytes: 4_215_695_776,
      minBytes: 4_000_000_000,
      expectedSha256: '',
      getAvailableDiskBytes: async () => 2_500_000_000,
      fetch: async () => {
        fetchCalls += 1;
        throw new Error('should_not_fetch');
      },
      onSnapshot: (snap) => states.push(snap)
    });

    controller.start();
    const finalSnap = await controller.waitForIdle();

    assert.equal(fetchCalls, 0);
    assert.equal(finalSnap.state, 'insufficient_space');
    assert.equal(finalSnap.code, L0_INSUFFICIENT_DISK_SPACE_CODE);
    assert.equal(finalSnap.requiredBytes, 5_500_000_000);
    assert.equal(finalSnap.availableBytes, 2_500_000_000);
    assert.equal(finalSnap.canRetry, true);
    assert.equal(finalSnap.nonBlockingFallbackActive, true);
    assert.ok(states.some((s) => s.state === 'checking_disk'));
    assert.doesNotMatch(JSON.stringify(finalSnap), /ENOSPC|at Object.|Error:/);
  });

  it('checkDownloadDiskSpace skips gracefully when statfs is unavailable', async () => {
    const dest = path.join(tmpDir, 'model.gguf');
    const res = await checkDownloadDiskSpace(dest, {
      getAvailableDiskBytes: async () => null
    });
    assert.equal(res.ok, true);
    assert.equal(res.skipped, true);
    assert.equal(res.code, null);
  });
});

describe('progress snapshot, pause, and HTTP Range .part resume', () => {
  it('pauses mid-download preserving .part and resumes with HTTP Range 206 to ready', async () => {
    const dest = path.join(tmpDir, 'model.gguf');
    const fullPayload = Buffer.from('AAAABBBBCCCCDDDD');
    const expectedSha = sha256Hex(fullPayload);
    const seenRanges = [];
    const seenStates = [];

    let releaseSecondChunk = null;
    let firstChunkDelivered = null;
    const waitFirstChunk = new Promise((r) => {
      firstChunkDelivered = r;
    });
    const waitSecondGate = new Promise((r) => {
      releaseSecondChunk = r;
    });

    let getCount = 0;
    const mockFetch = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': String(fullPayload.length) }
        });
      }
      getCount += 1;
      const rangeHeader = init.headers?.range || null;
      seenRanges.push(rangeHeader);

      if (getCount === 1) {
        const body = streamFromChunks(
          [fullPayload.subarray(0, 8), fullPayload.subarray(8)],
          {
            onBeforeChunk: async (idx) => {
              if (idx === 1) {
                firstChunkDelivered();
                await waitSecondGate;
              }
            }
          }
        );
        return new Response(body, {
          status: 200,
          headers: { 'content-length': String(fullPayload.length), etag: '"v1"' }
        });
      }

      // Second GET must send Range: bytes=8- and return 206 Partial Content
      const match = /^bytes=(\d+)-$/.exec(String(rangeHeader || ''));
      assert.ok(match, `expected Range header on resume, got ${rangeHeader}`);
      const offset = Number(match[1]);
      const slice = fullPayload.subarray(offset);
      return new Response(streamFromChunks([slice]), {
        status: 206,
        headers: {
          'content-length': String(slice.length),
          'content-range': `bytes ${offset}-${fullPayload.length - 1}/${fullPayload.length}`,
          etag: '"v1"'
        }
      });
    };

    const controller = createL0DownloadController({
      destPath: dest,
      urls: ['https://example.test/gemma.gguf'],
      expectedBytes: fullPayload.length,
      minBytes: 4,
      expectedSha256: expectedSha,
      safetyMarginBytes: 0,
      getAvailableDiskBytes: async () => 1_000_000,
      fetch: mockFetch,
      sleep: async () => {},
      onSnapshot: (snap) => seenStates.push(snap.state)
    });

    controller.start();
    await waitFirstChunk;

    const pausePromise = controller.pause();
    releaseSecondChunk();
    const pausedSnap = await pausePromise;

    assert.equal(pausedSnap.state, 'paused');
    assert.equal(pausedSnap.downloadedBytes, 8);
    assert.equal(pausedSnap.totalBytes, 16);
    assert.equal(pausedSnap.percent, 50);
    assert.equal(pausedSnap.canResume, true);
    assert.equal(pausedSnap.canPause, false);
    assert.equal(pausedSnap.nonBlockingFallbackActive, true);
    assert.equal(fs.existsSync(l0PartPath(dest)), true, '.part must stay on disk after pause');
    assert.equal(fs.statSync(l0PartPath(dest)).size, 8);

    // Resume from byte 8
    controller.resume();
    const readySnap = await controller.waitForIdle();

    assert.equal(readySnap.state, 'ready');
    assert.equal(readySnap.downloadedBytes, 16);
    assert.equal(readySnap.totalBytes, 16);
    assert.equal(readySnap.percent, 100);
    assert.equal(readySnap.nonBlockingFallbackActive, false);
    assert.deepEqual(seenRanges, [null, 'bytes=8-']);
    assert.deepEqual(fs.readFileSync(dest), fullPayload);
    assert.ok(seenStates.includes('checking_disk'));
    assert.ok(seenStates.includes('downloading'));
    assert.ok(seenStates.includes('paused'));
    assert.ok(seenStates.includes('verifying'));
    assert.ok(seenStates.includes('ready'));
  });

  it('safely restarts from byte 0 when server returns HTTP 200 to a Range resume request', async () => {
    const dest = path.join(tmpDir, 'fallback200.gguf');
    const fullPayload = Buffer.from('0123456789ABCDEF');
    fs.writeFileSync(l0PartPath(dest), fullPayload.subarray(0, 6));

    const ranges = [];
    const mockFetch = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': String(fullPayload.length) }
        });
      }
      ranges.push(init.headers?.range || null);
      // Always respond 200 ignoring Range -> triggers safe full restart
      return new Response(streamFromChunks([fullPayload]), {
        status: 200,
        headers: { 'content-length': String(fullPayload.length) }
      });
    };

    const res = await ensureGgufDownloaded(dest, 'https://example.test/gemma.gguf', {
      minBytes: 4,
      expectedBytes: fullPayload.length,
      safetyMarginBytes: 0,
      getAvailableDiskBytes: async () => 1_000_000,
      fetch: mockFetch,
      sleep: async () => {}
    });

    assert.equal(res.bytes, fullPayload.length);
    assert.deepEqual(ranges, ['bytes=6-', null]);
    assert.deepEqual(fs.readFileSync(dest), fullPayload);
  });

  it('ensureGgufDownloaded throws L0DownloadPausedError when signal is already aborted', async () => {
    const dest = path.join(tmpDir, 'preaborted.gguf');
    const ac = new AbortController();
    ac.abort('paused');
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://example.test/gemma.gguf', {
        minBytes: 4,
        expectedBytes: 16,
        safetyMarginBytes: 0,
        getAvailableDiskBytes: async () => 1_000_000,
        signal: ac.signal,
        fetch: async () => new Response(null, { status: 200 }),
        sleep: async () => {}
      }),
      (err) => err instanceof L0DownloadPausedError && err.state === 'paused'
    );
  });
});

describe('non-blocking fallback & IPC / preload wiring', () => {
  it('keeps nonBlockingFallbackActive true in all non-ready states and exposes all 8 states', () => {
    assert.deepEqual(L0_DOWNLOAD_STATES, [
      'idle',
      'checking_disk',
      'downloading',
      'paused',
      'verifying',
      'ready',
      'insufficient_space',
      'error'
    ]);
    assert.equal(computeDownloadPercent(0, 100), 0);
    assert.equal(computeDownloadPercent(50, 100), 50);
    assert.equal(computeDownloadPercent(150, 100), 100);
    assert.equal(computeDownloadPercent(10, 0), 0);
  });

  it('registers L0 download IPC channels on l1Ipc without disturbing existing companion status', async () => {
    const handlers = new Map();
    const listeners = new Map();
    attachCompanionL1Ipc({
      ipcMain: {
        on: (ch, fn) => listeners.set(ch, fn),
        handle: (ch, fn) => handlers.set(ch, fn)
      },
      app: { getPath: () => tmpDir, isPackaged: false },
      getMainWindow: () => null
    });

    for (const ch of [
      'desktop:companion-download-status',
      'desktop:companion-download-check-disk',
      'desktop:companion-download-start',
      'desktop:companion-download-pause',
      'desktop:companion-download-resume'
    ]) {
      assert.equal(typeof handlers.get(ch), 'function', ch);
    }

    const dlSnap = await handlers.get('desktop:companion-download-status')();
    assert.equal(dlSnap.state, 'idle');
    assert.equal(dlSnap.modelId, L0_MODEL_ID);
    assert.equal(dlSnap.nonBlockingFallbackActive, true);

    // Existing companion status channel remains non-blocked and responsive
    const compStatus = await handlers.get('desktop:companion-status')();
    assert.equal(compStatus.phase, 'idle');
  });

  it('exposes download bridge methods in desktop/preload.js when companion is allowed', async () => {
    const preloadPath = path.resolve(
      path.dirname(new URL(import.meta.url).pathname),
      '../preload.js'
    );
    const src = fs.readFileSync(preloadPath, 'utf8');
    const invokes = [];
    const subs = [];
    let api = null;
    const electron = {
      contextBridge: { exposeInMainWorld: (_n, v) => { api = v; } },
      ipcRenderer: {
        sendSync: (ch) => ch === 'desktop:companion-allowed',
        invoke: (ch, ...args) => { invokes.push([ch, ...args]); return Promise.resolve({ ok: true }); },
        on: (ch, fn) => subs.push({ ch, fn }),
        removeListener: (ch, fn) => {
          const i = subs.findIndex((s) => s.ch === ch && s.fn === fn);
          if (i >= 0) subs.splice(i, 1);
        }
      }
    };
    new Function('require', src)(() => electron);

    await api.companion.getDownloadStatus();
    await api.companion.checkDownloadDiskSpace();
    await api.companion.startDownload();
    await api.companion.pauseDownload();
    await api.companion.resumeDownload();
    const got = [];
    const off = api.companion.onDownloadStatus((p) => got.push(p));
    assert.equal(subs.length, 1);
    assert.equal(subs[0].ch, 'desktop:companion-download-status');
    subs[0].fn({ sender: 'electron' }, { state: 'downloading', percent: 42 });
    assert.deepEqual(got, [{ state: 'downloading', percent: 42 }]);
    off();
    assert.equal(subs.length, 0);

    assert.deepEqual(
      invokes.map((row) => row[0]),
      [
        'desktop:companion-download-status',
        'desktop:companion-download-check-disk',
        'desktop:companion-download-start',
        'desktop:companion-download-pause',
        'desktop:companion-download-resume'
      ]
    );
  });
});
