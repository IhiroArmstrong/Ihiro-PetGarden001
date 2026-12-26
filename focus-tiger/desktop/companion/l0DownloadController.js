/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Stateful L0 local model download controller (Gemma-4-E4B 4.22 GB default).
 * Provides normalized progress snapshots, pre-download disk checks,
 * pause/resume via HTTP Range + .part preservation, and non-blocking fallback
 * guarantees while the model is not yet ready.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  L0_MODEL_EXPECTED_BYTES,
  L0_MODEL_FILENAME,
  L0_MODEL_ID,
  L0_MODEL_MIN_BYTES,
  L0_MODEL_SHA256,
  L0_MODEL_URLS
} from './l0Config.js';
import {
  L0_DISK_SAFETY_MARGIN_BYTES,
  L0_INSUFFICIENT_DISK_SPACE_CODE,
  L0DiskSpaceError,
  checkDownloadDiskSpace,
  isDiskSpaceError
} from './l0DiskSpace.js';
import {
  ensureGgufDownloaded,
  isDownloadPausedError,
  isGgufCachedAt,
  l0PartPath,
  readDownloadMeta,
  resolveCompanionModelDir
} from './l0Download.js';

export const L0_DOWNLOAD_STATES = Object.freeze([
  'idle',
  'checking_disk',
  'downloading',
  'paused',
  'verifying',
  'ready',
  'insufficient_space',
  'error'
]);

/**
 * @param {number} downloadedBytes
 * @param {number | null | undefined} totalBytes
 * @returns {number}
 */
export function computeDownloadPercent(downloadedBytes, totalBytes) {
  const dl = Number(downloadedBytes);
  const total = Number(totalBytes);
  if (!Number.isFinite(dl) || dl <= 0 || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round((dl / total) * 100)));
}

/**
 * Convert any internal error into a safe product-level code (never raw stack or ENOSPC).
 *
 * @param {unknown} err
 * @returns {string}
 */
export function sanitizeDownloadErrorCode(err) {
  if (isDiskSpaceError(err)) return L0_INSUFFICIENT_DISK_SPACE_CODE;
  if (isDownloadPausedError(err)) return 'DOWNLOAD_PAUSED';
  const msg = err instanceof Error ? err.message : String(err || '');
  if (msg.includes('sha256')) return 'MODEL_VERIFY_FAILED';
  if (msg.includes('http_') || msg.includes('fetch') || msg.includes('network')) {
    return 'DOWNLOAD_NETWORK_ERROR';
  }
  if (msg.includes('no_url')) return 'DOWNLOAD_CONFIG_ERROR';
  if (isNetworkTransportError(err)) return 'DOWNLOAD_NETWORK_ERROR';
  return 'DOWNLOAD_FAILED';
}

const NETWORK_TRANSPORT_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ECONNABORTED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'ENETDOWN',
  'EHOSTUNREACH',
  'EPIPE',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT'
]);

const NETWORK_TRANSPORT_MESSAGE =
  /\b(ECONNRESET|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ENETUNREACH|ENETDOWN|EHOSTUNREACH|EPIPE)\b|socket hang up|other side closed|terminated|timed? ?out/i;

/**
 * Mid-stream disconnects surface as plain errors such as "read ECONNRESET"
 * or "terminated" (undici), and timeouts as AbortError / TimeoutError.
 * Classify them as network errors so the state stays a retryable error with
 * the resumable .part kept. Only the controlled code leaves the controller.
 *
 * @param {unknown} err
 * @param {number} [depth]
 * @returns {boolean}
 */
function isNetworkTransportError(err, depth = 0) {
  if (!err || typeof err !== 'object' || depth > 3) return false;
  const e = /** @type {{ code?: unknown, name?: unknown, message?: unknown, cause?: unknown }} */ (err);
  if (typeof e.code === 'string' && NETWORK_TRANSPORT_CODES.has(e.code)) return true;
  if (e.name === 'AbortError' || e.name === 'TimeoutError') return true;
  if (typeof e.message === 'string' && NETWORK_TRANSPORT_MESSAGE.test(e.message)) return true;
  return isNetworkTransportError(e.cause, depth + 1);
}

