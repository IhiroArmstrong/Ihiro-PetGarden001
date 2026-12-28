/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin local neural TTS model store (Slice 2a).
 *
 * Standalone asset manager for the first silent download (distribution plan A):
 * Kokoro-82M v1.0 `model_q8f16.onnx` plus the default voices `bf_emma` (EN, en-gb)
 * and `jf_alpha` (JA), stored under `Application Support/Samatia/models/tts/`.
 *
 * Zero GPL: this module uses only Node built-ins (node:fs, node:fs/promises,
 * node:path, node:crypto, node:os) and adds no npm dependency. It does not
 * bundle or load espeak-ng, kokoro-js, or any phonemizer.
 *
 * Every public entry point returns a structured status and never throws, so a
 * failed download or an unreadable disk can never block app startup.
 */

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const NEURAL_TTS_MODEL_FILE = 'model_q8f16.onnx';
export const NEURAL_TTS_VOICE_BF_EMMA = 'voices/bf_emma.bin';
export const NEURAL_TTS_VOICE_JF_ALPHA = 'voices/jf_alpha.bin';
export const NEURAL_TTS_MANIFEST_FILE = 'manifest.json';

/** Assets that must be present and verified before the neural engine is ready. */
export const NEURAL_TTS_REQUIRED_ASSETS = Object.freeze([
  NEURAL_TTS_MODEL_FILE,
  NEURAL_TTS_VOICE_BF_EMMA,
  NEURAL_TTS_VOICE_JF_ALPHA
]);

export const NEURAL_TTS_STORE_STATUS = Object.freeze({
  READY: 'ready',
  NOT_DOWNLOADED: 'not_downloaded',
  INCOMPLETE: 'incomplete',
  CORRUPT: 'corrupt',
  INVALID_MANIFEST: 'invalid_manifest',
  CHECKSUM_MISMATCH: 'checksum_mismatch',
  DISK_FULL: 'disk_full',
  STORAGE_UNAVAILABLE: 'storage_unavailable',
  NETWORK_UNAVAILABLE: 'network_unavailable',
  INVALID_ASSET_PATH: 'invalid_asset_path',
  ABORTED: 'aborted'
});

const SHA256_HEX = /^[0-9a-f]{64}$/;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_DELAYS_MS = Object.freeze([400, 1200]);

/**
 * @param {unknown} value
 * @returns {string}
 */
function errorCode(value) {
  if (!value || typeof value !== 'object') return '';
  const code = /** @type {{ code?: unknown, cause?: { code?: unknown } }} */ (value).code;
  if (typeof code === 'string') return code;
  const cause = /** @type {{ cause?: { code?: unknown } }} */ (value).cause;
  if (cause && typeof cause.code === 'string') return cause.code;
  return '';
}

/**
 * @param {unknown} err
 * @returns {string}
 */
export function mapStorageErrorStatus(err) {
  const code = errorCode(err);
  if (code === 'ENOSPC' || code === 'EDQUOT') return NEURAL_TTS_STORE_STATUS.DISK_FULL;
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
    return NEURAL_TTS_STORE_STATUS.STORAGE_UNAVAILABLE;
  }
  return NEURAL_TTS_STORE_STATUS.STORAGE_UNAVAILABLE;
}

/**
 * Resolve the on-disk models directory.
 *
 * @param {{ modelsDir?: string, userDataDir?: string, homeDir?: string, platform?: string }} [options]
 * @returns {string}
 */
export function resolveNeuralTtsModelsDir(options = {}) {
  const modelsDir = typeof options.modelsDir === 'string' ? options.modelsDir.trim() : '';
  if (modelsDir) return path.resolve(modelsDir);

  const userDataDir = typeof options.userDataDir === 'string' ? options.userDataDir.trim() : '';
  if (userDataDir) return path.resolve(userDataDir, 'models', 'tts');

  const platform = options.platform || process.platform;
  const homeDir =
    typeof options.homeDir === 'string' && options.homeDir.trim()
      ? options.homeDir.trim()
      : os.homedir();

  if (platform === 'darwin') {
    return path.resolve(homeDir, 'Library', 'Application Support', 'Samatia', 'models', 'tts');
  }
  if (platform === 'win32') {
    return path.resolve(homeDir, 'AppData', 'Roaming', 'Samatia', 'models', 'tts');
  }
  return path.resolve(homeDir, '.local', 'share', 'Samatia', 'models', 'tts');
}

