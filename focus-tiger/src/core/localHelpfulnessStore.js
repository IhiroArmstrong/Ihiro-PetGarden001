/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T85 — local-only helpfulness check ("Did this companionship help you keep practicing?").
 * Storage key: `companion_helps_continue_v1` (1–5 or skip).
 * Strictly local-only: never included in T81 weekly research payload or T54 upload whitelist.
 */

import { getLocalDateKey } from '../utils/localDate.js';

export const LOCAL_HELPFULNESS_STORAGE_KEY = 'companion_helps_continue_v1';
export const LOCAL_HELPFULNESS_MIN_SCORE = 1;
export const LOCAL_HELPFULNESS_MAX_SCORE = 5;

/** In-memory skip marker for today (skip writes nothing to storage). */
let skippedDateKeyInSession = null;

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} score
 * @returns {number | null}
 */
export function normalizeLocalHelpfulnessScore(score) {
  if (typeof score !== 'number' || !Number.isInteger(score)) return null;
  if (score < LOCAL_HELPFULNESS_MIN_SCORE || score > LOCAL_HELPFULNESS_MAX_SCORE) {
    return null;
  }
  return score;
}

/**
 * @param {unknown} raw
 * @returns {{ score: number, dateKey: string | null, at: string | null } | null}
 */
export function normalizeLocalHelpfulnessRecord(raw) {
  if (typeof raw === 'number') {
    const score = normalizeLocalHelpfulnessScore(raw);
    return score === null ? null : { score, dateKey: null, at: null };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = /** @type {{ score?: unknown, dateKey?: unknown, at?: unknown }} */ (raw);
  const score = normalizeLocalHelpfulnessScore(obj.score);
  if (score === null) return null;
  const dateKey =
    typeof obj.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey)
      ? obj.dateKey
      : null;
  const at = typeof obj.at === 'string' && obj.at.trim() ? obj.at : null;
  return { score, dateKey, at };
}

/**
 * Read local helpfulness feedback. Missing or invalid values are treated as skip (`null`).
 * @param {Storage | null} [storage]
 * @returns {{ score: number, dateKey: string | null, at: string | null } | null}
 */
export function readLocalHelpfulness(storage) {
  const store = resolveStorage(storage);
  if (!store || typeof store.getItem !== 'function') return null;
  try {
    const raw = store.getItem(LOCAL_HELPFULNESS_STORAGE_KEY);
    if (raw == null || raw === '') return null;
    return normalizeLocalHelpfulnessRecord(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Persist a 1–5 local helpfulness score on this device.
 * @param {unknown} score
 * @param {{ storage?: Storage | null, now?: Date }} [opts]
 * @returns {boolean}
 */
export function writeLocalHelpfulnessScore(score, opts = {}) {
  const validScore = normalizeLocalHelpfulnessScore(score);
  if (validScore === null) return false;
  const store = resolveStorage(opts.storage);
  if (!store || typeof store.setItem !== 'function') return false;
  const nowDate =
    opts.now instanceof Date && Number.isFinite(opts.now.getTime())
      ? opts.now
      : new Date();
  const record = {
    score: validScore,
    dateKey: getLocalDateKey(nowDate),
    at: nowDate.toISOString()
  };
  try {
    store.setItem(LOCAL_HELPFULNESS_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

/**
 * Record a skip for the current day in memory only (writes nothing to storage).
 * @param {Date} [now]
 */
export function markLocalHelpfulnessSkippedToday(now = new Date()) {
  const nowDate =
    now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  skippedDateKeyInSession = getLocalDateKey(nowDate);
}

/** Test helper to clear the in-memory session skip marker. */
export function resetLocalHelpfulnessSkipSessionState() {
  skippedDateKeyInSession = null;
}

/**
 * T85 edge rules: at most once per day; never while focusing.
 * @param {{ storage?: Storage | null, now?: Date, focusing?: boolean }} [opts]
 * @returns {boolean}
 */
export function shouldPromptLocalHelpfulness(opts = {}) {
  if (opts.focusing === true) return false;
  const nowDate =
    opts.now instanceof Date && Number.isFinite(opts.now.getTime())
      ? opts.now
      : new Date();
  const todayKey = getLocalDateKey(nowDate);
  if (skippedDateKeyInSession === todayKey) return false;
  const existing = readLocalHelpfulness(opts.storage);
  if (existing && existing.dateKey === todayKey) return false;
  return true;
}

/**
 * @param {{ score?: unknown } | null | undefined} record
 * @returns {boolean}
 */
export function isLowLocalHelpfulness(record) {
  const score = normalizeLocalHelpfulnessScore(record?.score);
  return score !== null && score <= 2;
}