/**
 * @param {string} destPath
 * @returns {number}
 */
function readPartSizeSafe(destPath) {
  try {
    const p = l0PartPath(destPath);
    if (!fs.existsSync(p)) return 0;
    const st = fs.statSync(p);
    return st.isFile() ? st.size : 0;
  } catch {
    return 0;
  }
}

/**
 * @param {{
 *   userDataDir?: string,
 *   destPath?: string,
 *   urls?: string[],
 *   modelId?: string,
 *   expectedBytes?: number,
 *   minBytes?: number,
 *   expectedSha256?: string,
 *   safetyMarginBytes?: number,
 *   fetch?: typeof fetch,
 *   sleep?: (ms: number) => Promise<void>,
 *   getAvailableDiskBytes?: (dir: string) => number | null | Promise<number | null>,
 *   statfsSync?: typeof fs.statfsSync,
 *   ensureDownload?: typeof ensureGgufDownloaded,
 *   onSnapshot?: (snapshot: ReturnType<ReturnType<typeof createL0DownloadController>['getSnapshot']>) => void
 * }} [opts]
 */
export function createL0DownloadController(opts = {}) {
  const modelId = opts.modelId || L0_MODEL_ID;
  const urls = Array.isArray(opts.urls) && opts.urls.length > 0 ? opts.urls : L0_MODEL_URLS;
  const expectedBytes =
    Number.isFinite(Number(opts.expectedBytes)) && Number(opts.expectedBytes) > 0
      ? Number(opts.expectedBytes)
      : L0_MODEL_EXPECTED_BYTES;
  const minBytes =
    Number.isFinite(Number(opts.minBytes)) && Number(opts.minBytes) > 0
      ? Number(opts.minBytes)
      : L0_MODEL_MIN_BYTES;
  const expectedSha256 =
    opts.expectedSha256 !== undefined ? opts.expectedSha256 : L0_MODEL_SHA256;
  const safetyMarginBytes =
    opts.safetyMarginBytes !== undefined
      ? opts.safetyMarginBytes
      : expectedBytes >= 100_000_000
        ? L0_DISK_SAFETY_MARGIN_BYTES
        : 0;
  const ensureFn = opts.ensureDownload || ensureGgufDownloaded;

  function resolveDestPath() {
    if (typeof opts.destPath === 'string' && opts.destPath.trim()) {
      return opts.destPath.trim();
    }
    const dir = resolveCompanionModelDir({
      userDataDir: opts.userDataDir || ''
    });
    return path.join(dir, L0_MODEL_FILENAME);
  }

  /** @type {Set<(snap: any) => void>} */
  const listeners = new Set();
  if (typeof opts.onSnapshot === 'function') {
    listeners.add(opts.onSnapshot);
  }

  /** @type {AbortController | null} */
  let abortController = null;
  /** @type {Promise<void> | null} */
  let activePromise = null;

  let current = buildSnapshot({
    state: 'idle',
    downloadedBytes: 0,
    totalBytes: expectedBytes,
    requiredBytes: null,
    availableBytes: null,
    code: null
  });

  function buildSnapshot(fields) {
    const state = L0_DOWNLOAD_STATES.includes(fields.state) ? fields.state : 'idle';
    const totalBytes =
      Number.isFinite(Number(fields.totalBytes)) && Number(fields.totalBytes) > 0
        ? Math.floor(Number(fields.totalBytes))
        : expectedBytes;
    const downloadedBytes =
      state === 'ready'
        ? totalBytes
        : Math.max(0, Math.floor(Number(fields.downloadedBytes) || 0));
    const percent =
      state === 'ready' ? 100 : computeDownloadPercent(downloadedBytes, totalBytes);
    const requiredBytes =
      fields.requiredBytes === null || fields.requiredBytes === undefined
        ? null
        : Math.max(0, Math.floor(Number(fields.requiredBytes) || 0));
    const availableBytes =
      fields.availableBytes === null || fields.availableBytes === undefined
        ? null
        : Math.max(0, Math.floor(Number(fields.availableBytes) || 0));
    const code = typeof fields.code === 'string' && fields.code ? fields.code : null;
    return Object.freeze({
      state,
      downloadedBytes,
      totalBytes,
      percent,
      requiredBytes,
      availableBytes,
      code,
      canPause: state === 'downloading',
      canResume: state === 'paused',
      canRetry: state === 'error' || state === 'insufficient_space',
      nonBlockingFallbackActive: state !== 'ready',
      modelId,
      updatedAt: new Date().toISOString()
    });
  }

  function emit(next) {
    current = next;
    for (const fn of listeners) {
      try {
        fn(current);
      } catch {
        /* listener isolation */
      }
    }
    return current;
  }

  function refreshFromDiskIfIdle() {
    if (activePromise) return current;
    if (current.state !== 'idle' && current.state !== 'paused') return current;
    let destPath;
    try {
      destPath = resolveDestPath();
    } catch {
      return current;
    }
    if (isGgufCachedAt(destPath, minBytes)) {
      let cachedSize = expectedBytes;
      try {
        cachedSize = fs.statSync(destPath).size;
      } catch {
        /* use expectedBytes */
      }
      current = buildSnapshot({
        state: 'ready',
        downloadedBytes: cachedSize,
        totalBytes: cachedSize,
        requiredBytes: null,
        availableBytes: null,
        code: null
      });
      return current;
    }
    const partial = readPartSizeSafe(destPath);
    if (partial > 0) {
      const meta = readDownloadMeta(destPath);
      current = buildSnapshot({
        state: 'paused',
        downloadedBytes: partial,
        totalBytes: meta?.expectedBytes || expectedBytes,
        requiredBytes: null,
        availableBytes: null,
        code: null
      });
    }
    return current;
  }

  function getSnapshot() {
    return refreshFromDiskIfIdle();
  }

  async function checkDiskSpace() {
    const destPath = resolveDestPath();
    if (isGgufCachedAt(destPath, minBytes)) {
      const cachedSize = fs.statSync(destPath).size;
      return emit(
        buildSnapshot({
          state: 'ready',
          downloadedBytes: cachedSize,
          totalBytes: cachedSize,
          requiredBytes: null,
          availableBytes: null,
          code: null
        })
      );
    }
    const partial = readPartSizeSafe(destPath);
    const meta = readDownloadMeta(destPath);
    const targetTotal = meta?.expectedBytes || expectedBytes;
    emit(
      buildSnapshot({
        state: 'checking_disk',
        downloadedBytes: partial,
        totalBytes: targetTotal,
        requiredBytes: null,
        availableBytes: null,
        code: null
      })
    );
    const res = await checkDownloadDiskSpace(destPath, {
      expectedBytes: targetTotal,
      existingPartBytes: partial,
      safetyMarginBytes,
      getAvailableDiskBytes: opts.getAvailableDiskBytes,
      statfsSync: opts.statfsSync
    });
    if (!res.ok) {
      return emit(
        buildSnapshot({
          state: 'insufficient_space',
          downloadedBytes: partial,
          totalBytes: targetTotal,
          requiredBytes: res.requiredBytes,
          availableBytes: res.availableBytes,
          code: L0_INSUFFICIENT_DISK_SPACE_CODE
        })
      );
    }
    return emit(
      buildSnapshot({
        state: partial > 0 ? 'paused' : 'idle',
        downloadedBytes: partial,
        totalBytes: targetTotal,
        requiredBytes: res.requiredBytes,
        availableBytes: res.availableBytes,
        code: null
      })
    );
  }

  function startOrResume() {
    if (activePromise) {
      return current;
    }
    const destPath = resolveDestPath();
    if (isGgufCachedAt(destPath, minBytes)) {
      const cachedSize = fs.statSync(destPath).size;
      return emit(
        buildSnapshot({
          state: 'ready',
          downloadedBytes: cachedSize,
          totalBytes: cachedSize,
          requiredBytes: null,
          availableBytes: null,
          code: null
        })
      );
    }

    const partial = readPartSizeSafe(destPath);
    const meta = readDownloadMeta(destPath);
    const targetTotal = meta?.expectedBytes || expectedBytes;
    abortController = new AbortController();
    const signal = abortController.signal;

    emit(
      buildSnapshot({
        state: 'checking_disk',
        downloadedBytes: partial,
        totalBytes: targetTotal,
        requiredBytes: null,
        availableBytes: null,
        code: null
      })
    );

    activePromise = (async () => {
      try {
        const result = await ensureFn(destPath, urls, {
          minBytes,
          expectedBytes: targetTotal,
          expectedSha256,
          safetyMarginBytes,
          fetch: opts.fetch,
          sleep: opts.sleep,
          getAvailableDiskBytes: opts.getAvailableDiskBytes,
          statfsSync: opts.statfsSync,
          signal,
          onStateChange: (ev) => {
            if (!ev || typeof ev !== 'object') return;
            emit(
              buildSnapshot({
                state: ev.state,
                downloadedBytes:
                  ev.downloadedBytes !== undefined ? ev.downloadedBytes : current.downloadedBytes,
                totalBytes: ev.totalBytes || targetTotal,
                requiredBytes: ev.requiredBytes ?? null,
                availableBytes: ev.availableBytes ?? null,
                code: ev.code ?? null
              })
            );
          },
          onProgress: ({ received, total }) => {
            emit(
              buildSnapshot({
                state: 'downloading',
                downloadedBytes: received,
                totalBytes: total || targetTotal,
                requiredBytes: null,
                availableBytes: null,
                code: null
              })
            );
          }
        });
        const finalBytes = Number(result?.bytes) || targetTotal;
        if (current.state !== 'ready') {
          emit(
            buildSnapshot({
              state: 'ready',
              downloadedBytes: finalBytes,
              totalBytes: finalBytes,
              requiredBytes: null,
              availableBytes: null,
              code: null
            })
          );
        }
      } catch (err) {
        if (isDownloadPausedError(err) || signal.aborted) {
          const pausedBytes = readPartSizeSafe(destPath) || current.downloadedBytes;
          emit(
            buildSnapshot({
              state: 'paused',
              downloadedBytes: pausedBytes,
              totalBytes: current.totalBytes || targetTotal,
              requiredBytes: null,
              availableBytes: null,
              code: null
            })
          );
        } else if (err instanceof L0DiskSpaceError || isDiskSpaceError(err)) {
          const spaceErr = err instanceof L0DiskSpaceError ? err : null;
          emit(
            buildSnapshot({
              state: 'insufficient_space',
              downloadedBytes: readPartSizeSafe(destPath) || current.downloadedBytes,
              totalBytes: current.totalBytes || targetTotal,
              requiredBytes: spaceErr?.requiredBytes ?? targetTotal + safetyMarginBytes,
              availableBytes: spaceErr?.availableBytes ?? null,
              code: L0_INSUFFICIENT_DISK_SPACE_CODE
            })
          );
        } else {
          emit(
            buildSnapshot({
              state: 'error',
              downloadedBytes: readPartSizeSafe(destPath) || current.downloadedBytes,
              totalBytes: current.totalBytes || targetTotal,
              requiredBytes: null,
              availableBytes: null,
              code: sanitizeDownloadErrorCode(err)
            })
          );
        }
      } finally {
        abortController = null;
        activePromise = null;
      }
    })();

    return current;
  }

  async function pause() {
    if (abortController && !abortController.signal.aborted) {
      abortController.abort('paused');
    }
    if (activePromise) {
      await activePromise;
    }
    return current;
  }

  async function waitForIdle() {
    if (activePromise) {
      await activePromise;
    }
    return current;
  }

  /**
   * @param {(snap: ReturnType<typeof getSnapshot>) => void} fn
   * @returns {() => void}
   */
  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }

  return {
    getSnapshot,
    checkDiskSpace,
    start: startOrResume,
    resume: startOrResume,
    pause,
    waitForIdle,
    subscribe
  };
}
