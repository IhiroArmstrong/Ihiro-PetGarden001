/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle was-here-today — automatic mark on Rise; peek merged with presence.
 */

import { getCloudApiBaseUrl, postCloudJson } from './cloudApiClient.js';
import { toLocalDayKey, getViewerTimeZone } from './focusCircleDayKey.js';
import {
  FOCUS_CIRCLE_MUTATION_TIMEOUT_MS,
  FOCUS_CIRCLE_PATH,
  FOCUS_CIRCLE_SCHEMA_VERSION,
  isFocusCircleClientEnabled,
  readFocusCircleMembership,
  withFocusCircleRequestTimeout
} from './focusCircleMembership.js';
import { isFocusCirclePassiveShareEnabled } from './focusCirclePassiveShare.js';
import { FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS } from './focusCircleWitness.js';

export const FOCUS_CIRCLE_WAS_HERE_QUERY_PARAM = 'focusCircleWasHere';
export const FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY =
  'focus-tiger.focus-circle-was-here-mark.v1';

export {
  FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS as FOCUS_CIRCLE_WAS_HERE_MIN_SESSION_SECONDS
};

/**
 * @param {string} [search]
 * @returns {'0' | null}
 */
export function readFocusCircleWasHereQueryFlag(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    const value = new URLSearchParams(q).get(FOCUS_CIRCLE_WAS_HERE_QUERY_PARAM);
    if (value === '0' || value === 'false') return '0';
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {{ search?: string, storage?: Storage | null, cloudBaseUrl?: string }} [opts]
 */
export function isFocusCircleWasHereClientEnabled({
  search = '',
  storage = safeDefaultLocalStorage(),
  cloudBaseUrl = getCloudApiBaseUrl()
} = {}) {
  if (readFocusCircleWasHereQueryFlag(search) === '0') return false;
  if (!isFocusCircleClientEnabled({ search, cloudBaseUrl })) return false;
  return Boolean(readFocusCircleMembership(storage));
}

/**
 * @param {number} elapsedSeconds
 */
export function isWasHereEligibleSession(elapsedSeconds) {
  const n = Number(elapsedSeconds);
  return Number.isFinite(n) && n >= FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} dayKey
 */
let inFlightMarkDays = new WeakMap();
let unpersistedMarkedDays = new WeakMap();

function getStorageDaySet(map, storage) {
  if (!storage || typeof storage !== 'object') return null;
  let set = map.get(storage);
  if (!set) {
    set = new Set();
    map.set(storage, set);
  }
  return set;
}

function normalizeEpochMs(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : Date.now();
}

function readLocalMarkDayKey(storage, dayKey) {
  if (!storage) return null;
  if (unpersistedMarkedDays.get(storage)?.has(dayKey)) return dayKey;
  try {
    const raw = storage.getItem(FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed.dayKey === dayKey ? dayKey : null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} dayKey
 */
function rememberLocalMarkDayKey(storage, dayKey) {
  if (!storage) return;
  const serialized = JSON.stringify({ dayKey, markedAt: Date.now() });
  try {
    storage.setItem(FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY, serialized);
  } catch {
    // quota / private mode: keep in memory for the current session
    getStorageDaySet(unpersistedMarkedDays, storage)?.add(dayKey);
    return;
  }
  try {
    if (storage.getItem(FOCUS_CIRCLE_WAS_HERE_MARK_STORAGE_KEY) === serialized) {
      unpersistedMarkedDays.get(storage)?.delete(dayKey);
    }
  } catch {
    // ignore read-back failure
  }
}

/**
 * @param {object} [opts]
 */
export async function postFocusCircleWasHereMark({
  postJson = postCloudJson,
  getBaseUrl = getCloudApiBaseUrl,
  circleId = '',
  memberId = '',
  storage = safeDefaultLocalStorage(),
  markerDayKey = toLocalDayKey(),
  markedAtMs = Date.now()
} = {}) {
  if (!getBaseUrl()) {
    return { ok: false, reason: 'cloud_api_unconfigured', skipped: true };
  }
  const membership = readFocusCircleMembership(storage);
  if (!membership) {
    return { ok: false, reason: 'no_membership', skipped: true };
  }
  const safeMarkedAtMs = normalizeEpochMs(markedAtMs);
  const payload = {
    schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
    action: 'was_here_mark',
    circleId: circleId || membership.circleId,
    memberId: memberId || membership.memberId,
    markerDayKey,
    markedAtMs: safeMarkedAtMs
  };
  try {
    const body = await withFocusCircleRequestTimeout(
      postJson(
        FOCUS_CIRCLE_PATH,
        {
          body: JSON.stringify(payload)
        },
        { timeoutMs: FOCUS_CIRCLE_MUTATION_TIMEOUT_MS }
      ),
      FOCUS_CIRCLE_MUTATION_TIMEOUT_MS
    );
    if (!body || body.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) {
      return { ok: false, reason: 'bad_payload', skipped: true };
    }
    if (body.ok !== true) {
      return { ok: false, reason: 'server_rejected', skipped: true };
    }
    return { ok: true, skipped: false };
  } catch (err) {
    const status = err && typeof err === 'object' ? Number(err.status) : 0;
    if (status === 408) return { ok: false, reason: 'timeout', skipped: true };
    return { ok: false, reason: 'network', skipped: true };
  }
}

/**
 * Fire-and-forget was-here mark after eligible Rise.
 * @param {object} [opts]
 * @param {number} [opts.elapsedSeconds]
 */
export function maybeWasHereMark(opts = {}) {
  const elapsedSeconds = opts.elapsedSeconds ?? 0;
  if (!isWasHereEligibleSession(elapsedSeconds)) return { skipped: true };
  const storage = opts.storage ?? safeDefaultLocalStorage();
  const search = opts.search ?? globalThis.location?.search ?? '';
  if (
    !isFocusCircleWasHereClientEnabled({
      search,
      storage,
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    return { skipped: true, reason: 'disabled' };
  }
  if (!isFocusCirclePassiveShareEnabled(storage)) {
    return { skipped: true, reason: 'passive_share_off' };
  }
  const safeNowMs = normalizeEpochMs(opts.nowMs);
  const dayKey = toLocalDayKey(safeNowMs, opts.timeZone);
  if (readLocalMarkDayKey(storage, dayKey)) {
    return { skipped: true, reason: 'already_marked_today' };
  }
  const inFlightSet = getStorageDaySet(inFlightMarkDays, storage);
  if (inFlightSet?.has(dayKey)) {
    return { skipped: true, reason: 'in_flight' };
  }
  inFlightSet?.add(dayKey);
  void postFocusCircleWasHereMark({
    ...opts,
    storage,
    markerDayKey: dayKey,
    markedAtMs: normalizeEpochMs(opts.markedAtMs ?? safeNowMs)
  })
    .then((result) => {
      if (result.ok) rememberLocalMarkDayKey(storage, dayKey);
    })
    .finally(() => {
      inFlightSet?.delete(dayKey);
    });
  return { skipped: false, scheduled: true };
}

export function resetFocusCircleWasHereForTests() {
  inFlightMarkDays = new WeakMap();
  unpersistedMarkedDays = new WeakMap();
}

export { getViewerTimeZone, toLocalDayKey };

/**
 * Default localStorage, or null when access is blocked (SecurityError) — never throws.
 * @returns {Storage | null}
 */
function safeDefaultLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
