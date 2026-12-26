/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Resume-safe GGUF fetch: `.part` + `.meta.json`, HTTP Range, same-URL
 * retries, then mirror failover that does not wipe a compatible partial.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  L0_MODEL_EXPECTED_BYTES,
  L0_MODEL_FILENAME,
  L0_MODEL_MIN_BYTES
} from './l0Config.js';
import {
  L0_DISK_SAFETY_MARGIN_BYTES,
  L0DiskSpaceError,
  assertDownloadDiskSpace,
  isDiskSpaceError
} from './l0DiskSpace.js';
import {
  retireLegacyProductionGgufs,
  trySeedProductionFromSpikeCache
} from './l0SpikeSeed.js';
import { verifyGgufSha256 } from './l0GgufSha256.js';

export const L0_DOWNLOAD_ATTEMPTS_PER_URL = 5;
export const L0_DOWNLOAD_PAUSED_CODE = 'DOWNLOAD_PAUSED';

export class L0DownloadPausedError extends Error {
  /**
   * @param {{ downloadedBytes?: number, totalBytes?: number | null }} [info]
   */
  constructor(info = {}) {
    super(L0_DOWNLOAD_PAUSED_CODE);
    this.name = 'L0DownloadPausedError';
    this.code = L0_DOWNLOAD_PAUSED_CODE;
    this.state = 'paused';
    this.downloadedBytes = Math.max(0, Number(info?.downloadedBytes) || 0);
    const total = Number(info?.totalBytes);
    this.totalBytes = Number.isFinite(total) && total > 0 ? total : null;
  }
}

/**
 * @param {unknown} err
 * @returns {boolean}
 */
export function isDownloadPausedError(err) {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof L0DownloadPausedError) return true;
  return /** @type {{ code?: unknown }} */ (err).code === L0_DOWNLOAD_PAUSED_CODE;
}

/**
 * @param {AbortSignal | undefined} signal
 * @returns {boolean}
 */
function isPauseSignal(signal) {
  return Boolean(signal && signal.aborted);
}
export const L0_DOWNLOAD_RETRY_DELAYS_MS = [2000, 4000, 8000, 16000, 32000];

const PROGRESS_STEP_BYTES = 8 * 1024 * 1024;
const USER_AGENT = 'FocusTiger-L0Probe/1.0';

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function l0PartPath(destPath) {
  return `${destPath}.part`;
}

export function l0MetaPath(destPath) {
  return `${destPath}.meta.json`;
}

/**
 * Complete file: size must match Content-Length when known.
 * Without expected size, keep the HTML-guard floor (legacy 0.6B cache).
 *
 * @param {number} bytes
 * @param {number | null | undefined} expectedBytes
 * @param {number} [minBytes]
 */
/**
 * @param {string} destPath
 * @param {number} [minBytes]
 * @returns {boolean}
 */
export function isGgufCachedAt(destPath, minBytes = L0_MODEL_MIN_BYTES) {
  let st;
  try {
    st = fs.statSync(destPath);
  } catch {
    return false;
  }
  if (!st.isFile()) return false;
  const meta = readDownloadMeta(destPath);
  return isGgufDownloadComplete(st.size, meta?.expectedBytes, minBytes);
}

/**
 * Electron `desktop:dev` uses package `name` userData (`focus-tiger-desktop`),
 * while the packaged Dock name is `Samatia`. Darwin GGUF cache stays
 * `Application Support/Focus Tiger/companion-l0` (no user-data migration).
 * A complete GGUF in either folder must be reused — do not start a second
 * multi-GB download.
 *
 * @param {{
 *   userDataDir?: string,
 *   homeDir?: string,
 *   platform?: NodeJS.Platform,
 *   filename?: string,
 *   minBytes?: number
 * }} [opts]
 * @returns {string[]}
 */
export function listCompanionModelDirCandidates(opts = {}) {
  const dirs = [];
  const userDataDir = typeof opts.userDataDir === 'string' ? opts.userDataDir.trim() : '';
  if (userDataDir) dirs.push(path.join(userDataDir, 'companion-l0'));
  const platform = opts.platform || process.platform;
  const homeDir = opts.homeDir || os.homedir();
  if (platform === 'darwin' && homeDir) {
    dirs.push(
      path.join(homeDir, 'Library', 'Application Support', 'Focus Tiger', 'companion-l0')
    );
  }
  return [...new Set(dirs)];
}

