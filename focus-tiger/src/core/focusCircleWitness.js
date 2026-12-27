/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle Gentle Witness — peek on Idle/Arrive; leave/respond on user confirm.
 */

import { getCloudApiBaseUrl, postCloudJson } from './cloudApiClient.js';
import {
  rememberFocusCircleIdentityPeekMap,
  resetFocusCircleIdentityForTests
} from './focusCircleIdentity.js';
import {
  FOCUS_CIRCLE_MUTATION_TIMEOUT_MS,
  FOCUS_CIRCLE_PATH,
  FOCUS_CIRCLE_RATE_LIMIT_BACKOFF_MS,
  FOCUS_CIRCLE_SCHEMA_VERSION,
  isFocusCircleClientEnabled,
  readFocusCircleMembership,
  withFocusCircleRequestTimeout
} from './focusCircleMembership.js';
import {
  LANTERN_BUSY_RETRY_MS,
  LANTERN_IDLE_OBSERVER_PEEK_MS,
  LANTERN_PEEK_IDLE_MS
} from './quietTogetherPresence.js';

export const FOCUS_CIRCLE_WITNESS_QUERY_PARAM = 'focusCircleWitness';
export const FOCUS_CIRCLE_WITNESS_CHANGE_EVENT =
  'focus-tiger:focus-circle-witness-change';
export const FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY =
  'focus-tiger.focus-circle-witness-responded.v1';
export const FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS = 60;
export const FOCUS_CIRCLE_WITNESS_LEAVE_DELAY_MS = 3000;
export const FOCUS_CIRCLE_WITNESS_LEAVE_RETRY_MS = 1500;

export {
  LANTERN_BUSY_RETRY_MS as FOCUS_CIRCLE_WITNESS_BUSY_RETRY_MS,
  LANTERN_IDLE_OBSERVER_PEEK_MS as FOCUS_CIRCLE_WITNESS_IDLE_OBSERVER_PEEK_MS,
  LANTERN_PEEK_IDLE_MS as FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS
};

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

/** @type {ReturnType<typeof setTimeout> | null} */
let peekTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let idleObserverTimer = null;
let idleObserverActive = false;
let idleObserverEpoch = 0;
/** @type {object | null} */
let idleObserverOpts = null;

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
let peekInFlight = false;
let witnessPeekBackoffUntil = 0;
/** @type {{ traceId: string, phraseKey: string, authorMemberId?: string, hasResponded: boolean, respondPhraseKey?: string } | null} */
let witnessPeekSnapshot = null;
let witnessPromptedThisSession = false;
/**
 * T126-K2 silent bow: a bow sent while sitting / idle reuses witness_leave.
 * Once it landed this session, the Rise leave offer is skipped so the bow is
 * never mistaken for a Rise trace and asked again. In-memory only (no storage key).
 */
let silentBowSentThisSession = false;
let silentBowInFlight = false;

let busyProbe = () => false;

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
export function setFocusCircleWitnessBusyProbe(fn) {
  busyProbe = typeof fn === 'function' ? fn : () => false;
}

/**
 * @param {string} [search]
 * @returns {'0' | null}
 */
