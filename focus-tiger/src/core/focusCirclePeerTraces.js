/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * My Circle peer trace rows — 24h witness_peek list (panel only).
 */

import {
  getFocusCircleIdentityPeekMap,
  isFocusCircleIdentityClientEnabled,
  readHiddenMemberIds,
  resolveFocusCircleDisplayName
} from './focusCircleIdentity.js';
import { readFocusCircleMembership } from './focusCircleMembership.js';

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

/**
 * @typedef {object} FocusCirclePeerTraceRow
 * @property {string} traceId
 * @property {string} phraseKey
 * @property {string} authorMemberId
 * @property {boolean} hasResponded
 * @property {string} [respondPhraseKey]
 */

/**
 * @param {unknown[]} traces
 * @returns {FocusCirclePeerTraceRow[]}
 */
export function normalizeFocusCirclePeerTraces(traces) {
  if (!Array.isArray(traces)) return [];
  /** @type {FocusCirclePeerTraceRow[]} */
  const out = [];
  for (const row of traces) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const traceId = typeof row.traceId === 'string' ? row.traceId : '';
    const phraseKey = typeof row.phraseKey === 'string' ? row.phraseKey : '';
    const authorMemberId =
      typeof row.authorMemberId === 'string' ? row.authorMemberId : '';
    if (!traceId.trim() || !phraseKey.trim() || !authorMemberId.trim()) continue;
    out.push({
      traceId,
      phraseKey,
      authorMemberId,
      hasResponded: Boolean(row.hasResponded),
      ...(typeof row.respondPhraseKey === 'string' && row.respondPhraseKey.trim()
        ? { respondPhraseKey: row.respondPhraseKey }
        : {})
    });
  }
  return out;
}

/**
 * Newest-first for panel display (API order is oldest-first).
 *
 * @param {FocusCirclePeerTraceRow[]} traces
 * @returns {FocusCirclePeerTraceRow[]}
 */
export function sortFocusCirclePeerTracesForPanel(traces) {
  if (!Array.isArray(traces)) return [];
  return [...traces].reverse();
}

/**
 * @param {object} opts
 * @param {FocusCirclePeerTraceRow} opts.trace
 * @param {(key: string) => string} opts.t
 * @param {Storage | null | undefined} [opts.storage]
 * @param {string} [opts.search]
 * @returns {{ leaveLine: string, respondLine: string | null }}
 */
export function formatFocusCirclePeerTraceLines(opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const trace = safeOpts.trace;
  if (!trace || typeof trace !== 'object') {
    return { leaveLine: '', respondLine: null };
  }
  const rawT = safeOpts.t;
  const t = typeof rawT === 'function' ? (key) => String(rawT(key) ?? '') : (key) => String(key ?? '');
  const storage =
    safeOpts.storage === undefined ? safeDefaultLocalStorage() : safeOpts.storage;
  const search =
    typeof safeOpts.search === 'string'
      ? safeOpts.search
      : typeof globalThis.location?.search === 'string'
        ? globalThis.location.search
        : '';

  const membership = readFocusCircleMembership(storage);
  const identityEnabled = isFocusCircleIdentityClientEnabled({ storage, search });
  const anonLabel = t('FOCUS_CIRCLE_IDENTITY_ANON_LABEL');
  const hiddenMemberIds =
    membership?.circleId && identityEnabled
      ? readHiddenMemberIds(storage, membership.circleId)
      : new Set();
  const displayName = identityEnabled
    ? String(
        resolveFocusCircleDisplayName({
          anonLabel,
          memberId: trace.authorMemberId,
          identities: getFocusCircleIdentityPeekMap(),
          hiddenMemberIds,
          t
        }) ?? anonLabel
      )
    : anonLabel;
  const phraseText = t(trace.phraseKey);
  const leaveLine = t('FOCUS_CIRCLE_PEER_TRACES_LEAVE_LINE').replace(
    /\{name\}|\{phrase\}/g,
    (token) => (token === '{name}' ? displayName : phraseText)
  );
  const respondLine =
    trace.hasResponded && trace.respondPhraseKey
      ? t('FOCUS_CIRCLE_PEER_TRACES_RESPOND_LINE').replace(
          '{phrase}',
          () => t(trace.respondPhraseKey)
        )
      : null;
  return { leaveLine, respondLine };
}

/**
 * T126-K2 afterglow cache — last successful 24h peer trace list, kept in memory
 * only (no new storage key) and scoped by circleId, so a weak-network panel
 * refresh can keep showing the previous traces instead of clearing them.
 *
 * @type {{ circleId: string, rows: FocusCirclePeerTraceRow[], savedAtMs: number } | null}
 */
let peerTracesMemoryCache = null;

/** Cached rows older than this are not reused (matches the 24h trace window). */
export const FOCUS_CIRCLE_PEER_TRACES_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * @param {string} circleId
 * @param {unknown[]} rows normalized or raw trace rows
 * @param {{ nowMs?: number }} [opts]
 */
export function rememberFocusCirclePeerTracesCache(circleId, rows, opts = {}) {
  const id = typeof circleId === 'string' ? circleId.trim() : '';
  if (!id) return;
  const nowMs =
    typeof opts?.nowMs === 'number' && Number.isFinite(opts.nowMs)
      ? opts.nowMs
      : Date.now();
  peerTracesMemoryCache = {
    circleId: id,
    rows: normalizeFocusCirclePeerTraces(rows).map((row) => ({ ...row })),
    savedAtMs: nowMs
  };
}

/**
 * @param {string} circleId
 * @param {{ nowMs?: number, maxAgeMs?: number }} [opts]
 * @returns {FocusCirclePeerTraceRow[] | null} null when nothing usable is cached
 */
export function readFocusCirclePeerTracesCache(circleId, opts = {}) {
  const id = typeof circleId === 'string' ? circleId.trim() : '';
  const cache = peerTracesMemoryCache;
  if (!id || !cache || cache.circleId !== id) return null;
  const nowMs =
    typeof opts?.nowMs === 'number' && Number.isFinite(opts.nowMs)
      ? opts.nowMs
      : Date.now();
  const maxAgeMs =
    typeof opts?.maxAgeMs === 'number' && Number.isFinite(opts.maxAgeMs)
      ? opts.maxAgeMs
      : FOCUS_CIRCLE_PEER_TRACES_CACHE_MAX_AGE_MS;
  if (nowMs - cache.savedAtMs > maxAgeMs || nowMs < cache.savedAtMs) return null;
  return cache.rows.map((row) => ({ ...row }));
}

export function clearFocusCirclePeerTracesCache() {
  peerTracesMemoryCache = null;
}

/**
 * T126-K2 afterglow: read-only view of the existing "was here today" count.
 * Prefers the live presence snapshot, then K1's persisted snapshot for the
 * active circle. Never marks, never writes, never changes was-here timing.
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => number | null} [opts.getLiveHereTodayOthers]
 * @param {(storage: Storage | null) => { hereTodayOthers?: number | null } | null} [opts.readPersisted]
 * @returns {boolean}
 */
export function hasFocusCircleAfterglowToday(opts = {}) {
  const live =
    typeof opts.getLiveHereTodayOthers === 'function'
      ? opts.getLiveHereTodayOthers()
      : null;
  if (typeof live === 'number' && Number.isFinite(live)) return live > 0;
  if (typeof opts.readPersisted !== 'function') return false;
  try {
    const persisted = opts.readPersisted(opts.storage ?? null);
    const n = persisted?.hereTodayOthers;
    return typeof n === 'number' && Number.isFinite(n) && n > 0;
  } catch {
    return false;
  }
}