/**
 * A manifest relativePath must stay strictly inside modelsDir.
 *
 * @param {string} modelsDir
 * @param {unknown} relativePath
 * @returns {{ ok: true, absolutePath: string, relativePath: string } | { ok: false, reason: string }}
 */
export function resolveManifestAssetPath(modelsDir, relativePath) {
  if (typeof relativePath !== 'string' || !relativePath.trim()) {
    return { ok: false, reason: 'relativePath must be a non-empty string' };
  }
  const rel = relativePath.trim();
  if (rel.includes('\0') || rel.includes('\\')) {
    return { ok: false, reason: 'relativePath contains a forbidden character' };
  }
  if (path.isAbsolute(rel) || path.win32.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) {
    return { ok: false, reason: 'relativePath must not be absolute' };
  }
  const segments = rel.split('/');
  if (segments.some((segment) => segment === '..' || segment === '')) {
    return { ok: false, reason: 'relativePath must not escape the models directory' };
  }
  const root = path.resolve(modelsDir);
  const absolutePath = path.resolve(root, ...segments);
  const prefix = root.endsWith(path.sep) ? root : root + path.sep;
  if (absolutePath !== root && !absolutePath.startsWith(prefix)) {
    return { ok: false, reason: 'relativePath resolves outside the models directory' };
  }
  if (absolutePath === root) {
    return { ok: false, reason: 'relativePath must name a file' };
  }
  return { ok: true, absolutePath, relativePath: segments.join('/') };
}

/**
 * @param {unknown} manifest
 * @param {string} modelsDir
 * @returns {{ ok: true, manifest: { version: string, assets: Array<{ relativePath: string, sha256: string, bytes: number | null, url: string }> } } | { ok: false, status: string, reason: string }}
 */
export function validateNeuralTtsManifest(manifest, modelsDir) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
      reason: 'manifest must be an object'
    };
  }
  const record = /** @type {{ version?: unknown, assets?: unknown }} */ (manifest);
  if (typeof record.version !== 'string' || !record.version.trim()) {
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
      reason: 'manifest.version must be a non-empty string'
    };
  }
  if (!Array.isArray(record.assets) || record.assets.length === 0) {
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
      reason: 'manifest.assets must be a non-empty array'
    };
  }

  /** @type {Array<{ relativePath: string, sha256: string, bytes: number | null, url: string }>} */
  const assets = [];
  const seen = new Set();
  for (const raw of record.assets) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
        reason: 'each manifest asset must be an object'
      };
    }
    const asset = /** @type {{ relativePath?: unknown, sha256?: unknown, bytes?: unknown, url?: unknown }} */ (raw);
    const resolved = resolveManifestAssetPath(modelsDir, asset.relativePath);
    if (!resolved.ok) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_ASSET_PATH,
        reason: resolved.reason
      };
    }
    if (seen.has(resolved.relativePath)) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
        reason: 'manifest lists the same relativePath twice'
      };
    }
    seen.add(resolved.relativePath);
    const sha256 = typeof asset.sha256 === 'string' ? asset.sha256.trim().toLowerCase() : '';
    if (!SHA256_HEX.test(sha256)) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
        reason: 'asset sha256 must be 64 hex characters'
      };
    }
    let bytes = null;
    if (asset.bytes !== undefined && asset.bytes !== null) {
      if (typeof asset.bytes !== 'number' || !Number.isFinite(asset.bytes) || asset.bytes < 0) {
        return {
          ok: false,
          status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
          reason: 'asset bytes must be a non-negative number'
        };
      }
      bytes = asset.bytes;
    }
    const url = typeof asset.url === 'string' ? asset.url.trim() : '';
    assets.push({ relativePath: resolved.relativePath, sha256, bytes, url });
  }

  for (const required of NEURAL_TTS_REQUIRED_ASSETS) {
    if (!seen.has(required)) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
        reason: `manifest is missing required asset ${required}`
      };
    }
  }

  return {
    ok: true,
    manifest: { version: record.version.trim(), assets }
  };
}

/**
 * @param {string} filePath
 * @returns {Promise<string>}
 */
async function sha256File(filePath) {
  const hash = createHash('sha256');
  const stream = createReadStream(filePath);
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest('hex');
}

/**
 * @param {string} filePath
 * @returns {Promise<number | null>}
 */
async function fileSize(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile() ? stat.size : null;
  } catch (err) {
    if (errorCode(err) === 'ENOENT') return null;
    throw err;
  }
}

