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
