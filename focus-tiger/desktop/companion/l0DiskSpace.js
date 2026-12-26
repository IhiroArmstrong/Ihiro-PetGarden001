/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pre-download disk space check for the local Gemma-4-E4B (4.22 GB) GGUF.
 * Requires remaining model bytes plus a ~1.28 GB safety margin (~5.50 GB total
 * for a fresh Gemma-4-E4B download) and surfaces product-level structured state
 * without leaking raw ENOSPC stacks.
 */

import fs from 'node:fs';
import path from 'node:path';
import { L0_MODEL_EXPECTED_BYTES } from './l0Config.js';

/** Safety headroom so macOS virtual memory and atomic rename stay comfortable. */
export const L0_DISK_SAFETY_MARGIN_BYTES = 1_284_304_224;

export const L0_INSUFFICIENT_DISK_SPACE_CODE = 'INSUFFICIENT_DISK_SPACE';

export class L0DiskSpaceError extends Error {
  /**
   * @param {{ requiredBytes: number, availableBytes: number | null }} info
   */
  constructor(info) {
    super(L0_INSUFFICIENT_DISK_SPACE_CODE);
    this.name = 'L0DiskSpaceError';
    this.code = L0_INSUFFICIENT_DISK_SPACE_CODE;
    this.state = 'insufficient_space';
    this.requiredBytes = Math.max(0, Number(info?.requiredBytes) || 0);
    this.availableBytes =
      info?.availableBytes === null || info?.availableBytes === undefined
        ? null
        : Math.max(0, Number(info.availableBytes) || 0);
  }
}

/**
 * @param {unknown} err
 * @returns {boolean}
 */
export function isDiskSpaceError(err) {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof L0DiskSpaceError) return true;
  const code = /** @type {{ code?: unknown }} */ (err).code;
  if (code === L0_INSUFFICIENT_DISK_SPACE_CODE || code === 'ENOSPC') return true;
  const msg = err instanceof Error ? err.message : '';
  return msg === L0_INSUFFICIENT_DISK_SPACE_CODE || /\bENOSPC\b/.test(msg);
}

/**
 * @param {{
 *   expectedBytes?: number | null,
 *   existingPartBytes?: number,
 *   safetyMarginBytes?: number
 * }} [opts]
 * @returns {number}
 */
export function computeRequiredDownloadBytes(opts = {}) {
  // Explicit null / non-object options degrade to defaults instead of throwing.
  if (!opts || typeof opts !== 'object') opts = {};
  const expected =
    Number.isFinite(Number(opts.expectedBytes)) && Number(opts.expectedBytes) > 0
      ? Number(opts.expectedBytes)
      : L0_MODEL_EXPECTED_BYTES;
  const existing =
    Number.isFinite(Number(opts.existingPartBytes)) && Number(opts.existingPartBytes) > 0
      ? Number(opts.existingPartBytes)
      : 0;
  const margin =
    opts.safetyMarginBytes !== undefined && Number.isFinite(Number(opts.safetyMarginBytes))
      ? Math.max(0, Number(opts.safetyMarginBytes))
      : L0_DISK_SAFETY_MARGIN_BYTES;
  const remaining = Math.max(0, expected - existing);
  return remaining + margin;
}

/**
 * Walk up from targetPath to the nearest existing directory so statfs succeeds
 * even before the cache folder is created.
 *
 * @param {string} targetPath
 * @returns {string}
 */
function resolveExistingAncestor(targetPath) {
  let current = path.resolve(String(targetPath || '.'));
  for (let i = 0; i < 32; i++) {
    try {
      if (fs.existsSync(current)) {
        const st = fs.statSync(current);
        return st.isDirectory() ? current : path.dirname(current);
      }
    } catch {
      /* keep walking up */
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.parse(current).root || '/';
}

/**
 * @param {string} targetPath
 * @param {{ statfsSync?: typeof fs.statfsSync }} [opts]
 * @returns {number | null}
 */
export function probeAvailableDiskBytes(targetPath, opts = {}) {
  if (!opts || typeof opts !== 'object') opts = {};
  const statfsFn = opts.statfsSync || fs.statfsSync;
  if (typeof statfsFn !== 'function') return null;
  try {
    const dir = resolveExistingAncestor(targetPath);
    const st = statfsFn(dir);
    if (!st || typeof st !== 'object') return null;
    const bavail = Number(st.bavail);
    const bsize = Number(st.bsize);
    if (!Number.isFinite(bavail) || !Number.isFinite(bsize) || bavail < 0 || bsize <= 0) {
      return null;
    }
    return Math.floor(bavail * bsize);
  } catch {
    return null;
  }
}

/**
 * @param {string} destPath
 * @param {{
 *   expectedBytes?: number | null,
 *   existingPartBytes?: number,
 *   safetyMarginBytes?: number,
 *   getAvailableDiskBytes?: (dir: string) => number | null | Promise<number | null>,
 *   statfsSync?: typeof fs.statfsSync
 * }} [opts]
 * @returns {Promise<{
 *   ok: boolean,
 *   state: 'ok' | 'insufficient_space',
 *   code: null | 'INSUFFICIENT_DISK_SPACE',
 *   requiredBytes: number,
 *   availableBytes: number | null,
 *   skipped: boolean
 * }>}
 */
export async function checkDownloadDiskSpace(destPath, opts = {}) {
  if (!opts || typeof opts !== 'object') opts = {};
  const requiredBytes = computeRequiredDownloadBytes({
    expectedBytes: opts.expectedBytes,
    existingPartBytes: opts.existingPartBytes,
    safetyMarginBytes: opts.safetyMarginBytes
  });
  const targetDir = path.dirname(String(destPath || '.'));
  let availableBytes = null;
  try {
    if (typeof opts.getAvailableDiskBytes === 'function') {
      const raw = await opts.getAvailableDiskBytes(targetDir);
      availableBytes =
        raw === null || raw === undefined || !Number.isFinite(Number(raw))
          ? null
          : Math.max(0, Math.floor(Number(raw)));
    } else {
      availableBytes = probeAvailableDiskBytes(targetDir, { statfsSync: opts.statfsSync });
    }
  } catch {
    availableBytes = null;
  }

  if (availableBytes === null) {
    return {
      ok: true,
      state: 'ok',
      code: null,
      requiredBytes,
      availableBytes: null,
      skipped: true
    };
  }

  if (availableBytes < requiredBytes) {
    return {
      ok: false,
      state: 'insufficient_space',
      code: L0_INSUFFICIENT_DISK_SPACE_CODE,
      requiredBytes,
      availableBytes,
      skipped: false
    };
  }

  return {
    ok: true,
    state: 'ok',
    code: null,
    requiredBytes,
    availableBytes,
    skipped: false
  };
}

/**
 * @param {string} destPath
 * @param {Parameters<typeof checkDownloadDiskSpace>[1]} [opts]
 */
export async function assertDownloadDiskSpace(destPath, opts = {}) {
  const result = await checkDownloadDiskSpace(destPath, opts);
  if (!result.ok) {
    throw new L0DiskSpaceError({
      requiredBytes: result.requiredBytes,
      availableBytes: result.availableBytes
    });
  }
  return result;
}