/**
 * Directory that already holds a complete active GGUF, else the userData
 * download target (first candidate).
 *
 * @param {{
 *   userDataDir: string,
 *   homeDir?: string,
 *   platform?: NodeJS.Platform,
 *   filename?: string,
 *   minBytes?: number
 * }} opts
 * @returns {string}
 */
export function resolveCompanionModelDir(opts) {
  const filename = opts.filename || L0_MODEL_FILENAME;
  const minBytes = opts.minBytes ?? L0_MODEL_MIN_BYTES;
  const candidates = listCompanionModelDirCandidates(opts);
  if (candidates.length === 0) {
    throw new Error('companion_model_dir_unresolved');
  }
  for (const dir of candidates) {
    if (isGgufCachedAt(path.join(dir, filename), minBytes)) return dir;
  }
  return candidates[0];
}

export function isGgufDownloadComplete(
  bytes,
  expectedBytes,
  minBytes = L0_MODEL_MIN_BYTES
) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return false;
  const floor = Number(minBytes);
  const min = Number.isFinite(floor) && floor > 0 ? floor : 0;
  if (n < min) return false;
  const expected = Number(expectedBytes);
  if (Number.isFinite(expected) && expected > 0) return n === expected;
  return true;
}

/**
 * @param {unknown} urlOrUrls
 * @returns {string[]}
 */
export function normalizeDownloadUrls(urlOrUrls) {
  if (typeof urlOrUrls === 'string' && urlOrUrls.trim()) return [urlOrUrls.trim()];
  if (!Array.isArray(urlOrUrls)) return [];
  return urlOrUrls.map((u) => String(u || '').trim()).filter(Boolean);
}

/**
 * Keep `.part` when switching mirrors only if the new HEAD length matches.
 *
 * @param {{ partBytes: number, expectedBytes: number | null, headLength: number | null }} row
 */
export function canReusePartOnMirror(row) {
  const partBytes = Number(row?.partBytes) || 0;
  if (partBytes <= 0) return true;
  const headLength = Number(row?.headLength);
  if (!Number.isFinite(headLength) || headLength <= 0) return false;
  const expected = Number(row?.expectedBytes);
  if (Number.isFinite(expected) && expected > 0) return headLength === expected;
  return headLength > partBytes;
}

/**
 * @param {string} destPath
 * @returns {{ expectedBytes: number | null, etag: string | null, url: string | null } | null}
 */
export function readDownloadMeta(destPath) {
  const metaPath = l0MetaPath(destPath);
  if (!fs.existsSync(metaPath)) return null;
  try {
    const row = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const expected = Number(row?.expectedBytes);
    return {
      expectedBytes: Number.isFinite(expected) && expected > 0 ? expected : null,
      etag: typeof row?.etag === 'string' ? row.etag : null,
      url: typeof row?.url === 'string' ? row.url : null
    };
  } catch {
    return null;
  }
}

/**
 * @param {string} destPath
 * @param {{ expectedBytes?: number | null, etag?: string | null, url?: string | null }} meta
 */