/**
 * @param {string} filePath
 */
async function unlinkIfExists(filePath) {
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (errorCode(err) !== 'ENOENT') throw err;
  }
}

/**
 * Retry delay. Resolves early when the optional signal aborts, and always
 * removes its abort listener so repeated retries cannot leak listeners.
 *
 * @param {number} ms
 * @param {AbortSignal} [signal]
 */
function sleep(ms, signal) {
  if (!ms || ms <= 0) return Promise.resolve();
  if (!signal) return new Promise((resolve) => setTimeout(resolve, ms));
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * @param {unknown} signal
 * @returns {boolean}
 */
function isAborted(signal) {
  return Boolean(signal && typeof signal === 'object' && /** @type {{ aborted?: unknown }} */ (signal).aborted === true);
}

/**
 * @param {unknown} err
 * @returns {boolean}
 */
function isAbortError(err) {
  if (!err || typeof err !== 'object') return false;
  const record = /** @type {{ name?: unknown, code?: unknown }} */ (err);
  return record.name === 'AbortError' || record.code === 'ABORT_ERR';
}

/**
 * Structured cancellation for downloadAssetAtomic. Never throws.
 *
 * @param {string} relativePath
 */
function abortedDownloadResult(relativePath) {
  return {
    ok: false,
    aborted: true,
    status: NEURAL_TTS_STORE_STATUS.ABORTED,
    relativePath,
    reason: 'aborted',
    retryable: false
  };
}

/**
 * Remove a partial download without throwing.
 *
 * @param {string} partPath
 */
async function discardPartial(partPath) {
  try {
    await unlinkIfExists(partPath);
  } catch {
    // Cancellation must stay structured even if the partial file cannot be removed.
  }
}

/**
 * Cancel an unread response body so an aborted request releases its connection.
 *
 * @param {unknown} response
 */
function cancelResponseBody(response) {
  try {
    const body = response && typeof response === 'object' ? /** @type {{ body?: { cancel?: () => unknown } }} */ (response).body : null;
    if (body && typeof body.cancel === 'function') {
      Promise.resolve(body.cancel()).catch(() => {});
    }
  } catch {
    // Ignore cancellation failures.
  }
}

/**
 * Run fetch, and settle as aborted as soon as the signal aborts even when the
 * fetch implementation ignores the signal. A late response is discarded.
 *
 * @param {typeof fetch} fetchImpl
 * @param {string} url
 * @param {Record<string, string>} headers
 * @param {AbortSignal | undefined} signal
 * @returns {Promise<{ aborted: true } | { aborted: false, response: any }>}
 */
async function fetchWithSignal(fetchImpl, url, headers, signal) {
  if (!signal) {
    return { aborted: false, response: await fetchImpl(url, { headers }) };
  }
  if (signal.aborted) return { aborted: true };
  const request = Promise.resolve().then(() => fetchImpl(url, { headers, signal }));
  /** @type {(() => void) | null} */
  let onAbort = null;
  const aborted = new Promise((resolve) => {
    onAbort = () => resolve('aborted');
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    const winner = await Promise.race([request.then((response) => ({ response })), aborted]);
    if (winner === 'aborted') {
      request.then((response) => cancelResponseBody(response)).catch(() => {});
      return { aborted: true };
    }
    return { aborted: false, response: /** @type {{ response: any }} */ (winner).response };
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}

/**
 * @param {unknown} body
 * @returns {import('node:stream').Readable | null}
 */
function bodyToNodeStream(body) {
  if (!body) return null;
  if (typeof (/** @type {{ pipe?: unknown }} */ (body).pipe) === 'function') {
    return /** @type {import('node:stream').Readable} */ (body);
  }
  if (typeof (/** @type {{ getReader?: unknown }} */ (body).getReader) === 'function') {
    return Readable.fromWeb(/** @type {any} */ (body));
  }
  return null;
}

/**
 * @param {Response | { status?: number, ok?: boolean, headers?: { get?: (name: string) => string | null }, body?: unknown, arrayBuffer?: () => Promise<ArrayBuffer> }} response
 * @param {string} name
 */
function headerValue(response, name) {
  const headers = response && response.headers;
  if (!headers || typeof headers.get !== 'function') return null;
  return headers.get(name);
}

/**
 * Download one asset into `<finalPath>.part`, verify SHA256, then rename.
 * Never throws.
 *
 * @param {{
 *   modelsDir: string,
 *   relativePath: string,
 *   url: string,
 *   sha256: string,
 *   bytes?: number | null,
 *   fetchImpl?: typeof fetch,
 *   diskSpaceChecker?: (modelsDir: string, requiredBytes: number) => unknown,
 *   maxRetries?: number,
 *   retryDelaysMs?: number[],
 *   signal?: AbortSignal
 * }} options
 */
export async function downloadAssetAtomic(options) {
  const modelsDir = options.modelsDir;
  const signal = options.signal && typeof options.signal === 'object' ? options.signal : undefined;
  const relativePathHint = typeof options.relativePath === 'string' ? options.relativePath : '';
  if (isAborted(signal)) {
    // Already cancelled: no network request, no directory or temp file is created.
    return abortedDownloadResult(relativePathHint);
  }
  try {
    const resolved = resolveManifestAssetPath(modelsDir, options.relativePath);
    if (!resolved.ok) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_ASSET_PATH,
        relativePath: typeof options.relativePath === 'string' ? options.relativePath : '',
        reason: resolved.reason
      };
    }
    const expected = typeof options.sha256 === 'string' ? options.sha256.trim().toLowerCase() : '';
    if (!SHA256_HEX.test(expected)) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
        relativePath: resolved.relativePath,
        reason: 'expected sha256 must be 64 hex characters'
      };
    }
    const url = typeof options.url === 'string' ? options.url.trim() : '';
    if (!url) {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
        relativePath: resolved.relativePath,
        reason: 'asset url is missing'
      };
    }

    const finalPath = resolved.absolutePath;
    const partPath = `${finalPath}.part`;
    await fs.mkdir(path.dirname(finalPath), { recursive: true });

    const existingSize = await fileSize(finalPath);
    if (existingSize !== null) {
      const existingHash = await sha256File(finalPath);
      if (existingHash === expected) {
        await unlinkIfExists(partPath);
        return {
          ok: true,
          status: NEURAL_TTS_STORE_STATUS.READY,
          relativePath: resolved.relativePath,
          skipped: true,
          bytes: existingSize
        };
      }
    }

    const requiredBytes =
      typeof options.bytes === 'number' && options.bytes > 0 ? options.bytes : 0;
    if (typeof options.diskSpaceChecker === 'function' && requiredBytes > 0) {
      let space;
      try {
        space = await options.diskSpaceChecker(modelsDir, requiredBytes);
      } catch {
        space = false;
      }
      const insufficient =
        space === false ||
        (space && typeof space === 'object' && /** @type {{ ok?: unknown }} */ (space).ok === false);
      if (insufficient) {
        return {
          ok: false,
          status: NEURAL_TTS_STORE_STATUS.DISK_FULL,
          relativePath: resolved.relativePath,
          reason: 'not enough free disk space'
        };
      }
    }

    const fetchImpl = options.fetchImpl || globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
        relativePath: resolved.relativePath,
        reason: 'fetch is unavailable'
      };
    }

    const maxRetries =
      Number.isInteger(options.maxRetries) && options.maxRetries >= 0
        ? options.maxRetries
        : DEFAULT_MAX_RETRIES;
    const retryDelaysMs = Array.isArray(options.retryDelaysMs)
      ? options.retryDelaysMs
      : DEFAULT_RETRY_DELAYS_MS;

    let lastFailure = {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
      relativePath: resolved.relativePath,
      reason: 'download did not start'
    };

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (isAborted(signal)) {
        await discardPartial(partPath);
        return abortedDownloadResult(resolved.relativePath);
      }
      if (attempt > 0) {
        const delay = retryDelaysMs[Math.min(attempt - 1, retryDelaysMs.length - 1)] ?? 0;
        await sleep(Number(delay) || 0, signal);
        if (isAborted(signal)) {
          await discardPartial(partPath);
          return abortedDownloadResult(resolved.relativePath);
        }
      }
      const result = await downloadOnce({
        fetchImpl,
        url,
        partPath,
        finalPath,
        expected,
        relativePath: resolved.relativePath,
        signal
      });
      if (result.ok) return result;
      lastFailure = result;
      if (result.aborted || !result.retryable) return result;
    }
    return lastFailure;
  } catch (err) {
    if (isAborted(signal) || isAbortError(err)) {
      return abortedDownloadResult(relativePathHint);
    }
    return {
      ok: false,
      status: mapStorageErrorStatus(err),
      relativePath: typeof options.relativePath === 'string' ? options.relativePath : '',
      reason: 'storage operation failed'
    };
  }
}

