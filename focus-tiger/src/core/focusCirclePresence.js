/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle sitting presence — heartbeat while sitting; peek on Idle/Arrive.
 * Persists last known snapshot locally and backs off exponentially on network errors.
 * Requires local circle membership. Never gates Sit.
 */

import { getCloudApiBaseUrl, postCloudJson } from './cloudApiClient.js';
import {
  noteCloudPresenceNetworkFailure,
  noteCloudPresenceNetworkSuccess
} from './cloudPresenceDegradedHint.js';
import {
  FOCUS_CIRCLE_PATH,
  FOCUS_CIRCLE_SCHEMA_VERSION,
  isFocusCircleClientEnabled,
  readFocusCircleMembership
} from './focusCircleMembership.js';
import {
  normalizeFocusCircleBadgeKey,
  normalizeFocusCircleNickname
} from './focusCircleIdentity.js';
import { getViewerTimeZone, toLocalDayKey } from './focusCircleDayKey.js';
import {
  isFocusCircleWasHereClientEnabled,
  readFocusCircleWasHereQueryFlag
} from './focusCircleWasHere.js';
import {
  LANTERN_BUSY_RETRY_MS,
  LANTERN_HEARTBEAT_MS,
  LANTERN_IDLE_OBSERVER_PEEK_MS,
  LANTERN_JOIN_DELAY_MS,
  LANTERN_PEEK_IDLE_MS
} from './quietTogetherPresence.js';

export const FOCUS_CIRCLE_SITTING_EVENT = 'focus-tiger:focus-circle-sitting';
export const FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY =
  'focus-tiger.focus-circle-presence-snapshot.v1';
export const FOCUS_CIRCLE_IDLE_BACKOFF_MAX_MS = 60_000;
export const FOCUS_CIRCLE_SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_SITTING_PEERS = 7;

export {
  LANTERN_BUSY_RETRY_MS as FOCUS_CIRCLE_BUSY_RETRY_MS,
  LANTERN_HEARTBEAT_MS as FOCUS_CIRCLE_HEARTBEAT_MS,
  LANTERN_IDLE_OBSERVER_PEEK_MS as FOCUS_CIRCLE_IDLE_OBSERVER_PEEK_MS,
  LANTERN_JOIN_DELAY_MS as FOCUS_CIRCLE_JOIN_DELAY_MS,
  LANTERN_PEEK_IDLE_MS as FOCUS_CIRCLE_PEEK_IDLE_MS
};

/** @type {ReturnType<typeof setInterval> | null} */
let heartbeatTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let joinTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let peekTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let idleObserverTimer = null;
let idleObserverActive = false;
let idleObserverEpoch = 0;
/** @type {object | null} */
let idleObserverOpts = null;
let sittingOthersSnapshot = null;
let hereTodayOthersSnapshot = null;
/** @type {Array<{ memberId?: string, nickname?: string, badgeKey?: 'tiger' | 'yin' }>} */
let sittingPeersSnapshot = [];
/** @type {'idle' | 'live' | 'reconnecting'} */
let connectionState = 'idle';
let idleConsecutiveFailures = 0;
let peekInFlight = false;
let heartbeatInFlight = false;
let heartbeatEpoch = 0;
let contributing = false;

let busyProbe = () => false;

