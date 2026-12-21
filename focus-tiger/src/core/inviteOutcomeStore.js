/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T57 — local-only focus invite outcome ledger (accepted / dismissed / ignored).
 * Never uploaded; not in practice cloud backup.
 */

import { AWAKEN_STATES } from './InterventionOrchestrator.js';
import { getStorage, setStorage } from '../utils/Storage.js';

export const INVITE_OUTCOME_STORAGE_KEY = 'focus-tiger.invite-outcomes.v1';
export const INVITE_OUTCOME_MAX_ENTRIES = 240;

export const INVITE_OUTCOME_KINDS = Object.freeze({
  AWAY: 'away',
  EXTEND: 'extend',
  LONG_SIT: 'long-sit',
  WORK_END: 'work-end',
  DESK_START: 'desk-start',
  NEXT_PRACTICE: 'next-practice'
});

export const INVITE_OUTCOME_VALUES = Object.freeze({
  ACCEPTED: 'accepted',
  DISMISSED: 'dismissed',
  IGNORED: 'ignored'
});

/** @typedef {'away' | 'extend' | 'long-sit' | 'work-end' | 'desk-start' | 'next-practice'} InviteOutcomeKind */
/** @typedef {'accepted' | 'dismissed' | 'ignored'} InviteOutcomeValue */

/**
 * @param {{ show?: boolean, kind?: string, state?: string } | null | undefined} decision
 * @returns {InviteOutcomeKind | null}
 */
export function inviteKindFromAwakenDecision(decision) {
  if (!decision || decision.show !== true) return null;
  if (decision.kind === 'extend') return INVITE_OUTCOME_KINDS.EXTEND;
  if (decision.state === AWAKEN_STATES.LONG_SIT_INVITE) {
    return INVITE_OUTCOME_KINDS.LONG_SIT;
  }
  return INVITE_OUTCOME_KINDS.AWAY;
}

/**
 * @param {unknown} rows
 * @returns {object[]}
 */
export function normalizeInviteOutcomeRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row) =>
      row &&
      typeof row === 'object' &&
      (row.kind === INVITE_OUTCOME_KINDS.AWAY ||
        row.kind === INVITE_OUTCOME_KINDS.EXTEND ||
        row.kind === INVITE_OUTCOME_KINDS.LONG_SIT ||
        row.kind === INVITE_OUTCOME_KINDS.WORK_END ||
        row.kind === INVITE_OUTCOME_KINDS.DESK_START ||
        row.kind === INVITE_OUTCOME_KINDS.NEXT_PRACTICE) &&
      (row.outcome === INVITE_OUTCOME_VALUES.ACCEPTED ||
        row.outcome === INVITE_OUTCOME_VALUES.DISMISSED ||
        row.outcome === INVITE_OUTCOME_VALUES.IGNORED) &&
      typeof row.ts === 'number' &&
      (row.sessionId == null || typeof row.sessionId === 'string')
  );
}

/**
 * @param {string} [key]
 * @returns {object[]}
 */
/**
 * Records whose last persist failed (quota / storage unavailable), keyed by storage key.
 * \`setStorage\` swallows write errors; until a later write succeeds, reads return this
 * copy so the just-recorded outcome is not dropped by the next read-modify-write.
 * @type {Map<string, object[]>}
 */
const unsavedInviteOutcomeRows = new Map();

function cloneInviteRows(rows) {
  return rows.map((row) => ({ ...row }));
}

function readPersistedInviteOutcomeRecords(key) {
  return normalizeInviteOutcomeRows(getStorage(key, []));
}

export function readInviteOutcomeRecords(key = INVITE_OUTCOME_STORAGE_KEY) {
  const unsaved = unsavedInviteOutcomeRows.get(key);
  if (unsaved) return cloneInviteRows(unsaved);
  return readPersistedInviteOutcomeRecords(key);
}

/**
 * @param {InviteOutcomeKind} kind
 * @param {InviteOutcomeValue} outcome
 * @param {number} [ts]
 * @param {string} [key]
 * @param {string} [sessionId] T67 — same timed-focus session when set
 * @returns {boolean}
 */
export function recordInviteOutcome(
  kind,
  outcome,
  ts,
  key = INVITE_OUTCOME_STORAGE_KEY,
  sessionId
) {
  if (
    kind !== INVITE_OUTCOME_KINDS.AWAY &&
    kind !== INVITE_OUTCOME_KINDS.EXTEND &&
    kind !== INVITE_OUTCOME_KINDS.LONG_SIT &&
    kind !== INVITE_OUTCOME_KINDS.WORK_END &&
    kind !== INVITE_OUTCOME_KINDS.DESK_START &&
    kind !== INVITE_OUTCOME_KINDS.NEXT_PRACTICE
  ) {
    return false;
  }
  if (
    outcome !== INVITE_OUTCOME_VALUES.ACCEPTED &&
    outcome !== INVITE_OUTCOME_VALUES.DISMISSED &&
    outcome !== INVITE_OUTCOME_VALUES.IGNORED
  ) {
    return false;
  }
  const rows = readInviteOutcomeRecords(key);
  /** @type {Record<string, unknown>} */
  const row = { kind, outcome, ts: Number(ts) || Date.now() };
  if (typeof sessionId === 'string' && sessionId.length > 0) {
    row.sessionId = sessionId;
  }
  rows.push(row);
  const trimmed =
    rows.length > INVITE_OUTCOME_MAX_ENTRIES
      ? rows.slice(-INVITE_OUTCOME_MAX_ENTRIES)
      : rows;
  try {
    setStorage(key, trimmed);
  } catch {
    // fall through to read-back verification
  }
  let roundTrip;
  try {
    roundTrip = readPersistedInviteOutcomeRecords(key);
    // Round-trip through JSON so values storage cannot keep (e.g. Infinity -> null)
    // compare equal to what a successful write would persist.
    const intended = normalizeInviteOutcomeRows(
      JSON.parse(JSON.stringify(trimmed))
    );
    if (JSON.stringify(roundTrip) !== JSON.stringify(intended)) {
      // Keep what this session recorded, including earlier unsaved records.
      unsavedInviteOutcomeRows.set(key, cloneInviteRows(intended));
      return false;
    }
    unsavedInviteOutcomeRows.delete(key);
    if (roundTrip.length !== trimmed.length) return false;
    const last = trimmed[trimmed.length - 1];
    const readLast = roundTrip[roundTrip.length - 1];
    if (
      !readLast ||
      readLast.kind !== last.kind ||
      readLast.outcome !== last.outcome ||
      readLast.ts !== last.ts ||
      readLast.sessionId !== last.sessionId
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * T58「忘掉」须调用：清空下场记录，连续计数从零开始。
 * @param {string} [key]
 * @returns {boolean}
 */
export function clearInviteOutcomeRecords(key = INVITE_OUTCOME_STORAGE_KEY) {
  try {
    setStorage(key, []);
  } catch {
    // fall through to read-back verification
  }
  if (readPersistedInviteOutcomeRecords(key).length === 0) {
    unsavedInviteOutcomeRows.delete(key);
    return true;
  }
  return false;
}
