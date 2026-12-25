/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Free-user local AI trial counter (first 3 real on-device AI replies / reflections).
 *
 * Standalone and dependency-free so both the renderer (`companionEntitlement.js`)
 * and the Electron main process (`companionMainEntitlementGate.js`) can read it.
 *
 * Storage shape (one key): `{ "used": 0..3, "optedIn": boolean }`
 * - `used`: trials consumed by successful real local AI generations.
 * - `optedIn`: set only by an explicit user action ("try local AI once").
 *   Without it a free user never gets trial access, so nothing can start the
 *   4.22 GB model download silently.
 *
 * The key deliberately does not use the `focus-tiger.*.v1` reset-whitelist
 * pattern; it stays self-contained here.
 *
 * Missing / corrupt storage reads as "0 used, not opted in" and never throws.
 */

export const FREE_LOCAL_AI_TRIAL_LIMIT = 3;

export const FREE_LOCAL_AI_TRIAL_STORAGE_KEY = 'samatia.free-local-ai-trials.v1';

/**
 * @typedef {{ used: number, optedIn: boolean }} FreeLocalAiTrialState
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
 * @param {unknown} raw parsed JSON or raw string
 * @returns {FreeLocalAiTrialState}
 */
export function normalizeFreeLocalAiTrialState(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { used: 0, optedIn: false };
  }
  const o = /** @type {Record<string, unknown>} */ (value);
  const n = typeof o.used === 'number' ? o.used : Number.NaN;
  const used = Number.isFinite(n)
    ? Math.min(FREE_LOCAL_AI_TRIAL_LIMIT, Math.max(0, Math.floor(n)))
    : 0;
  return { used, optedIn: o.optedIn === true };
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {FreeLocalAiTrialState}
 */
export function readFreeLocalAiTrialState(storage = getSafeLocalStorage()) {
  if (!storage || typeof storage.getItem !== 'function') {
    return normalizeFreeLocalAiTrialState(null);
  }
  try {
    return normalizeFreeLocalAiTrialState(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY));
  } catch {
    return normalizeFreeLocalAiTrialState(null);
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {FreeLocalAiTrialState} state
 * @returns {boolean} whether the write succeeded
 */
function writeFreeLocalAiTrialState(storage, state) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {number} trials already consumed (0..3)
 */
export function readFreeLocalAiTrialsUsed(storage = getSafeLocalStorage()) {
  return readFreeLocalAiTrialState(storage).used;
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {number} trials left (0..3)
 */
export function remainingFreeLocalAiTrials(storage = getSafeLocalStorage()) {
  return FREE_LOCAL_AI_TRIAL_LIMIT - readFreeLocalAiTrialState(storage).used;
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function hasRemainingFreeLocalAiTrial(storage = getSafeLocalStorage()) {
  return remainingFreeLocalAiTrials(storage) > 0;
}

/**
 * Consume one trial. Call only after a real local AI generation succeeded.
 * Clamps at the limit. Never throws.
 *
 * @param {Storage | null | undefined} [storage]
 * @returns {{ consumed: boolean, used: number, remaining: number }}
 */
export function consumeFreeLocalAiTrial(storage = getSafeLocalStorage()) {
  const prev = readFreeLocalAiTrialState(storage);
  if (prev.used >= FREE_LOCAL_AI_TRIAL_LIMIT) {
    return { consumed: false, used: prev.used, remaining: 0 };
  }
  const next = { used: prev.used + 1, optedIn: prev.optedIn };
  const ok = writeFreeLocalAiTrialState(storage, next);
  const used = ok ? next.used : prev.used;
  return {
    consumed: ok,
    used,
    remaining: FREE_LOCAL_AI_TRIAL_LIMIT - used
  };
}

/**
 * Record the user's explicit "try local AI once" choice. Only this opt-in
 * lets a free user with trials left reach real local AI (and its download).
 *
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function recordFreeLocalAiTrialOptIn(storage = getSafeLocalStorage()) {
  const prev = readFreeLocalAiTrialState(storage);
  if (prev.optedIn) return true;
  return writeFreeLocalAiTrialState(storage, { used: prev.used, optedIn: true });
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function hasFreeLocalAiTrialOptIn(storage = getSafeLocalStorage()) {
  return readFreeLocalAiTrialState(storage).optedIn === true;
}

/**
 * Clear the counter and opt-in (tests / DEV reset helpers).
 *
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function resetFreeLocalAiTrials(storage = getSafeLocalStorage()) {
  if (!storage) return false;
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY);
      return true;
    }
  } catch {
    return false;
  }
  return writeFreeLocalAiTrialState(storage, { used: 0, optedIn: false });
}