function normalizeDelayMs(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

function normalizeIntervalMs(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

/**
 * Exponential backoff for idle observer peeks: base → 2x → 4x → 8x, capped at 60s.
 * @param {number} consecutiveFailures
 * @param {number} [baseMs]
 * @returns {number}
 */
export function getFocusCircleIdleBackoffMs(
  consecutiveFailures,
  baseMs = LANTERN_IDLE_OBSERVER_PEEK_MS
) {
  const base = normalizeIntervalMs(baseMs, LANTERN_IDLE_OBSERVER_PEEK_MS);
  const failures =
    typeof consecutiveFailures === 'number' && Number.isFinite(consecutiveFailures)
      ? Math.max(0, Math.floor(consecutiveFailures))
      : 0;
  if (failures === 0) return base;
  const factor = 2 ** Math.min(failures, 10);
  return Math.min(FOCUS_CIRCLE_IDLE_BACKOFF_MAX_MS, base * factor);
}

function readBusyProbe() {
  let v;
  try {
    v = busyProbe();
  } catch {
    return { busy: false, retry: false };
  }
  if (v && typeof v === 'object') {
    return { busy: Boolean(v.busy), retry: Boolean(v.retry) };
  }
  return { busy: Boolean(v), retry: false };
}

/**
 * @param {() => boolean | { busy?: boolean, retry?: boolean }} fn
 */
export function setFocusCirclePresenceBusyProbe(fn) {
  busyProbe = typeof fn === 'function' ? fn : () => false;
}

/**
 * @param {{ search?: string, storage?: Storage | null, cloudBaseUrl?: string }} [opts]
 */
export function isFocusCirclePresenceClientEnabled({
  search = '',
  storage = safeDefaultLocalStorage(),
  cloudBaseUrl = getCloudApiBaseUrl()
} = {}) {
  if (!isFocusCircleClientEnabled({ search, cloudBaseUrl })) return false;
  return Boolean(readFocusCircleMembership(storage));
}

function parseNonNegativeCount(raw) {
  if (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) {
    return null;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function parseSittingOthers(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) return null;
  const n = parseNonNegativeCount(body.sittingOthers);
  if (n == null) return null;
  return Math.min(Math.floor(n), MAX_SITTING_PEERS);
}

function parseHereTodayOthers(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) return null;
  if (!('hereTodayOthers' in body)) return null;
  const n = parseNonNegativeCount(body.hereTodayOthers);
  if (n == null) return null;
  return n >= 1 ? 1 : 0;
}

/**
 * Parse optional backward-compatible sittingPeers array from cloud response or storage.
 * @param {unknown} rawPeers
 * @returns {Array<{ memberId?: string, nickname?: string, badgeKey?: 'tiger' | 'yin' }>}
 */
function sanitizeSittingPeers(rawPeers) {
  if (!Array.isArray(rawPeers)) return [];
  /** @type {Array<{ memberId?: string, nickname?: string, badgeKey?: 'tiger' | 'yin' }>} */
  const out = [];
  for (const item of rawPeers) {
    if (!item || typeof item !== 'object') continue;
    /** @type {{ memberId?: string, nickname?: string, badgeKey?: 'tiger' | 'yin' }} */
    const clean = {};
    if (typeof item.memberId === 'string' && item.memberId.trim()) {
      clean.memberId = item.memberId.trim();
    }
    const nickname = normalizeFocusCircleNickname(item.nickname);
    if (nickname) clean.nickname = nickname;
    const badgeKey = normalizeFocusCircleBadgeKey(item.badgeKey);
    if (badgeKey) clean.badgeKey = badgeKey;
    out.push(clean);
    if (out.length >= MAX_SITTING_PEERS) break;
  }
  return out;
}

function parseSittingPeers(body) {
  if (!body || typeof body !== 'object') return null;
  if (!('sittingPeers' in body)) return null;
  return sanitizeSittingPeers(body.sittingPeers);
}

function peersEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].memberId !== b[i].memberId ||
      a[i].nickname !== b[i].nickname ||
      a[i].badgeKey !== b[i].badgeKey
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Read persisted presence snapshot for the active circle, if fresh and valid.
 * @param {Storage | null} [storage]
 * @param {{ nowMs?: number, maxAgeMs?: number }} [opts]
 */
export function readPersistedFocusCirclePresenceSnapshot(
  storage = safeDefaultLocalStorage(),
  { nowMs = Date.now(), maxAgeMs = FOCUS_CIRCLE_SNAPSHOT_MAX_AGE_MS } = {}
) {
  if (!storage) return null;
  const membership = readFocusCircleMembership(storage);
  if (!membership) return null;
  let raw = null;
  try {
    raw = storage.getItem(FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) return null;
    if (parsed.circleId !== membership.circleId) return null;
    const savedAtMs = Number(parsed.savedAtMs);
    if (!Number.isFinite(savedAtMs)) return null;
    if (nowMs - savedAtMs > maxAgeMs || savedAtMs - nowMs > 60_000) return null;
    const sittingOthers = parseSittingOthers(parsed);
    if (sittingOthers == null) return null;
    const hereTodayOthers =
      parsed.hereTodayOthers == null ? null : parseHereTodayOthers(parsed);
    const sittingPeers = sanitizeSittingPeers(parsed.sittingPeers);
    return {
      circleId: membership.circleId,
      sittingOthers,
      hereTodayOthers,
      sittingPeers,
      savedAtMs
    };
  } catch {
    return null;
  }
}

/**
 * Persist latest successful presence snapshot locally for offline/weak-network resilience.
 * @param {Storage | null} storage
 * @param {{ sittingOthers: number, hereTodayOthers: number | null, sittingPeers?: Array<{ memberId?: string, nickname?: string, badgeKey?: 'tiger' | 'yin' }>, nowMs?: number }} data
 */
export function writePersistedFocusCirclePresenceSnapshot(storage, data) {
  if (!storage) return;
  const membership = readFocusCircleMembership(storage);
  if (!membership) return;
  const payload = {
    schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
    circleId: membership.circleId,
    sittingOthers: Math.min(Math.max(0, Math.floor(data.sittingOthers)), MAX_SITTING_PEERS),
    hereTodayOthers:
      data.hereTodayOthers == null ? null : data.hereTodayOthers >= 1 ? 1 : 0,
    sittingPeers: sanitizeSittingPeers(data.sittingPeers ?? []),
    savedAtMs:
      typeof data.nowMs === 'number' && Number.isFinite(data.nowMs)
        ? data.nowMs
        : Date.now()
  };
  try {
    storage.setItem(
      FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // storage full / blocked — non-fatal
  }
}

/**
 * @returns {number | null}
 */
export function getFocusCircleSittingOthersSnapshot() {
  return sittingOthersSnapshot;
}

/**
 * @returns {number | null}
 */
export function getFocusCircleHereTodayOthersSnapshot() {
  return hereTodayOthersSnapshot;
}

/**
 * @returns {Array<{ memberId?: string, nickname?: string, badgeKey?: 'tiger' | 'yin' }>}
 */
export function getFocusCircleSittingPeersSnapshot() {
  return sittingPeersSnapshot.map((p) => ({ ...p }));
}

/**
 * @returns {'idle' | 'live' | 'reconnecting'}
 */
export function getFocusCirclePresenceConnectionState() {
  return connectionState;
}

/**
 * @returns {number}
 */
export function getFocusCircleIdleConsecutiveFailures() {
  return idleConsecutiveFailures;
}

export function setFocusCirclePresenceContributing(value) {
  contributing = Boolean(value);
}

export function isFocusCirclePresenceContributing() {
  return contributing;
}

export function resetFocusCirclePresenceForTests() {
  if (joinTimer) clearTimeout(joinTimer);
  if (peekTimer) clearTimeout(peekTimer);
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  stopFocusCircleIdleObserverPeek();
  joinTimer = null;
  peekTimer = null;
  heartbeatTimer = null;
  heartbeatInFlight = false;
  heartbeatEpoch += 1;
  sittingOthersSnapshot = null;
  hereTodayOthersSnapshot = null;
  sittingPeersSnapshot = [];
  connectionState = 'idle';
  idleConsecutiveFailures = 0;
  peekInFlight = false;
  contributing = false;
  busyProbe = () => false;
}

/**
 * @param {object} [opts]
 * @param {typeof postCloudJson} [opts.postJson]
 * @param {() => string} [opts.getBaseUrl]
 * @param {'presence_peek' | 'presence_heartbeat' | 'presence_leave'} [opts.action]
 * @param {string} [opts.circleId]
 * @param {string} [opts.memberId]
 * @param {Storage | null} [opts.storage]
 */
export async function postFocusCirclePresence({
  postJson = postCloudJson,
  getBaseUrl = getCloudApiBaseUrl,
  action = 'presence_peek',
  circleId = '',
  memberId = '',
  storage = safeDefaultLocalStorage()
} = {}) {
  if (!getBaseUrl()) {
    return { ok: false, reason: 'cloud_api_unconfigured', skipped: true };
  }
  const membership = readFocusCircleMembership(storage);
  if (!membership) {
    return { ok: false, reason: 'no_membership', skipped: true };
  }
  const payload = {
    schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
    action,
    circleId: circleId || membership.circleId,
    memberId: memberId || membership.memberId
  };
  if (
    action === 'presence_peek' &&
    isFocusCircleWasHereClientEnabled({
      storage,
      cloudBaseUrl: getBaseUrl()
    })
  ) {
    payload.viewerDayKey = toLocalDayKey();
    payload.viewerTimeZone = getViewerTimeZone();
  }
  try {
    const body = await postJson(FOCUS_CIRCLE_PATH, {
      body: JSON.stringify(payload)
    });
    const sittingOthers = parseSittingOthers(body);
    if (sittingOthers == null) {
      return { ok: false, reason: 'bad_payload', skipped: true };
    }
    const hereTodayOthers = parseHereTodayOthers(body);
    const sittingPeers = parseSittingPeers(body);
    noteCloudPresenceNetworkSuccess();
    return {
      ok: true,
      sittingOthers,
      hereTodayOthers,
      sittingPeers,
      skipped: false
    };
  } catch {
    if (action !== 'presence_leave') {
      noteCloudPresenceNetworkFailure({ storage, source: 'focus-circle' });
    }
    return { ok: false, reason: 'network', skipped: true };
  }
}

function dispatchSittingEvent() {
  try {
    globalThis.dispatchEvent?.(
      new CustomEvent(FOCUS_CIRCLE_SITTING_EVENT, {
        detail: {
          sittingOthers: sittingOthersSnapshot,
          hereTodayOthers: hereTodayOthersSnapshot,
          sittingPeers: getFocusCircleSittingPeersSnapshot(),
          connectionState
        }
      })
    );
  } catch {
    // non-DOM tests
  }
}

function rememberPresencePeek(
  sittingOthers,
  hereTodayOthers,
  sittingPeers = null,
  storage = safeDefaultLocalStorage()
) {
  const sittingChanged = sittingOthersSnapshot !== sittingOthers;
  const hereChanged =
    hereTodayOthers != null && hereTodayOthersSnapshot !== hereTodayOthers;
  const nextPeers =
    sittingPeers != null
      ? sittingPeers
      : sittingOthers === 0
        ? []
        : sittingPeersSnapshot;
  const peersChanged = !peersEqual(sittingPeersSnapshot, nextPeers);
  const stateChanged = connectionState !== 'live';

  sittingOthersSnapshot = sittingOthers;
  if (hereTodayOthers != null) {
    hereTodayOthersSnapshot = hereTodayOthers;
  }
  sittingPeersSnapshot = nextPeers;
  connectionState = 'live';
  idleConsecutiveFailures = 0;

  writePersistedFocusCirclePresenceSnapshot(storage, {
    sittingOthers: sittingOthersSnapshot,
    hereTodayOthers: hereTodayOthersSnapshot,
    sittingPeers: sittingPeersSnapshot
  });

  if (!sittingChanged && !hereChanged && !peersChanged && !stateChanged) {
    return { changed: false, sittingOthers, hereTodayOthers };
  }
  dispatchSittingEvent();
  return {
    changed: sittingChanged || hereChanged || peersChanged || stateChanged,
    sittingOthers,
    hereTodayOthers: hereTodayOthersSnapshot
  };
}

function notePresencePeekFailure(storage = safeDefaultLocalStorage()) {
  if (sittingOthersSnapshot == null) {
    const cached = readPersistedFocusCirclePresenceSnapshot(storage);
    if (cached) {
      sittingOthersSnapshot = cached.sittingOthers;
      hereTodayOthersSnapshot = cached.hereTodayOthers;
      sittingPeersSnapshot = cached.sittingPeers;
    }
  }
  idleConsecutiveFailures += 1;
  const prev = connectionState;
  connectionState = 'reconnecting';
  if (prev !== 'reconnecting') {
    dispatchSittingEvent();
  }
}

/**
 * @param {object} [opts]
 */
export async function peekFocusCirclePresence(opts = {}) {
  if (peekInFlight) return { ok: false, reason: 'in_flight', skipped: true };
  const storage = opts.storage ?? safeDefaultLocalStorage();
  if (
    !isFocusCirclePresenceClientEnabled({
      search: opts.search ?? globalThis.location?.search ?? '',
      storage,
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    sittingOthersSnapshot = null;
    hereTodayOthersSnapshot = null;
    sittingPeersSnapshot = [];
    connectionState = 'idle';
    idleConsecutiveFailures = 0;
    return { ok: false, reason: 'disabled', skipped: true };
  }
  const { busy, retry } = readBusyProbe();
  if (busy) {
    if (retry) {
      scheduleFocusCirclePeek({
        ...opts,
        delayMs: LANTERN_BUSY_RETRY_MS
      });
    }
    return { ok: false, reason: 'busy', skipped: true };
  }
  peekInFlight = true;
  try {
    const result = await postFocusCirclePresence({
      ...opts,
      storage,
      action: 'presence_peek'
    });
    if (!result.ok) {
      if (result.reason === 'network' || result.reason === 'bad_payload') {
        notePresencePeekFailure(storage);
      }
      return result;
    }
    const remembered = rememberPresencePeek(
      result.sittingOthers,
      result.hereTodayOthers,
      result.sittingPeers,
      storage
    );
    return { ...result, changed: remembered.changed };
  } finally {
    peekInFlight = false;
  }
}

/**
 * @param {object} [opts]
 * @param {number} [opts.delayMs]
 */
export function scheduleFocusCirclePeek(opts = {}) {
  if (peekTimer) clearTimeout(peekTimer);
  const delayMs = normalizeDelayMs(opts?.delayMs, LANTERN_PEEK_IDLE_MS);
  peekTimer = setTimeout(() => {
    peekTimer = null;
    void peekFocusCirclePresence(opts);
  }, delayMs);
}

function clearIdleObserverTimer() {
  if (idleObserverTimer) clearTimeout(idleObserverTimer);
  idleObserverTimer = null;
}

export function stopFocusCircleIdleObserverPeek() {
  idleObserverActive = false;
  idleObserverEpoch += 1;
  idleObserverOpts = null;
  clearIdleObserverTimer();
}

async function runIdleObserverPeekTick(epoch) {
  if (!idleObserverActive || epoch !== idleObserverEpoch) return;
  await peekFocusCirclePresence(idleObserverOpts ?? {});
  if (!idleObserverActive || epoch !== idleObserverEpoch) return;
  clearIdleObserverTimer();
  const baseIntervalMs = normalizeIntervalMs(
    idleObserverOpts?.intervalMs,
    LANTERN_IDLE_OBSERVER_PEEK_MS
  );
  const intervalMs = getFocusCircleIdleBackoffMs(
    idleConsecutiveFailures,
    baseIntervalMs
  );
  idleObserverTimer = setTimeout(() => {
    idleObserverTimer = null;
    void runIdleObserverPeekTick(epoch);
  }, intervalMs);
}

/**
 * @param {object} [opts]
 */
export function startFocusCircleIdleObserverPeek(opts = {}) {
  stopFocusCircleIdleObserverPeek();
  if (
    !isFocusCirclePresenceClientEnabled({
      search: opts.search ?? globalThis.location?.search ?? '',
      storage: opts.storage ?? safeDefaultLocalStorage(),
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    return;
  }
  idleObserverActive = true;
  idleObserverOpts = opts;
  const epoch = idleObserverEpoch;
  clearIdleObserverTimer();
  const delayMs = normalizeDelayMs(opts.delayMs, LANTERN_PEEK_IDLE_MS);
  idleObserverTimer = setTimeout(() => {
    idleObserverTimer = null;
    void runIdleObserverPeekTick(epoch);
  }, delayMs);
}

async function sendHeartbeat(opts = {}, epoch = heartbeatEpoch) {
  if (heartbeatInFlight || epoch !== heartbeatEpoch) return;
  const storage = opts.storage ?? safeDefaultLocalStorage();
  if (
    !isFocusCirclePresenceClientEnabled({
      search: opts.search ?? globalThis.location?.search ?? '',
      storage,
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    return;
  }
  heartbeatInFlight = true;
  try {
    const result = await postFocusCirclePresence({
      ...opts,
      storage,
      action: 'presence_heartbeat'
    });
    if (result.ok && epoch === heartbeatEpoch) {
      rememberPresencePeek(
        result.sittingOthers,
        result.hereTodayOthers,
        result.sittingPeers,
        storage
      );
    } else if (
      !result.ok &&
      epoch === heartbeatEpoch &&
      (result.reason === 'network' || result.reason === 'bad_payload')
    ) {
      notePresencePeekFailure(storage);
    }
  } finally {
    heartbeatInFlight = false;
  }
}

/**
 * Heartbeat while sitting (Sit / breath / ritual).
 * @param {object} [opts]
 */
export function startFocusCircleHeartbeat(opts = {}) {
  stopFocusCircleHeartbeatTimers();
  if (
    !isFocusCirclePresenceClientEnabled({
      search: opts.search ?? globalThis.location?.search ?? '',
      storage: opts.storage ?? safeDefaultLocalStorage(),
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    return;
  }
  const epoch = heartbeatEpoch;
  const delayMs = normalizeDelayMs(opts.joinDelayMs, LANTERN_JOIN_DELAY_MS);
  const heartbeatMs = normalizeIntervalMs(
    opts.heartbeatMs,
    LANTERN_HEARTBEAT_MS
  );
  joinTimer = setTimeout(() => {
    joinTimer = null;
    if (epoch !== heartbeatEpoch) return;
    void sendHeartbeat(opts, epoch);
    heartbeatTimer = setInterval(() => {
      void sendHeartbeat(opts, epoch);
    }, heartbeatMs);
  }, delayMs);
}

function stopFocusCircleHeartbeatTimers() {
  if (joinTimer) clearTimeout(joinTimer);
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  joinTimer = null;
  heartbeatTimer = null;
  heartbeatEpoch += 1;
}

/**
 * @param {object} [opts]
 */
export async function stopFocusCircleHeartbeat(opts = {}) {
  stopFocusCircleHeartbeatTimers();
  const storage = opts.storage ?? safeDefaultLocalStorage();
  if (
    !isFocusCirclePresenceClientEnabled({
      search: opts.search ?? globalThis.location?.search ?? '',
      storage,
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    return { ok: true, skipped: true, reason: 'disabled' };
  }
  const result = await postFocusCirclePresence({
    ...opts,
    storage,
    action: 'presence_leave'
  });
  if (result.ok) {
    rememberPresencePeek(
      result.sittingOthers,
      result.hereTodayOthers,
      result.sittingPeers,
      storage
    );
  }
  return result;
}

export function bindFocusCirclePresencePageHide() {
  const onHide = () => {
    void stopFocusCircleHeartbeat();
  };
  globalThis.addEventListener?.('pagehide', onHide);
  return () => globalThis.removeEventListener?.('pagehide', onHide);
}

/**
 * @param {() => boolean} [isIdle]
 */
export function bindFocusCirclePresenceVisibilityPeek(isIdle = () => true) {
  const onVisible = () => {
    if (globalThis.document?.visibilityState !== 'visible') return;
    if (!isIdle()) return;
    scheduleFocusCirclePeek();
  };
  globalThis.document?.addEventListener?.('visibilitychange', onVisible);
  return () =>
    globalThis.document?.removeEventListener?.('visibilitychange', onVisible);
}

/**
 * Clear local snapshot when membership is removed.
 * @param {Storage | null} [storage]
 */
export function clearFocusCirclePresenceSnapshot(
  storage = safeDefaultLocalStorage()
) {
  sittingOthersSnapshot = null;
  hereTodayOthersSnapshot = null;
  sittingPeersSnapshot = [];
  connectionState = 'idle';
  idleConsecutiveFailures = 0;
  try {
    storage?.removeItem(FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY);
  } catch {
    // storage blocked
  }
  dispatchSittingEvent();
}

export { readFocusCircleWasHereQueryFlag };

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
