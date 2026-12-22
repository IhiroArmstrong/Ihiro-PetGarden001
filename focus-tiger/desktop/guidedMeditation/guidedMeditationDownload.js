/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import {
  ensureGgufDownloaded,
  l0PartPath
} from '../companion/l0Download.js';

export const GUIDED_MEDITATION_CACHE_DIRNAME = 'guided-meditation';

const USER_AGENT = 'FocusTiger-GuidedMeditation/1.0';

export const GUIDED_MEDITATION_CACHE_PATH_INVALID =
  'guided_meditation_cache_path_invalid';

/**
 * `lessonId` / `objectHash` arrive over IPC from the renderer and become
 * directory names. Only a single safe path segment is accepted so a crafted
 * value (`..`, `a/../../b`, backslashes, NUL, absolute paths) can never move
 * cache writes or deletes outside `userData/guided-meditation/`.
 * Catalog lesson ids (`concepts-habits-intro`) and hex / filename-stem hashes
 * all match.
 */
const SAFE_CACHE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSafeGuidedMeditationCacheSegment(value) {
  if (typeof value !== 'string') return false;
  if (!SAFE_CACHE_SEGMENT.test(value)) return false;
  return !value.includes('..');
}

/**
 * A pre-existing symlink inside the cache (e.g. `guided-meditation/<lessonId>`
 * pointing elsewhere) would let safe-looking segments escape the cache root.
 * Walk the existing ancestors of `destPath` and require their real paths to
 * stay under the real cache root.
 *
 * @param {string} cacheRoot
 * @param {string} destPath
 */
function assertNoSymlinkEscape(cacheRoot, destPath) {
  let realRoot;
  try {
    realRoot = fs.realpathSync(cacheRoot);
  } catch {
    return; // cache root not created yet
  }
  const segments = path
    .relative(path.resolve(cacheRoot), path.resolve(destPath))
    .split(path.sep)
    .filter(Boolean);
  let cursor = path.resolve(cacheRoot);
  for (const segment of segments) {
    cursor = path.join(cursor, segment);
    let real;
    try {
      real = fs.realpathSync(cursor);
    } catch {
      return; // this component does not exist yet, nor anything below it
    }
    if (real !== realRoot && !real.startsWith(realRoot + path.sep)) {
      throw new Error(GUIDED_MEDITATION_CACHE_PATH_INVALID);
    }
  }
}

/**
 * @param {unknown} lessonId
 * @param {unknown} objectHash
 */
export function assertSafeGuidedMeditationCacheSegments(lessonId, objectHash) {
  if (
    !isSafeGuidedMeditationCacheSegment(lessonId) ||
    !isSafeGuidedMeditationCacheSegment(objectHash)
  ) {
    throw new Error(GUIDED_MEDITATION_CACHE_PATH_INVALID);
  }
}

/** @type {Map<string, Promise<{ fileUrl: string, path: string, fromCache: boolean }>>} */
const inflight = new Map();

/**
 * @param {string} userDataDir
 * @param {string} lessonId
 * @param {string} objectHash
 * @param {GuidedMeditationRenditionKind} kind
 */
export function guidedMeditationCacheDestPath(
  userDataDir,
  lessonId,
  objectHash,
  kind
) {
  assertSafeGuidedMeditationCacheSegments(lessonId, objectHash);
  const ext = kind === 'audio' ? 'm4a' : 'mp4';
  const cacheRoot = path.join(userDataDir, GUIDED_MEDITATION_CACHE_DIRNAME);
  const destPath = path.join(
    cacheRoot,
    lessonId,
    objectHash,
    `delivery.${ext}`
  );
  const resolvedRoot = path.resolve(cacheRoot);
  if (!path.resolve(destPath).startsWith(resolvedRoot + path.sep)) {
    throw new Error(GUIDED_MEDITATION_CACHE_PATH_INVALID);
  }
  assertNoSymlinkEscape(cacheRoot, destPath);
  return destPath;
}

/**
 * A cache node that is not a regular file (a directory left by a crashed
 * copy, a dangling entry) can never be served or overwritten by rename, so
 * the lesson would fail on every launch. Drop such nodes before reading.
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
 * The shared resume downloader keeps `.part` for Range resume. When the
 * source ignores Range (responds 200 to a `bytes=N-` request) or the leftover
 * partial no longer matches the remote length, it reports these codes and
 * leaves the partial in place, so every later attempt repeats the failure.
 */
