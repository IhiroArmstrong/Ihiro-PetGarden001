/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T52 — local-only awaken micro check-in ledger (calibrates invite timing; never uploaded).
 */

import { getStorage, setStorage } from '../utils/Storage.js';
import { getLocalDateKey } from '../utils/localDate.js';

export const AWAKEN_CHECKIN_STORAGE_KEY = 'focus-tiger.awaken-check-ins.v1';
export const AWAKEN_CHECKIN_MAX_ENTRIES = 240;

/** @typedef {'ease' | 'restless' | 'tired'} AwakenCheckInLabel */
/** @typedef {'mid' | 'end'} AwakenCheckInPhase */

/**
 * @param {Date | string | number | null | undefined} [date]
 * @returns {string} local YYYY-MM-DD
 */
export function localDayKey(date = new Date()) {
  return getLocalDateKey(date);
}

/**
 * @param {unknown} rows
 * @returns {object[]}
 */
export function normalizeCheckInRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row) =>
      row &&
      typeof row === 'object' &&
      typeof row.sessionId === 'string' &&
      typeof row.ts === 'number' &&
      Number.isFinite(row.ts) &&
      Number.isFinite(new Date(row.ts).getTime()) &&
      (row.label === 'ease' ||
        row.label === 'restless' ||
        row.label === 'tired' ||
        row.label == null)
  );
}

/**
 * @param {number} ts
 * @param {Date} [reference]
 */
export function isSameLocalDay(ts, reference = new Date()) {
  const n = Number(ts);
  // Invalid / out-of-range timestamps must not fall back to "today"
  // via getLocalDateKey, or a corrupt row would count as a mid check-in today.
  if (!Number.isFinite(n) || !Number.isFinite(new Date(n).getTime())) {
    return false;
  }
  const day = localDayKey(reference);
  return localDayKey(new Date(n)) === day;
}

/**
 * @param {object[]} rows
 * @param {Date} [reference]
 * @returns {number}
 */
export function countMidCheckInsToday(rows, reference = new Date()) {
  const list = normalizeCheckInRows(rows);
  return list.filter(
    (row) => row.phase === 'mid' && isSameLocalDay(Number(row.ts), reference)
  ).length;
}

/**
 * A non-finite `ts` (Infinity / NaN) serializes to `null`, and
 * `normalizeCheckInRows` then drops the row on the next read, silently losing
 * the check-in while the write reports success. Fall back to now, mirroring
 * `recordIntention`.
 * @param {object} entry
 */
function sanitizeCheckInEntryTs(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.ts !== 'number') {
    return entry;
  }
  if (Number.isFinite(entry.ts) && Number.isFinite(new Date(entry.ts).getTime())) {
    return entry;
  }
  return { ...entry, ts: Date.now() };
}

/**
 * @param {object} entry
 * @param {string} [key]
 * @returns {boolean} whether persist succeeded
 */
export function appendAwakenCheckIn(entry, key = AWAKEN_CHECKIN_STORAGE_KEY) {
  const rows = normalizeCheckInRows(getStorage(key, []));
  rows.push(sanitizeCheckInEntryTs(entry));
  const trimmed =
    rows.length > AWAKEN_CHECKIN_MAX_ENTRIES
      ? rows.slice(-AWAKEN_CHECKIN_MAX_ENTRIES)
      : rows;
  // setStorage swallows QuotaExceeded/SecurityError and returns false on failure.
  return setStorage(key, trimmed) === true;
}

/**
 * @param {AwakenCheckInLabel} label
 * @param {object} meta
 * @param {string} meta.sessionId
 * @param {AwakenCheckInPhase} meta.phase
 * @param {number} [meta.ts]
 */
export function recordAwakenCheckIn(label, meta) {
  const rawTs = Number(meta.ts) || Date.now();
  const ts =
    Number.isFinite(rawTs) && Number.isFinite(new Date(rawTs).getTime())
      ? rawTs
      : Date.now();
  return appendAwakenCheckIn({
    sessionId: meta.sessionId,
    ts,
    label,
    phase: meta.phase
  });
}