export function writeDownloadMeta(destPath, meta) {
  const payload = {
    expectedBytes:
      Number.isFinite(Number(meta?.expectedBytes)) && Number(meta.expectedBytes) > 0
        ? Number(meta.expectedBytes)
        : null,
    etag: meta?.etag || null,
    url: meta?.url || null,
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(l0MetaPath(destPath), `${JSON.stringify(payload)}\n`);
}

function partBytes(destPath) {
  const partPath = l0PartPath(destPath);
  if (!fs.existsSync(partPath)) return 0;
  return fs.statSync(partPath).size;
}

/**
 * A cache node that is not a regular file (a directory left by a crashed
 * copy, a symlink) can never be served or replaced by rename. A directory at
 * the dest path used to be renamed to `.part` and then fail with
 * `model_download_mirror_length_mismatch` on every launch; a directory or
 * symlink at `.part` failed the same way, or wrote through the symlink.
 * Drop such nodes (never the symlink target) before reading.
 *
 * @param {string} target
 */
function dropNonRegularCacheNode(target) {
  let st;
  try {
    st = fs.lstatSync(target);
  } catch {
    return;
  }
  if (st.isFile()) return;
  try {
    fs.rmSync(target, { recursive: true, force: true });
  } catch {
    /* best effort */
  }
}

/**
 * When the source ignores Range (responds 200 to a `bytes=N-` request), the
 * leftover partial is kept for resume, so every later launch sends Range
 * again and fails with `model_download_source_no_range`.
 *
 * `model_download_mirror_length_mismatch` is deliberately NOT retried this
 * way: it is also raised when a mirror HEAD fails or differs, and dropping a
 * multi-GB partial on a transient HEAD failure would force a full re-download.
 */
function isStalePartialError(err) {
  return err instanceof Error && err.message === 'model_download_source_no_range';
}

/**
 * @param {string} destPath
 */
function discardPartialDownload(destPath) {
  for (const target of [l0PartPath(destPath), l0MetaPath(destPath)]) {
    try {
      fs.rmSync(target, { recursive: true, force: true });
    } catch {
      /* best effort */
    }
  }
}

/**
 * @param {string} destPath
 * @param {unknown} urlOrUrls
 * @param {{
 *   onProgress?: (info: { received: number, total: number | null }) => void,
 *   minBytes?: number,
 *   expectedSha256?: string,
 *   fetch?: typeof fetch,
 *   sleep?: (ms: number) => Promise<void>
 * }} [opts]
 * @returns {Promise<{ path: string, bytes: number, downloaded: boolean, url?: string }>}
 */
export async function ensureGgufDownloaded(destPath, urlOrUrls, opts = {}) {
  const urls = normalizeDownloadUrls(urlOrUrls);
  if (urls.length === 0) throw new Error('model_download_no_url');
  const minBytes = opts.minBytes ?? L0_MODEL_MIN_BYTES;
  const fetchFn = opts.fetch || fetch;
  const sleepFn = opts.sleep || defaultSleep;
  const onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : null;

  const dir = path.dirname(destPath);
  fs.mkdirSync(dir, { recursive: true });
  for (const node of [destPath, l0PartPath(destPath), l0MetaPath(destPath)]) {
    dropNonRegularCacheNode(node);
  }
  recoverIncompleteDest(destPath, minBytes);
  trySeedProductionFromSpikeCache(destPath);
  retireLegacyProductionGgufs(destPath);

  let cachedCorrupt = false;
  if (fs.existsSync(destPath)) {
    const bytes = fs.statSync(destPath).size;
    const meta = readDownloadMeta(destPath);
    if (isGgufDownloadComplete(bytes, meta?.expectedBytes, minBytes)) {
      if (opts.expectedSha256) {
        onStateChange?.({ state: 'verifying', downloadedBytes: bytes, totalBytes: bytes });
        try {
          verifyGgufSha256(destPath, opts.expectedSha256);
        } catch (err) {
          if (!(err instanceof Error && err.message === 'model_sha256_mismatch')) {
            throw err;
          }
          // A complete-sized but corrupt cache would otherwise fail every
          // launch with no way to recover; drop it and download again.
          discardCorruptCachedDest(destPath);
          cachedCorrupt = true;
        }
      }
      if (!cachedCorrupt) {
        onStateChange?.({ state: 'ready', downloadedBytes: bytes, totalBytes: bytes });
        return { path: destPath, bytes, downloaded: false };
      }
    }
  }

  const existingPart = partBytes(destPath);
  const metaBefore = readDownloadMeta(destPath);
  const resolvedExpectedBytes =
    Number.isFinite(Number(opts.expectedBytes)) && Number(opts.expectedBytes) > 0
      ? Number(opts.expectedBytes)
      : metaBefore?.expectedBytes ??
        (minBytes >= L0_MODEL_MIN_BYTES ? L0_MODEL_EXPECTED_BYTES : minBytes);
  const resolvedSafetyMargin =
    opts.safetyMarginBytes !== undefined
      ? opts.safetyMarginBytes
      : resolvedExpectedBytes >= 100_000_000
        ? L0_DISK_SAFETY_MARGIN_BYTES
        : 0;

  if (opts.skipDiskCheck !== true) {
    onStateChange?.({
      state: 'checking_disk',
      downloadedBytes: existingPart,
      totalBytes: resolvedExpectedBytes
    });
    try {
      await assertDownloadDiskSpace(destPath, {
        expectedBytes: resolvedExpectedBytes,
        existingPartBytes: existingPart,
        safetyMarginBytes: resolvedSafetyMargin,
        getAvailableDiskBytes: opts.getAvailableDiskBytes,
        statfsSync: opts.statfsSync
      });
    } catch (err) {
      if (err instanceof L0DiskSpaceError) {
        onStateChange?.({
          state: 'insufficient_space',
          code: err.code,
          requiredBytes: err.requiredBytes,
          availableBytes: err.availableBytes,
          downloadedBytes: existingPart,
          totalBytes: resolvedExpectedBytes
        });
      }
      throw err;
    }
  }

  const dlOpts = {
    onProgress: opts.onProgress,
    onStateChange,
    signal: opts.signal,
    minBytes,
    expectedBytes: resolvedExpectedBytes,
    expectedSha256: opts.expectedSha256,
    fetch: fetchFn,
    sleep: sleepFn
  };

  try {
    return await downloadFromUrls(destPath, urls, dlOpts);
  } catch (err) {
    if (!isStalePartialError(err)) throw err;
    // Restart once from byte 0 instead of failing forever on the stale partial.
    discardPartialDownload(destPath);
    return downloadFromUrls(destPath, urls, dlOpts);
  }
}

/**
 * @param {string} destPath
 * @param {string[]} urls
 * @param {{
 *   onProgress?: (info: { received: number, total: number | null }) => void,
 *   minBytes: number,
 *   expectedSha256?: string,
 *   fetch: typeof fetch,
 *   sleep: (ms: number) => Promise<void>
 * }} opts
 */
async function downloadFromUrls(destPath, urls, opts) {
  const minBytes = opts.minBytes;
  const fetchFn = opts.fetch;
  const sleepFn = opts.sleep;
  let lastError = null;
  for (const url of urls) {
    if (!(await canUseUrlWithExistingPart(destPath, url, fetchFn))) {
      lastError = new Error('model_download_mirror_length_mismatch');
      continue;
    }
    for (let attempt = 0; attempt < L0_DOWNLOAD_ATTEMPTS_PER_URL; attempt++) {
      if (isPauseSignal(opts.signal)) {
        const pausedBytes = partBytes(destPath);
        opts.onStateChange?.({
          state: 'paused',
          downloadedBytes: pausedBytes,
          totalBytes: opts.expectedBytes ?? null
        });
        throw new L0DownloadPausedError({
          downloadedBytes: pausedBytes,
          totalBytes: opts.expectedBytes ?? null
        });
      }
      try {
        const result = await downloadAttempt(destPath, url, {
          onProgress: opts.onProgress,
          onStateChange: opts.onStateChange,
          signal: opts.signal,
          minBytes,
          expectedBytes: opts.expectedBytes,
          expectedSha256: opts.expectedSha256,
          fetch: fetchFn
        });
        if (isGgufDownloadComplete(result.bytes, result.expectedBytes, minBytes)) {
          return {
            path: destPath,
            bytes: result.bytes,
            downloaded: true,
            url
          };
        }
        lastError = new Error(`model_download_incomplete_${result.bytes}`);
      } catch (err) {
        lastError = err;
        if (isDownloadPausedError(err) || isDiskSpaceError(err)) {
          throw err;
        }
        const code = err instanceof Error ? err.message : String(err);
        if (
          code === 'model_download_source_no_range' ||
          code === 'model_download_mirror_length_mismatch'
        ) {
          break;
        }
      }
      const delay = L0_DOWNLOAD_RETRY_DELAYS_MS[
        Math.min(attempt, L0_DOWNLOAD_RETRY_DELAYS_MS.length - 1)
      ];
      if (attempt < L0_DOWNLOAD_ATTEMPTS_PER_URL - 1) await sleepFn(delay);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(String(lastError || 'model_download_failed'));
}

function discardCorruptCachedDest(destPath) {
  for (const p of [destPath, l0PartPath(destPath)]) {
    try {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {
      /* best effort cleanup */
    }
  }
}

function recoverIncompleteDest(destPath, minBytes) {
  if (!fs.existsSync(destPath)) return;
  const bytes = fs.statSync(destPath).size;
  const meta = readDownloadMeta(destPath);
  if (isGgufDownloadComplete(bytes, meta?.expectedBytes, minBytes)) return;
  const partPath = l0PartPath(destPath);
  if (!fs.existsSync(partPath)) {
    fs.renameSync(destPath, partPath);
    return;
  }
  if (bytes > fs.statSync(partPath).size) {
    fs.unlinkSync(partPath);
    fs.renameSync(destPath, partPath);
    return;
  }
  fs.unlinkSync(destPath);
}

async function canUseUrlWithExistingPart(destPath, url, fetchFn) {
  const existing = partBytes(destPath);
  if (existing <= 0) return true;
  const meta = readDownloadMeta(destPath);
  if (meta?.url && meta.url === url) return true;
  const headLength = await headContentLength(url, fetchFn);
  return canReusePartOnMirror({
    partBytes: existing,
    expectedBytes: meta?.expectedBytes,
    headLength
  });
}

async function headContentLength(url, fetchFn) {
  try {
    const res = await fetchFn(url, {
      method: 'HEAD',
      redirect: 'follow',
      headers: { 'user-agent': USER_AGENT, accept: '*/*' }
    });
    if (!res.ok) return null;
    const n = Number(res.headers.get('content-length'));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/**
 * @param {string} destPath
 * @param {string} url
 * @param {{
 *   onProgress?: (info: { received: number, total: number | null }) => void,
 *   minBytes: number,
 *   fetch: typeof fetch
 * }} opts
 */
async function downloadAttempt(destPath, url, opts) {
  const partPath = l0PartPath(destPath);
  let startAt = partBytes(destPath);
  const meta = readDownloadMeta(destPath);
  const headLength = await headContentLength(url, opts.fetch);
  if (
    startAt > 0 &&
    !canReusePartOnMirror({
      partBytes: startAt,
      expectedBytes: meta?.expectedBytes ?? headLength,
      headLength
    })
  ) {
    throw new Error('model_download_mirror_length_mismatch');
  }

  /** @type {Record<string, string>} */
  const headers = {
    'user-agent': USER_AGENT,
    accept: '*/*'
  };
  if (startAt > 0) headers.range = `bytes=${startAt}-`;

  if (isPauseSignal(opts.signal)) {
    opts.onStateChange?.({
      state: 'paused',
      downloadedBytes: startAt,
      totalBytes: meta?.expectedBytes ?? headLength ?? opts.expectedBytes ?? null
    });
    throw new L0DownloadPausedError({
      downloadedBytes: startAt,
      totalBytes: meta?.expectedBytes ?? headLength ?? opts.expectedBytes ?? null
    });
  }
  const fetchInit = opts.signal
    ? { headers, redirect: 'follow', signal: opts.signal }
    : { headers, redirect: 'follow' };
  let res;
  try {
    res = await opts.fetch(url, fetchInit);
  } catch (err) {
    if (isPauseSignal(opts.signal)) {
      const pausedTotal = meta?.expectedBytes ?? headLength ?? opts.expectedBytes ?? null;
      opts.onStateChange?.({
        state: 'paused',
        downloadedBytes: startAt,
        totalBytes: pausedTotal
      });
      throw new L0DownloadPausedError({
        downloadedBytes: startAt,
        totalBytes: pausedTotal
      });
    }
    throw err;
  }
  if (res.status === 416) {
    const expected = meta?.expectedBytes || headLength;
    if (isGgufDownloadComplete(startAt, expected, opts.minBytes)) {
      verifyPartSha256OrDiscard(partPath, opts.expectedSha256);
      finalizePart(destPath, startAt, expected, url, res.headers.get('etag'));
      return { bytes: startAt, expectedBytes: expected };
    }
    // A .part larger than the whole model can never be resumed: every Range
    // request starts past the end and gets 416 again, so retries (and every
    // later launch) loop on range_unsatisfiable. Drop only that oversized
    // partial; a shorter partial that meets a 416 is kept as before.
    const knownTotal = [expected, headLength, opts.expectedBytes]
      .map(Number)
      .find((n) => Number.isFinite(n) && n > 0);
    if (knownTotal !== undefined && startAt > knownTotal) {
      discardPartialDownload(destPath);
    }
    throw new Error('model_download_range_unsatisfiable');
  }
  const resumable = res.status === 206;
  if (!res.ok && !resumable) {
    throw new Error(`model_download_http_${res.status}`);
  }
  if (startAt > 0 && !resumable) {
    throw new Error('model_download_source_no_range');
  }
  if (!res.body) throw new Error('model_download_empty_body');

  const totalHeader = res.headers.get('content-length');
  const chunkTotal = totalHeader ? Number(totalHeader) : null;
  const validChunkTotal =
    Number.isFinite(chunkTotal) && chunkTotal > 0 ? chunkTotal : null;
  const total =
    resumable && validChunkTotal !== null
      ? startAt + validChunkTotal
      : validChunkTotal !== null
        ? validChunkTotal
        : headLength;
  writeDownloadMeta(destPath, {
    expectedBytes: Number.isFinite(total) ? total : meta?.expectedBytes,
    etag: res.headers.get('etag'),
    url
  });

  const file = fs.createWriteStream(partPath, { flags: startAt > 0 ? 'a' : 'w' });
  let fileError = null;
  file.on('error', (err) => {
    if (!fileError) fileError = err;
  });
  const reader = res.body.getReader();
  let received = startAt;
  let lastLogged = startAt;
  let streamFailed = false;
  const numericTotal = Number.isFinite(total) ? total : null;
  opts.onStateChange?.({
    state: 'downloading',
    downloadedBytes: received,
    totalBytes: numericTotal
  });

  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  if (opts.signal) {
    if (opts.signal.aborted) onAbort();
    else opts.signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    for (;;) {
      if (fileError) throw fileError;
      if (isPauseSignal(opts.signal)) {
        throw new L0DownloadPausedError({
          downloadedBytes: received,
          totalBytes: numericTotal
        });
      }
      const { done, value } = await reader.read();
      if (isPauseSignal(opts.signal)) {
        throw new L0DownloadPausedError({
          downloadedBytes: received,
          totalBytes: numericTotal
        });
      }
      if (done) break;
      if (fileError) throw fileError;
      received += value.byteLength;
      const ok = file.write(Buffer.from(value));
      if (!ok) {
        await waitForStreamDrain(file, () => fileError);
      }
      if (received - lastLogged >= PROGRESS_STEP_BYTES || received === total) {
        lastLogged = received;
        opts.onProgress?.({
          received,
          total: numericTotal
        });
        opts.onStateChange?.({
          state: 'downloading',
          downloadedBytes: received,
          totalBytes: numericTotal
        });
      }
    }
  } catch (err) {
    streamFailed = true;
    await reader.cancel().catch(() => {});
    if (isPauseSignal(opts.signal) || isDownloadPausedError(err)) {
      const pausedErr = new L0DownloadPausedError({
        downloadedBytes: received,
        totalBytes: numericTotal
      });
      opts.onStateChange?.({
        state: 'paused',
        downloadedBytes: received,
        totalBytes: numericTotal
      });
      throw pausedErr;
    }
    if (isDiskSpaceError(err)) {
      const spaceErr = new L0DiskSpaceError({
        requiredBytes: numericTotal ?? opts.expectedBytes ?? opts.minBytes,
        availableBytes: null
      });
      opts.onStateChange?.({
        state: 'insufficient_space',
        code: spaceErr.code,
        requiredBytes: spaceErr.requiredBytes,
        availableBytes: spaceErr.availableBytes,
        downloadedBytes: received,
        totalBytes: numericTotal
      });
      throw spaceErr;
    }
    throw err;
  } finally {
    if (opts.signal) {
      opts.signal.removeEventListener('abort', onAbort);
    }
    try {
      await closeWriteStream(file, fileError);
    } catch (closeErr) {
      if (!streamFailed) throw closeErr;
    }
  }
  if (fileError) {
    if (isDiskSpaceError(fileError)) {
      const spaceErr = new L0DiskSpaceError({
        requiredBytes: numericTotal ?? opts.expectedBytes ?? opts.minBytes,
        availableBytes: null
      });
      opts.onStateChange?.({
        state: 'insufficient_space',
        code: spaceErr.code,
        requiredBytes: spaceErr.requiredBytes,
        availableBytes: spaceErr.availableBytes,
        downloadedBytes: received,
        totalBytes: numericTotal
      });
      throw spaceErr;
    }
    throw fileError;
  }

  const bytes = fs.existsSync(partPath) ? fs.statSync(partPath).size : received;
  const expected = Number.isFinite(total) ? total : readDownloadMeta(destPath)?.expectedBytes;
  if (!isGgufDownloadComplete(bytes, expected, opts.minBytes)) {
    // More bytes on disk than the model size means the partial is corrupt
    // (e.g. a source that ignored Content-Length). Keeping it would make the
    // next Range resume start past the end (HTTP 416) on every retry.
    const expectedNum = Number(expected);
    if (Number.isFinite(expectedNum) && expectedNum > 0 && bytes > expectedNum) {
      discardPartialDownload(destPath);
    }
    throw new Error(`model_download_incomplete_${bytes}`);
  }
  opts.onStateChange?.({
    state: 'verifying',
    downloadedBytes: bytes,
    totalBytes: Number.isFinite(expected) ? expected : bytes
  });
  verifyPartSha256OrDiscard(partPath, opts.expectedSha256);
  finalizePart(destPath, bytes, expected, url, res.headers.get('etag'));
  opts.onStateChange?.({
    state: 'ready',
    downloadedBytes: bytes,
    totalBytes: Number.isFinite(expected) ? expected : bytes
  });
  return { bytes, expectedBytes: expected };
}

function waitForStreamDrain(stream, getError) {
  const existing = getError();
  if (existing) return Promise.reject(existing);
  if (stream.destroyed || stream.writableEnded) {
    return Promise.reject(new Error('model_download_write_stream_closed'));
  }
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      stream.off('drain', onDrain);
      stream.off('error', onError);
      stream.off('close', onClose);
    };
    const onDrain = () => {
      cleanup();
      resolve();
    };
    const onError = (err) => {
      cleanup();
      reject(err);
    };
    const onClose = () => {
      cleanup();
      reject(getError() || new Error('model_download_write_stream_closed'));
    };
    stream.once('drain', onDrain);
    stream.once('error', onError);
    stream.once('close', onClose);
  });
}

function closeWriteStream(stream, priorError) {
  if (priorError || stream.destroyed) {
    if (!stream.destroyed) stream.destroy();
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      stream.off('error', onError);
      stream.off('close', onClose);
      if (err) reject(err);
      else resolve();
    };
    const onError = (err) => finish(err);
    const onClose = () => finish(null);
    stream.once('error', onError);
    stream.once('close', onClose);
    stream.end((err) => finish(err || null));
  });
}

function verifyPartSha256OrDiscard(partPath, expectedSha256) {
  if (!expectedSha256) return;
  try {
    verifyGgufSha256(partPath, expectedSha256);
  } catch (err) {
    if (err instanceof Error && err.message === 'model_sha256_mismatch') {
      try {
        if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
      } catch {
        /* best effort cleanup */
      }
    }
    throw err;
  }
}

function finalizePart(destPath, bytes, expectedBytes, url, etag) {
  const partPath = l0PartPath(destPath);
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(partPath, destPath);
  writeDownloadMeta(destPath, { expectedBytes, etag, url });
  void bytes;
}