const STALE_PARTIAL_CODES = new Set([
  'model_download_source_no_range',
  'model_download_mirror_length_mismatch'
]);

/**
 * @param {string} destPath
 */
function discardPartialDownload(destPath) {
  for (const target of [l0PartPath(destPath), `${destPath}.meta.json`]) {
    try {
      fs.rmSync(target, { recursive: true, force: true });
    } catch {
      /* best effort */
    }
  }
}

/**
 * @param {string} filePath
 * @returns {string}
 */
export function sha256FileHex(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

/**
 * @param {string} destPath
 * @param {string} expectedSha256
 */
export function verifyGuidedMeditationSha256(destPath, expectedSha256) {
  const expected = String(expectedSha256 || '').trim().toLowerCase();
  if (!expected) return;
  const actual = sha256FileHex(destPath);
  if (actual !== expected) {
    try {
      fs.unlinkSync(destPath);
    } catch {
      /* ignore */
    }
    const part = l0PartPath(destPath);
    try {
      if (fs.existsSync(part)) fs.unlinkSync(part);
    } catch {
      /* ignore */
    }
    throw new Error('guided_meditation_sha256_mismatch');
  }
}

/**
 * @typedef {'video' | 'audio'} GuidedMeditationRenditionKind
 *
 * @param {{
 *   userDataDir: string,
 *   lessonId: string,
 *   kind: GuidedMeditationRenditionKind,
 *   url: string,
 *   objectHash: string,
 *   expectedSha256?: string,
 *   expectedBytes?: number,
 *   onProgress?: (info: { received: number, total: number | null }) => void,
 *   fetch?: typeof fetch
 * }} opts
 * @returns {Promise<{ fileUrl: string, path: string, fromCache: boolean }>}
 */
export async function ensureGuidedMeditationCached(opts) {
  const destPath = guidedMeditationCacheDestPath(
    opts.userDataDir,
    opts.lessonId,
    opts.objectHash,
    opts.kind
  );
  const key = destPath;
  const existing = inflight.get(key);
  if (existing) return existing;

  const job = (async () => {
    dropNonRegularCacheNode(destPath);
    dropNonRegularCacheNode(l0PartPath(destPath));
    const minBytes =
      Number.isFinite(Number(opts.expectedBytes)) && Number(opts.expectedBytes) > 0
        ? Number(opts.expectedBytes)
        : 1;
    if (fs.existsSync(destPath)) {
      try {
        verifyGuidedMeditationSha256(destPath, opts.expectedSha256 || '');
        return {
          path: destPath,
          fileUrl: pathToFileURL(destPath).href,
          fromCache: true
        };
      } catch {
        /* re-download */
      }
    }
    const fetchFn = opts.fetch || fetch;
    const downloadOpts = {
      onProgress: opts.onProgress,
      minBytes,
      fetch: (...args) =>
        fetchFn(args[0], {
          ...args[1],
          headers: {
            ...(args[1]?.headers || {}),
            'user-agent': USER_AGENT
          }
        })
    };
    let dl;
    try {
      dl = await ensureGgufDownloaded(destPath, opts.url, downloadOpts);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (!STALE_PARTIAL_CODES.has(code)) throw err;
      // Restart once from byte 0 instead of failing forever on the stale partial.
      discardPartialDownload(destPath);
      dl = await ensureGgufDownloaded(destPath, opts.url, downloadOpts);
    }
    verifyGuidedMeditationSha256(destPath, opts.expectedSha256 || '');
    return {
      path: dl.path,
      fileUrl: pathToFileURL(dl.path).href,
      fromCache: !dl.downloaded
    };
  })();

  inflight.set(key, job);
  try {
    return await job;
  } finally {
    inflight.delete(key);
  }
}

/**
 * @param {string} userDataDir
 * @param {string} lessonId
 * @param {string} objectHash
 * @param {GuidedMeditationRenditionKind} kind
 */
export function removeGuidedMeditationCacheEntry(
  userDataDir,
  lessonId,
  objectHash,
  kind
) {
  const destPath = guidedMeditationCacheDestPath(
    userDataDir,
    lessonId,
    objectHash,
    kind
  );
  for (const target of [destPath, l0PartPath(destPath), `${destPath}.meta.json`]) {
    try {
      if (fs.existsSync(target)) fs.unlinkSync(target);
    } catch {
      /* ignore */
    }
  }
}