/**
 * @param {{
 *   fetchImpl: typeof fetch,
 *   url: string,
 *   partPath: string,
 *   finalPath: string,
 *   expected: string,
 *   relativePath: string,
 *   signal?: AbortSignal
 * }} input
 */
async function downloadOnce(input) {
  const { fetchImpl, url, partPath, finalPath, expected, relativePath, signal } = input;
  if (isAborted(signal)) {
    await discardPartial(partPath);
    return abortedDownloadResult(relativePath);
  }
  let partSize = (await fileSize(partPath)) ?? 0;
  /** @type {Record<string, string>} */
  const headers = {};
  if (partSize > 0) headers.Range = `bytes=${partSize}-`;

  let response;
  try {
    const fetched = await fetchWithSignal(fetchImpl, url, headers, signal);
    if (fetched.aborted) {
      await discardPartial(partPath);
      return abortedDownloadResult(relativePath);
    }
    response = fetched.response;
  } catch (err) {
    if (isAborted(signal) || isAbortError(err)) {
      await discardPartial(partPath);
      return abortedDownloadResult(relativePath);
    }
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
      relativePath,
      reason: 'network request failed',
      retryable: true
    };
  }

  if (isAborted(signal)) {
    cancelResponseBody(response);
    await discardPartial(partPath);
    return abortedDownloadResult(relativePath);
  }

  const status = Number(response && response.status);
  if (status === 416 && partSize > 0) {
    await unlinkIfExists(partPath);
    partSize = 0;
    try {
      const fetched = await fetchWithSignal(fetchImpl, url, {}, signal);
      if (fetched.aborted) {
        await discardPartial(partPath);
        return abortedDownloadResult(relativePath);
      }
      response = fetched.response;
    } catch (err) {
      if (isAborted(signal) || isAbortError(err)) {
        await discardPartial(partPath);
        return abortedDownloadResult(relativePath);
      }
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
        relativePath,
        reason: 'network request failed',
        retryable: true
      };
    }
    if (isAborted(signal)) {
      cancelResponseBody(response);
      await discardPartial(partPath);
      return abortedDownloadResult(relativePath);
    }
  }

  const httpStatus = Number(response && response.status);
  if (httpStatus === 200) {
    // Full body: restart from byte 0 even if a partial file was present.
    partSize = 0;
  } else if (httpStatus === 206 && partSize > 0) {
    const contentRange = headerValue(response, 'content-range');
    if (contentRange) {
      const match = /^bytes\s+(\d+)-/i.exec(contentRange.trim());
      if (!match || Number(match[1]) !== partSize) {
        await unlinkIfExists(partPath);
        return {
          ok: false,
          status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
          relativePath,
          reason: 'partial response did not match the resume offset',
          retryable: true
        };
      }
    }
  } else if (httpStatus >= 500 || httpStatus === 408 || httpStatus === 429) {
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
      relativePath,
      reason: 'server temporarily unavailable',
      retryable: true
    };
  } else {
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
      relativePath,
      reason: 'download was not successful',
      retryable: false
    };
  }

  try {
    if (isAborted(signal)) {
      cancelResponseBody(response);
      await discardPartial(partPath);
      return abortedDownloadResult(relativePath);
    }
    await fs.mkdir(path.dirname(partPath), { recursive: true });
    const stream = bodyToNodeStream(response.body);
    if (stream) {
      const writer = createWriteStream(partPath, { flags: partSize > 0 && httpStatus === 206 ? 'a' : 'w' });
      try {
        if (signal) await pipeline(stream, writer, { signal });
        else await pipeline(stream, writer);
      } finally {
        if (!writer.destroyed) writer.destroy();
      }
    } else if (typeof response.arrayBuffer === 'function') {
      const buffer = Buffer.from((await readBodyWithSignal(response, signal)) ?? new ArrayBuffer(0));
      if (isAborted(signal)) {
        await discardPartial(partPath);
        return abortedDownloadResult(relativePath);
      }
      if (partSize > 0 && httpStatus === 206) await fs.appendFile(partPath, buffer);
      else await fs.writeFile(partPath, buffer);
    } else {
      return {
        ok: false,
        status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
        relativePath,
        reason: 'response body was empty',
        retryable: true
      };
    }
  } catch (err) {
    if (isAborted(signal) || isAbortError(err)) {
      await discardPartial(partPath);
      return abortedDownloadResult(relativePath);
    }
    const code = errorCode(err);
    if (code === 'ENOSPC' || code === 'EDQUOT' || code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
      return {
        ok: false,
        status: mapStorageErrorStatus(err),
        relativePath,
        reason: 'could not write the download',
        retryable: false
      };
    }
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.NETWORK_UNAVAILABLE,
      relativePath,
      reason: 'download stream failed',
      retryable: true
    };
  }

  let actual;
  try {
    actual = await sha256File(partPath);
  } catch (err) {
    return {
      ok: false,
      status: mapStorageErrorStatus(err),
      relativePath,
      reason: 'could not read the downloaded file',
      retryable: false
    };
  }

  if (isAborted(signal)) {
    // Never rename a partial (or even a complete-but-cancelled) file over the final path.
    await discardPartial(partPath);
    return abortedDownloadResult(relativePath);
  }

  if (actual !== expected) {
    try {
      await unlinkIfExists(partPath);
    } catch {
      // Keep the previously written final file even if the partial cleanup fails.
    }
    return {
      ok: false,
      status: NEURAL_TTS_STORE_STATUS.CHECKSUM_MISMATCH,
      relativePath,
      reason: 'downloaded file did not match the expected checksum',
      retryable: false
    };
  }

  try {
    await fs.rename(partPath, finalPath);
  } catch (err) {
    return {
      ok: false,
      status: mapStorageErrorStatus(err),
      relativePath,
      reason: 'could not finalize the downloaded file',
      retryable: false
    };
  }

  const bytes = (await fileSize(finalPath)) ?? 0;
  return {
    ok: true,
    status: NEURAL_TTS_STORE_STATUS.READY,
    relativePath,
    skipped: false,
    bytes
  };
}

