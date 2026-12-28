/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Generic per-feature free trial counter (default: 3 full free tries per paid feature).
 *
 * Follows the standalone, dependency-light style of `freeLocalAiTrialCounter.js`,
 * but keeps one independent count per `featureId` (e.g. `'personal_rituals'`).
 *
 * Storage shape (one key, `PAID_FEATURE_TRIAL_COUNTS_V1`):
 *   `{ "personal_rituals": 2, "other_feature": 1 }`
 *
 * The key uses the `samatia.*` family like `samatia.free-local-ai-trials.v1`,
 * deliberately outside the `focus-tiger.*.v1` DEV reset whitelist and outside
 * practice-backup export (a restored backup must not refill or reset trials).
 *
 * This module never decides entitlement. Paid access stays with the existing
 * entitlement checks; callers combine the two.
 *
 * Missing / corrupt / unavailable storage reads as "0 used" and never throws.
 */

import { PAID_FEATURE_TRIAL_COUNTS_V1 } from './localStateKeys.js';

export const DEFAULT_PAID_FEATURE_FREE_TRIALS = 3;

export const PAID_FEATURE_TRIAL_STORAGE_KEY = PAID_FEATURE_TRIAL_COUNTS_V1;

/**
 * @typedef {{
 *   featureId: string | null,
 *   used: number,
 *   limit: number,
 *   remaining: number,
 *   exhausted: boolean
 * }} PaidFeatureTrialState
 */

/**
 * @typedef {{ limit?: number, storage?: Storage | null }} PaidFeatureTrialOptions
 */

function getSafeLocalStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

/**
 * @param {PaidFeatureTrialOptions | null | undefined} opts
 * @returns {Storage | null | undefined}
 */
function resolveStorage(opts) {
  if (opts && typeof opts === 'object' && 'storage' in opts) {
    return opts.storage ?? null;
  }
  return getSafeLocalStorage();
}

/**
 * @param {PaidFeatureTrialOptions | null | undefined} opts
 * @returns {number}
 */
function resolveLimit(opts) {
  const raw = opts && typeof opts === 'object' ? opts.limit : undefined;
  if (raw === undefined || raw === null) return DEFAULT_PAID_FEATURE_FREE_TRIALS;
  const n = typeof raw === 'number' ? raw : Number.NaN;
  if (!Number.isFinite(n) || n < 0) return DEFAULT_PAID_FEATURE_FREE_TRIALS;
  return Math.floor(n);
}

/**
 * @param {unknown} featureId
 * @returns {string | null} trimmed id, or null when invalid
 */
export function normalizePaidFeatureId(featureId) {
  if (typeof featureId !== 'string') return null;
  const id = featureId.trim();
  return id.length > 0 ? id : null;
}

/**
 * @param {unknown} value
 * @returns {number} non-negative integer count (0 when unusable)
 */
function normalizeCount(value) {
  const n = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/**
 * @param {unknown} raw parsed JSON or raw string
 * @returns {Record<string, number>}
 */
export function normalizePaidFeatureTrialMap(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  /** @type {Record<string, number>} */
  const out = Object.create(null);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  const o = /** @type {Record<string, unknown>} */ (value);
  for (const key of Object.keys(o)) {
    const id = normalizePaidFeatureId(key);
    if (!id) continue;
    const count = normalizeCount(o[key]);
    if (count > 0) out[id] = count;
  }
  return out;
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {Record<string, number>}
 */
function readMap(storage) {
  const result = readMapResult(storage);
  return result.map;
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {{ ok: boolean, map: Record<string, number> }}
 */
function readMapResult(storage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { ok: false, map: normalizePaidFeatureTrialMap(null) };
  }
  try {
    return {
      ok: true,
      map: normalizePaidFeatureTrialMap(storage.getItem(PAID_FEATURE_TRIAL_STORAGE_KEY))
    };
  } catch {
    return { ok: false, map: normalizePaidFeatureTrialMap(null) };
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {Record<string, number>} map
 * @returns {boolean}
 */
function writeMap(storage, map) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    if (Object.keys(map).length === 0 && typeof storage.removeItem === 'function') {
      storage.removeItem(PAID_FEATURE_TRIAL_STORAGE_KEY);
      return true;
    }
    storage.setItem(PAID_FEATURE_TRIAL_STORAGE_KEY, JSON.stringify({ ...map }));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string | null} id
 * @param {number} used
 * @param {number} limit
 * @returns {PaidFeatureTrialState}
 */
function buildState(id, used, limit) {
  const clamped = Math.min(limit, Math.max(0, used));
  const remaining = Math.max(0, limit - clamped);
  return {
    featureId: id,
    used: clamped,
    limit,
    remaining,
    exhausted: remaining === 0
  };
}

/**
 * @param {unknown} featureId
 * @param {PaidFeatureTrialOptions} [opts]
 * @returns {PaidFeatureTrialState}
 */
export function getPaidFeatureTrialState(featureId, opts = {}) {
  const limit = resolveLimit(opts);
  const id = normalizePaidFeatureId(featureId);
  if (!id) {
    // Invalid id: report as exhausted so a caller can never grant a trial by mistake.
    return buildState(null, limit, limit);
  }
  const map = readMap(resolveStorage(opts));
  return buildState(id, normalizeCount(map[id]), limit);
}

/**
 * @param {unknown} featureId
 * @param {PaidFeatureTrialOptions} [opts]
 * @returns {boolean}
 */
export function canUsePaidFeatureTrial(featureId, opts = {}) {
  if (!normalizePaidFeatureId(featureId)) return false;
  return getPaidFeatureTrialState(featureId, opts).remaining > 0;
}

/**
 * Consume one free trial for `featureId` if any remain. Clamps at the limit.
 * `consumed` is true only when the increment was persisted. Never throws.
 *
 * @param {unknown} featureId
 * @param {PaidFeatureTrialOptions} [opts]
 * @returns {PaidFeatureTrialState & { consumed: boolean }}
 */
export function consumePaidFeatureTrial(featureId, opts = {}) {
  const before = getPaidFeatureTrialState(featureId, opts);
  const id = normalizePaidFeatureId(featureId);
  if (!id || before.remaining <= 0) {
    return { consumed: false, ...before };
  }
  const storage = resolveStorage(opts);
  const map = readMap(storage);
  map[id] = before.used + 1;
  const ok = writeMap(storage, map);
  if (!ok) return { consumed: false, ...before };
  return { consumed: true, ...buildState(id, before.used + 1, before.limit) };
}

/**
 * Clear one feature's trial count. When `featureId` is omitted or `null`,
 * clear every feature and remove the storage key. Never throws.
 *
 * @param {unknown} [featureId]
 * @param {PaidFeatureTrialOptions} [opts]
 * @returns {boolean} whether the reset was persisted
 */
export function resetPaidFeatureTrial(featureId = null, opts = {}) {
  const storage = resolveStorage(opts);
  if (!storage) return false;
  if (featureId === undefined || featureId === null) {
    try {
      if (typeof storage.removeItem === 'function') {
        storage.removeItem(PAID_FEATURE_TRIAL_STORAGE_KEY);
        return true;
      }
    } catch {
      return false;
    }
    return writeMap(storage, Object.create(null));
  }
  const id = normalizePaidFeatureId(featureId);
  if (!id) return false;
  const read = readMapResult(storage);
  if (!read.ok) return false;
  const map = read.map;
  if (!(id in map)) return true;
  delete map[id];
  return writeMap(storage, map);
}