export function readFocusCircleWitnessQueryFlag(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    const value = new URLSearchParams(q).get(FOCUS_CIRCLE_WITNESS_QUERY_PARAM);
    if (value === '0' || value === 'false') return '0';
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {{ search?: string, storage?: Storage | null, cloudBaseUrl?: string }} [opts]
 */
export function isFocusCircleWitnessClientEnabled({
  search = '',
  storage = safeDefaultLocalStorage(),
  cloudBaseUrl = getCloudApiBaseUrl()
} = {}) {
  if (readFocusCircleWitnessQueryFlag(search) === '0') return false;
  if (!isFocusCircleClientEnabled({ search, cloudBaseUrl })) return false;
  return Boolean(readFocusCircleMembership(storage));
}

/**
 * @returns {typeof witnessPeekSnapshot}
 */
export function getFocusCircleWitnessPeekSnapshot() {
  return witnessPeekSnapshot;
}

export function resetFocusCircleWitnessSessionPrompt() {
  witnessPromptedThisSession = false;
  silentBowSentThisSession = false;
}

export function hasWitnessPromptedThisSession() {
  return witnessPromptedThisSession;
}

export function markWitnessPromptedThisSession() {
  witnessPromptedThisSession = true;
}

export function resetFocusCircleWitnessForTests() {
  if (peekTimer) clearTimeout(peekTimer);
  stopFocusCircleWitnessIdleObserverPeek();
  peekTimer = null;
  peekInFlight = false;
  witnessPeekSnapshot = null;
  witnessPromptedThisSession = false;
  silentBowSentThisSession = false;
  silentBowInFlight = false;
  witnessPeekBackoffUntil = 0;
  busyProbe = () => false;
  resetFocusCircleIdentityForTests();
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {Set<string>}
 */
/**
 * Responded ids whose write failed (quota / blocked storage), kept per storage
 * object so the next peek does not re-offer a trace the user already responded to.
 * @type {WeakMap<object, Set<string>>}
 */
const unpersistedRespondedIds = new WeakMap();

function withUnpersistedRespondedIds(store, ids) {
  const pending = unpersistedRespondedIds.get(store);
  if (pending) for (const id of pending) ids.add(id);
  return ids;
}

export function readRespondedTraceIds(storage) {
  const store = storage ?? safeDefaultLocalStorage() ?? null;
  if (!store) return new Set();
  try {
    const raw = store.getItem(FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY);
    if (!raw) return withUnpersistedRespondedIds(store, new Set());
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return withUnpersistedRespondedIds(store, new Set());
    }
    return withUnpersistedRespondedIds(
      store,
      new Set(parsed.filter((id) => typeof id === 'string' && id))
    );
  } catch {
    return withUnpersistedRespondedIds(store, new Set());
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} traceId
 */
export function rememberRespondedTraceId(storage, traceId) {
  const store = storage ?? safeDefaultLocalStorage() ?? null;
  if (!store || typeof traceId !== 'string' || !traceId) return;
  const ids = readRespondedTraceIds(store);
  if (ids.has(traceId)) return;
  ids.add(traceId);
  const kept = [...ids].slice(-64);
  try {
    store.setItem(
      FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY,
      JSON.stringify(kept)
    );
  } catch {
    // quota / private mode: remember in memory until a later write succeeds.
    const pending = unpersistedRespondedIds.get(store) ?? new Set();
    pending.add(traceId);
    unpersistedRespondedIds.set(store, pending);
    return;
  }
  // Drop pending ids only once storage confirms the merged list landed.
  try {
    if (store.getItem(FOCUS_CIRCLE_WITNESS_RESPONDED_STORAGE_KEY) === JSON.stringify(kept)) {
      unpersistedRespondedIds.delete(store);
    }
  } catch {
    // keep pending
  }
}

/**
 * @param {unknown[]} traces
 * @param {Set<string>} respondedIds
 * @returns {{ traceId: string, phraseKey: string, authorMemberId?: string, hasResponded: boolean, respondPhraseKey?: string } | null}
 */
export function pickIdleWitnessTrace(traces, respondedIds) {
  if (!Array.isArray(traces)) return null;
  for (const row of traces) {
    if (!row || typeof row !== 'object') continue;
    const traceId = typeof row.traceId === 'string' ? row.traceId : '';
    const phraseKey = typeof row.phraseKey === 'string' ? row.phraseKey : '';
    const authorMemberId =
      typeof row.authorMemberId === 'string' ? row.authorMemberId : '';
    if (!traceId || !phraseKey) continue;
    const hasResponded =
      Boolean(row.hasResponded) ||
      (typeof respondedIds?.has === 'function' && respondedIds.has(traceId));
    if (hasResponded) continue;
    return {
      traceId,
      phraseKey,
      ...(authorMemberId ? { authorMemberId } : {}),
      hasResponded: false,
      ...(typeof row.respondPhraseKey === 'string'
        ? { respondPhraseKey: row.respondPhraseKey }
        : {})
    };
  }
  return null;
}

function parseWitnessPeekBody(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) return null;
  if (!Array.isArray(body.traces)) return null;
  rememberFocusCircleIdentityPeekMap(body.identities);
  return body.traces;
}

function dispatchWitnessChange() {
  try {
    globalThis.dispatchEvent?.(
      new CustomEvent(FOCUS_CIRCLE_WITNESS_CHANGE_EVENT, {
        detail: { trace: witnessPeekSnapshot }
      })
    );
  } catch {
    // non-DOM tests
  }
}

function rememberWitnessPeek(traces, storage) {
  const respondedIds = readRespondedTraceIds(storage);
  const next = pickIdleWitnessTrace(traces, respondedIds);
  const prevJson = witnessPeekSnapshot
    ? JSON.stringify(witnessPeekSnapshot)
    : '';
  const nextJson = next ? JSON.stringify(next) : '';
  if (prevJson === nextJson) {
    return { changed: false, trace: next };
  }
  witnessPeekSnapshot = next;
  dispatchWitnessChange();
  return { changed: true, trace: next };
}

export const WITNESS_SUBMIT_FAIL_LOCALE_BY_REASON = Object.freeze({
  not_member: 'FOCUS_CIRCLE_WITNESS_SUBMIT_NOT_MEMBER',
  kv_missing: 'FOCUS_CIRCLE_WITNESS_SUBMIT_KV',
  timeout: 'FOCUS_CIRCLE_WITNESS_SUBMIT_TIMEOUT',
  rate_limited: 'FOCUS_CIRCLE_WITNESS_SUBMIT_RATE',
  cloud_api_unconfigured: 'FOCUS_CIRCLE_WITNESS_SUBMIT_NOT_READY',
  no_membership: 'FOCUS_CIRCLE_WITNESS_SUBMIT_NOT_READY',
  bad_phrase: 'FOCUS_CIRCLE_WITNESS_SUBMIT_BAD_PHRASE',
  already_responded: 'FOCUS_CIRCLE_WITNESS_SUBMIT_ALREADY'
});

/**
 * Visible fail copy for a witness leave/respond result.reason.
 * Unknown codes stay on the generic submit error (picker remains open).
 * @param {unknown} reason
 * @returns {string}
 */
export function witnessSubmitErrorLocaleKey(reason) {
  const key =
    typeof reason === 'string' &&
    Object.prototype.hasOwnProperty.call(
      WITNESS_SUBMIT_FAIL_LOCALE_BY_REASON,
      reason
    )
      ? WITNESS_SUBMIT_FAIL_LOCALE_BY_REASON[reason]
      : '';
  return key || 'FOCUS_CIRCLE_WITNESS_SUBMIT_ERROR';
}

/** Device/cloud not ready — no server path; close picker after user chose a phrase. */
export const WITNESS_LEAVE_PICKER_DISMISS_SKIP_REASONS = Object.freeze(
  new Set(['cloud_api_unconfigured', 'no_membership'])
);

/**
 * @param {unknown} reason
 * @returns {boolean}
 */
export function shouldDismissWitnessLeavePickerOnSkip(reason) {
  return WITNESS_LEAVE_PICKER_DISMISS_SKIP_REASONS.has(
    typeof reason === 'string' ? reason : ''
  );
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function cloudWitnessErrorCode(err) {
  if (!err || typeof err !== 'object') return '';
  const body = /** @type {{ error?: unknown, reason?: unknown }} */ (err).body;
  if (body && typeof body === 'object') {
    if (typeof body.error === 'string' && body.error) return body.error;
    if (typeof body.reason === 'string' && body.reason) return body.reason;
  }
  const message = err instanceof Error ? err.message : '';
  if (message === 'cloud_api_unconfigured' || message === 'timeout') return message;
  return '';
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function cloudWitnessFailureReason(err) {
  const status = err && typeof err === 'object' ? Number(err.status) : 0;
  const code = cloudWitnessErrorCode(err);
  if (status === 429 || code === 'rate_limited') return 'rate_limited';
  if (status === 408 || code === 'timeout') return 'timeout';
  if (code === 'not_member' || (status === 403 && code === 'not_member')) {
    return 'not_member';
  }
  if (code === 'kv_missing') return 'kv_missing';
  if (code === 'bad_phrase') return 'bad_phrase';
  if (code === 'cloud_api_unconfigured') return 'cloud_api_unconfigured';
  return 'network';
}

/**
 * @param {object} [opts]
 * @param {typeof postCloudJson} [opts.postJson]
 * @param {'witness_peek' | 'witness_leave' | 'witness_respond'} [opts.action]
 */
export async function postFocusCircleWitness({
  postJson = postCloudJson,
  getBaseUrl = getCloudApiBaseUrl,
  action = 'witness_peek',
  circleId = '',
  memberId = '',
  phraseKey = '',
  traceId = '',
  storage = safeDefaultLocalStorage(),
  updateIdleSnapshot = true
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
    memberId: memberId || membership.memberId,
    ...(phraseKey ? { phraseKey } : {}),
    ...(traceId ? { traceId } : {})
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
    if (!body || typeof body !== 'object') {
      return { ok: false, reason: 'bad_payload', skipped: true };
    }
    if (body.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) {
      return { ok: false, reason: 'bad_payload', skipped: true };
    }
    if (action === 'witness_peek') {
      const traces = parseWitnessPeekBody(body);
      if (!traces) return { ok: false, reason: 'bad_payload', skipped: true };
      const remembered =
        updateIdleSnapshot === false
          ? { changed: false, trace: witnessPeekSnapshot }
          : rememberWitnessPeek(traces, storage);
      return { ok: true, traces, ...remembered, skipped: false };
    }
    if (action === 'witness_leave') {
      if (body.ok !== true || typeof body.traceId !== 'string') {
        return { ok: false, reason: 'bad_payload', skipped: true };
      }
      return { ok: true, traceId: body.traceId, skipped: false };
    }
    if (action === 'witness_respond') {
      if (body.ok === true) {
        return { ok: true, skipped: false };
      }
      if (body.reason === 'already_responded') {
        return { ok: false, reason: 'already_responded', skipped: false };
      }
      return { ok: false, reason: 'bad_payload', skipped: true };
    }
    return { ok: false, reason: 'bad_action', skipped: true };
  } catch (err) {
    const reason = cloudWitnessFailureReason(err);
    if (reason === 'rate_limited' && action === 'witness_peek') {
      witnessPeekBackoffUntil = Date.now() + FOCUS_CIRCLE_RATE_LIMIT_BACKOFF_MS;
    }
    return { ok: false, reason, skipped: true };
  }
}

/**
 * @param {object} [opts]
 */
export async function peekFocusCircleWitness(opts = {}) {
  if (Date.now() < witnessPeekBackoffUntil) {
    return { ok: false, reason: 'rate_limited', skipped: true };
  }
  if (peekInFlight) return { ok: false, reason: 'in_flight', skipped: true };
  if (
    !isFocusCircleWitnessClientEnabled({
      search: opts.search ?? globalThis.location?.search ?? '',
      storage: opts.storage ?? safeDefaultLocalStorage(),
      cloudBaseUrl: opts.getBaseUrl?.() ?? getCloudApiBaseUrl()
    })
  ) {
    witnessPeekSnapshot = null;
    dispatchWitnessChange();
    return { ok: false, reason: 'disabled', skipped: true };
  }
  const { busy, retry } = readBusyProbe();
  if (busy) {
    if (retry) {
      scheduleFocusCircleWitnessPeek({
        ...opts,
        delayMs: LANTERN_BUSY_RETRY_MS
      });
    }
    return { ok: false, reason: 'busy', skipped: true };
  }
  peekInFlight = true;
  try {
    const result = await postFocusCircleWitness({ ...opts, action: 'witness_peek' });
    if (result.reason === 'rate_limited') {
      witnessPeekBackoffUntil = Date.now() + FOCUS_CIRCLE_RATE_LIMIT_BACKOFF_MS;
    }
    return result;
  } finally {
    peekInFlight = false;
  }
}

/**
 * @param {object} [opts]
 * @param {number} [opts.delayMs]
 */
export function scheduleFocusCircleWitnessPeek(opts = {}) {
  if (Date.now() < witnessPeekBackoffUntil) return;
  if (peekTimer) clearTimeout(peekTimer);
  const delayMs = normalizeDelayMs(opts?.delayMs, LANTERN_PEEK_IDLE_MS);
  peekTimer = setTimeout(() => {
    peekTimer = null;
    void peekFocusCircleWitness(opts);
  }, delayMs);
}

function clearIdleObserverTimer() {
  if (idleObserverTimer) clearTimeout(idleObserverTimer);
  idleObserverTimer = null;
}

export function stopFocusCircleWitnessIdleObserverPeek() {
  idleObserverActive = false;
  idleObserverEpoch += 1;
  idleObserverOpts = null;
  clearIdleObserverTimer();
}

async function runIdleObserverPeekTick(epoch) {
  if (!idleObserverActive || epoch !== idleObserverEpoch) return;
  if (Date.now() < witnessPeekBackoffUntil) {
    clearIdleObserverTimer();
    const waitMs = Math.max(
      250,
      witnessPeekBackoffUntil - Date.now() + 50
    );
    idleObserverTimer = setTimeout(() => {
      idleObserverTimer = null;
      void runIdleObserverPeekTick(epoch);
    }, waitMs);
    return;
  }
  await peekFocusCircleWitness(idleObserverOpts ?? {});
  if (!idleObserverActive || epoch !== idleObserverEpoch) return;
  clearIdleObserverTimer();
  const intervalMs = normalizeIntervalMs(
    idleObserverOpts?.intervalMs,
    LANTERN_IDLE_OBSERVER_PEEK_MS
  );
  idleObserverTimer = setTimeout(() => {
    idleObserverTimer = null;
    void runIdleObserverPeekTick(epoch);
  }, intervalMs);
}

/**
 * @param {object} [opts]
 */
export function startFocusCircleWitnessIdleObserverPeek(opts = {}) {
  stopFocusCircleWitnessIdleObserverPeek();
  if (
    !isFocusCircleWitnessClientEnabled({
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

/**
 * @param {number} elapsedSeconds
 * @returns {boolean}
 */
export function isWitnessEligibleSession(elapsedSeconds) {
  const n = Number(elapsedSeconds);
  return Number.isFinite(n) && n >= FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS;
}

/** Phrase reused for the silent bow — an existing frozen leave phrase (no cloud change). */
export const FOCUS_CIRCLE_SILENT_BOW_PHRASE_KEY = 'FOCUS_CIRCLE_WITNESS_LEAVE_6';

/** @returns {boolean} */
export function hasSentFocusCircleSilentBowThisSession() {
  return silentBowSentThisSession;
}

/** @returns {boolean} */
export function isFocusCircleSilentBowInFlight() {
  return silentBowInFlight;
}

/**
 * Send one silent bow through the existing witness_leave fixed-phrase channel.
 * Sends at most once per session: a second call after success, or while a send
 * is in flight, resolves a duplicate result without a network request.
 * A failed send does not count, so the user may quietly try again.
 *
 * @param {object} [opts] forwarded to postFocusCircleWitness
 */
export async function sendFocusCircleSilentBow(opts = {}) {
  if (silentBowSentThisSession || silentBowInFlight) {
    return { ok: false, reason: 'already_sent', skipped: true, duplicate: true };
  }
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  silentBowInFlight = true;
  try {
    const result = await postFocusCircleWitness({
      ...safeOpts,
      action: 'witness_leave',
      phraseKey: FOCUS_CIRCLE_SILENT_BOW_PHRASE_KEY
    });
    if (result?.ok) silentBowSentThisSession = true;
    return result;
  } finally {
    silentBowInFlight = false;
  }
}

/**
 * @param {number} elapsedSeconds
 * @param {{ search?: string, storage?: Storage | null, cloudBaseUrl?: string }} [opts]
 */
export function shouldOfferWitnessLeaveAfterRise(elapsedSeconds, opts = {}) {
  if (silentBowSentThisSession) return false;
  if (!isWitnessEligibleSession(elapsedSeconds)) return false;
  return isFocusCircleWitnessClientEnabled({
    search: opts.search ?? globalThis.location?.search ?? '',
    storage: opts.storage ?? safeDefaultLocalStorage() ?? null,
    cloudBaseUrl: opts.cloudBaseUrl
  });
}

export function clearFocusCircleWitnessSnapshot() {
  witnessPeekSnapshot = null;
  dispatchWitnessChange();
}

export function bindFocusCircleWitnessPageHide() {
  const onHide = () => {
    stopFocusCircleWitnessIdleObserverPeek();
  };
  globalThis.addEventListener?.('pagehide', onHide);
  return () => globalThis.removeEventListener?.('pagehide', onHide);
}