/**
 * Read a non-streaming body, settling early when the signal aborts.
 *
 * @param {{ arrayBuffer: () => Promise<ArrayBuffer> }} response
 * @param {AbortSignal | undefined} signal
 * @returns {Promise<ArrayBuffer | null>}
 */
async function readBodyWithSignal(response, signal) {
  if (!signal) return response.arrayBuffer();
  if (signal.aborted) return null;
  const body = Promise.resolve().then(() => response.arrayBuffer());
  body.catch(() => {});
  /** @type {(() => void) | null} */
  let onAbort = null;
  const aborted = new Promise((resolve) => {
    onAbort = () => resolve(null);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return /** @type {ArrayBuffer | null} */ (await Promise.race([body, aborted]));
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}

/**
 * @param {string} modelsDir
 * @param {{ version: string, assets: Array<{ relativePath: string, sha256: string, bytes: number | null, url: string }> }} manifest
 */
async function writeManifestAtomic(modelsDir, manifest) {
  const finalPath = path.join(modelsDir, NEURAL_TTS_MANIFEST_FILE);
  const partPath = `${finalPath}.part`;
  const payload = `${JSON.stringify(
    {
      version: manifest.version,
      assets: manifest.assets.map((asset) => ({
        relativePath: asset.relativePath,
        sha256: asset.sha256,
        bytes: asset.bytes,
        url: asset.url
      }))
    },
    null,
    2
  )}\n`;
  await fs.writeFile(partPath, payload, 'utf8');
  await fs.rename(partPath, finalPath);
}

/**
 * @param {string} filePath
 * @returns {Promise<unknown | null>}
 */
async function readJsonIfPresent(filePath) {
  try {
    const text = await fs.readFile(filePath, 'utf8');
    return JSON.parse(text);
  } catch (err) {
    if (errorCode(err) === 'ENOENT') return null;
    if (err instanceof SyntaxError) return { __invalidJson: true };
    throw err;
  }
}

/**
 * Query whether the neural TTS model set is present and verified.
 * Never throws.
 *
 * @param {{
 *   modelsDir?: string,
 *   userDataDir?: string,
 *   homeDir?: string,
 *   platform?: string,
 *   expectedManifest?: unknown,
 *   verifyChecksums?: boolean
 * }} [options]
 */
export async function getModelReadiness(options = {}) {
  const modelsDir = resolveNeuralTtsModelsDir(options);
  const empty = {
    ready: false,
    status: NEURAL_TTS_STORE_STATUS.NOT_DOWNLOADED,
    modelsDir,
    manifestVersion: null,
    verifiedAssets: [],
    missingAssets: [...NEURAL_TTS_REQUIRED_ASSETS],
    corruptAssets: [],
    reason: 'models are not downloaded'
  };

  try {
    let manifestSource = options.expectedManifest;
    if (manifestSource === undefined) {
      const manifestPath = path.join(modelsDir, NEURAL_TTS_MANIFEST_FILE);
      let dirExists = true;
      try {
        const stat = await fs.stat(modelsDir);
        dirExists = stat.isDirectory();
      } catch (err) {
        if (errorCode(err) === 'ENOENT') dirExists = false;
        else {
          return {
            ...empty,
            status: mapStorageErrorStatus(err),
            reason: 'models directory is not readable'
          };
        }
      }
      if (!dirExists) return empty;
      manifestSource = await readJsonIfPresent(manifestPath);
      if (manifestSource === null) {
        const missing = [];
        for (const required of NEURAL_TTS_REQUIRED_ASSETS) {
          const size = await fileSize(path.join(modelsDir, required));
          if (size === null) missing.push(required);
        }
        return {
          ...empty,
          missingAssets: missing.length ? missing : [...NEURAL_TTS_REQUIRED_ASSETS],
          reason: 'manifest is missing'
        };
      }
      if (manifestSource && typeof manifestSource === 'object' && manifestSource.__invalidJson) {
        return {
          ...empty,
          status: NEURAL_TTS_STORE_STATUS.INVALID_MANIFEST,
          missingAssets: [],
          reason: 'manifest is not valid JSON'
        };
      }
    }

    const validated = validateNeuralTtsManifest(manifestSource, modelsDir);
    if (!validated.ok) {
      return {
        ...empty,
        status: validated.status,
        missingAssets: [],
        reason: validated.reason
      };
    }

    const verifyChecksums = options.verifyChecksums !== false;
    const verifiedAssets = [];
    const missingAssets = [];
    const corruptAssets = [];

    for (const required of NEURAL_TTS_REQUIRED_ASSETS) {
      const asset = validated.manifest.assets.find((item) => item.relativePath === required);
      const resolved = resolveManifestAssetPath(modelsDir, required);
      if (!asset || !resolved.ok) {
        missingAssets.push(required);
        continue;
      }
      const size = await fileSize(resolved.absolutePath);
      if (size === null) {
        missingAssets.push(required);
        continue;
      }
      if (verifyChecksums) {
        const actual = await sha256File(resolved.absolutePath);
        if (actual !== asset.sha256) {
          corruptAssets.push(required);
          continue;
        }
      }
      verifiedAssets.push(required);
    }

    if (corruptAssets.length) {
      return {
        ready: false,
        status: NEURAL_TTS_STORE_STATUS.CORRUPT,
        modelsDir,
        manifestVersion: validated.manifest.version,
        verifiedAssets,
        missingAssets,
        corruptAssets,
        reason: 'one or more assets failed checksum verification'
      };
    }
    if (missingAssets.length) {
      const status =
        verifiedAssets.length === 0 && missingAssets.length === NEURAL_TTS_REQUIRED_ASSETS.length
          ? NEURAL_TTS_STORE_STATUS.NOT_DOWNLOADED
          : NEURAL_TTS_STORE_STATUS.INCOMPLETE;
      return {
        ready: false,
        status: missingAssets.length === NEURAL_TTS_REQUIRED_ASSETS.length
          ? NEURAL_TTS_STORE_STATUS.NOT_DOWNLOADED
          : status,
        modelsDir,
        manifestVersion: validated.manifest.version,
        verifiedAssets,
        missingAssets,
        corruptAssets,
        reason: 'one or more required assets are missing'
      };
    }
    return {
      ready: true,
      status: NEURAL_TTS_STORE_STATUS.READY,
      modelsDir,
      manifestVersion: validated.manifest.version,
      verifiedAssets,
      missingAssets: [],
      corruptAssets: [],
      reason: null
    };
  } catch (err) {
    return {
      ...empty,
      status: mapStorageErrorStatus(err),
      reason: 'could not inspect the models directory'
    };
  }
}

/**
 * Download every required asset, then write manifest.json atomically.
 * Never throws and never blocks startup.
 *
 * @param {{
 *   modelsDir?: string,
 *   userDataDir?: string,
 *   homeDir?: string,
 *   platform?: string,
 *   manifest?: unknown,
 *   expectedManifest?: unknown,
 *   fetchImpl?: typeof fetch,
 *   diskSpaceChecker?: (modelsDir: string, requiredBytes: number) => unknown,
 *   maxRetries?: number,
 *   retryDelaysMs?: number[],
 *   signal?: AbortSignal
 * }} [options]
 */
export async function ensureNeuralTtsModelsReady(options = {}) {
  const modelsDir = resolveNeuralTtsModelsDir(options);
  const signal = options.signal && typeof options.signal === 'object' ? options.signal : undefined;
  /**
   * @param {unknown} [manifest]
   */
  const cancelled = async (manifest) => {
    let readiness;
    try {
      readiness = await getModelReadiness(
        manifest === undefined ? { modelsDir } : { modelsDir, expectedManifest: manifest }
      );
    } catch {
      readiness = {
        modelsDir,
        manifestVersion: null,
        verifiedAssets: [],
        missingAssets: [...NEURAL_TTS_REQUIRED_ASSETS],
        corruptAssets: []
      };
    }
    return {
      ok: false,
      ...readiness,
      ready: false,
      aborted: true,
      status: NEURAL_TTS_STORE_STATUS.ABORTED,
      reason: 'aborted'
    };
  };
  if (isAborted(signal)) {
    // Already cancelled: do not validate, create directories, or start a download.
    return cancelled();
  }
  try {
    const source = options.manifest ?? options.expectedManifest;
    const validated = validateNeuralTtsManifest(source, modelsDir);
    if (!validated.ok) {
      return {
        ok: false,
        ready: false,
        status: validated.status,
        modelsDir,
        manifestVersion: null,
        verifiedAssets: [],
        missingAssets: [],
        corruptAssets: [],
        reason: validated.reason
      };
    }

    await fs.mkdir(modelsDir, { recursive: true });

    const requiredBytes = validated.manifest.assets
      .filter((asset) => NEURAL_TTS_REQUIRED_ASSETS.includes(asset.relativePath))
      .reduce((sum, asset) => sum + (typeof asset.bytes === 'number' ? asset.bytes : 0), 0);

    if (typeof options.diskSpaceChecker === 'function' && requiredBytes > 0) {
      let space;
      try {
        space = await options.diskSpaceChecker(modelsDir, requiredBytes);
      } catch {
        space = false;
      }
      const insufficient =
        space === false ||
        (space && typeof space === 'object' && /** @type {{ ok?: unknown }} */ (space).ok === false);
      if (insufficient) {
        const readiness = await getModelReadiness({ modelsDir, expectedManifest: validated.manifest });
        return {
          ok: false,
          ...readiness,
          ready: false,
          status: NEURAL_TTS_STORE_STATUS.DISK_FULL,
          reason: 'not enough free disk space'
        };
      }
    }

    for (const required of NEURAL_TTS_REQUIRED_ASSETS) {
      if (isAborted(signal)) return cancelled(validated.manifest);
      const asset = validated.manifest.assets.find((item) => item.relativePath === required);
      const downloaded = await downloadAssetAtomic({
        modelsDir,
        relativePath: required,
        url: asset.url,
        sha256: asset.sha256,
        bytes: asset.bytes,
        fetchImpl: options.fetchImpl,
        diskSpaceChecker: options.diskSpaceChecker,
        maxRetries: options.maxRetries,
        retryDelaysMs: options.retryDelaysMs,
        ...(signal ? { signal } : {})
      });
      if (downloaded.aborted || (isAborted(signal) && !downloaded.ok)) {
        return cancelled(validated.manifest);
      }
      if (!downloaded.ok) {
        const readiness = await getModelReadiness({ modelsDir, expectedManifest: validated.manifest });
        return {
          ok: false,
          ...readiness,
          ready: false,
          status: downloaded.status,
          reason: downloaded.reason
        };
      }
    }

    if (isAborted(signal)) return cancelled(validated.manifest);
    await writeManifestAtomic(modelsDir, validated.manifest);
    const readiness = await getModelReadiness({ modelsDir });
    return {
      ok: readiness.ready,
      ...readiness
    };
  } catch (err) {
    if (isAborted(signal) || isAbortError(err)) return cancelled();
    return {
      ok: false,
      ready: false,
      status: mapStorageErrorStatus(err),
      modelsDir,
      manifestVersion: null,
      verifiedAssets: [],
      missingAssets: [...NEURAL_TTS_REQUIRED_ASSETS],
      corruptAssets: [],
      reason: 'could not prepare the models directory'
    };
  }
}
