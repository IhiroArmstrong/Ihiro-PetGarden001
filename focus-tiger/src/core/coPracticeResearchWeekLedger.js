/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T81 S1 · per-week integer counters (R-03). No free text.
 */

import {
  clampResearchCount,
  CO_PRACTICE_RESEARCH_COUNT_CAPS,
  isCoPracticeResearchRouteClass
} from './coPracticeResearchEnums.js';
import { formatIsoWeekLocal } from './coPracticeResearchIsoWeek.js';

export const CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY =
  'focus-tiger.co-practice-research-week-ledger.v1';

const ISO_WEEK_KEY_RE = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;

/**
 * @typedef {{
 *   confideOpened?: number,
 *   sitWithYin?: number,
 *   route?: Record<string, number>
 * }} CoPracticeResearchWeekBucket
 *
 * @typedef {{ weeks: Record<string, CoPracticeResearchWeekBucket> }} CoPracticeResearchWeekLedger
 */

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} raw
 * @returns {CoPracticeResearchWeekLedger}
 */
export function normalizeCoPracticeResearchWeekLedger(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { weeks: {} };
  const weeksRaw = /** @type {Record<string, unknown>} */ (raw).weeks;
  if (!weeksRaw || typeof weeksRaw !== 'object' || Array.isArray(weeksRaw)) {
    return { weeks: {} };
  }
  /** @type {Record<string, CoPracticeResearchWeekBucket>} */
  const weeks = Object.create(null);
  for (const [weekKey, bucket] of Object.entries(weeksRaw)) {
    if (!ISO_WEEK_KEY_RE.test(weekKey)) {
      continue;
    }
    if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) continue;
    const b = /** @type {Record<string, unknown>} */ (bucket);
    /** @type {CoPracticeResearchWeekBucket} */
    const next = {};
    if (typeof b.confideOpened === 'number') {
      next.confideOpened = clampResearchCount(
        b.confideOpened,
        CO_PRACTICE_RESEARCH_COUNT_CAPS.companion
      );
    }
    if (typeof b.sitWithYin === 'number') {
      next.sitWithYin = clampResearchCount(
        b.sitWithYin,
        CO_PRACTICE_RESEARCH_COUNT_CAPS.sitWithYin
      );
    }
    if (b.route && typeof b.route === 'object' && !Array.isArray(b.route)) {
      /** @type {Record<string, number>} */
      const route = {};
      for (const [k, v] of Object.entries(
        /** @type {Record<string, unknown>} */ (b.route)
      )) {
        if (!isCoPracticeResearchRouteClass(k)) continue;
        route[k] = clampResearchCount(v, CO_PRACTICE_RESEARCH_COUNT_CAPS.companion);
      }
      if (Object.keys(route).length) next.route = route;
    }
    weeks[weekKey] = next;
  }
  return { weeks };
}

/**
 * @param {Storage | null | undefined} storage
 */
export function readCoPracticeResearchWeekLedger(storage) {
  const store = resolveStorage(storage);
  if (!store) return { weeks: {} };
  try {
    const raw = store.getItem(CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY);
    if (!raw) return { weeks: {} };
    return normalizeCoPracticeResearchWeekLedger(JSON.parse(raw));
  } catch {
    return { weeks: {} };
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {CoPracticeResearchWeekLedger} ledger
 */
export function writeCoPracticeResearchWeekLedger(storage, ledger) {
  const store = resolveStorage(storage);
  if (!store) return false;
  const payload = JSON.stringify(normalizeCoPracticeResearchWeekLedger(ledger));
  try {
    store.setItem(CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY, payload);
  } catch {
    return false;
  }
  try {
    return store.getItem(CO_PRACTICE_RESEARCH_WEEK_LEDGER_KEY) === payload;
  } catch {
    return false;
  }
}

/**
 * @param {CoPracticeResearchWeekLedger} ledger
 * @param {string} weekKey
 */
function ensureWeekBucket(ledger, weekKey) {
  if (!ledger.weeks[weekKey]) ledger.weeks[weekKey] = {};
  return ledger.weeks[weekKey];
}

/**
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 */
function resolveIsoWeekKey(now) {
  try {
    const d = typeof now === 'function' ? now() : new Date();
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
    const wk = formatIsoWeekLocal(d);
    return ISO_WEEK_KEY_RE.test(wk) ? wk : null;
  } catch {
    return null;
  }
}

export function noteCoPracticeResearchConfideOpened(storage, now = () => new Date()) {
  const store = resolveStorage(storage);
  if (!store) return;
  const weekKey = resolveIsoWeekKey(now);
  if (!weekKey) return;
  const ledger = readCoPracticeResearchWeekLedger(store);
  const bucket = ensureWeekBucket(ledger, weekKey);
  bucket.confideOpened = clampResearchCount(
    (bucket.confideOpened || 0) + 1,
    CO_PRACTICE_RESEARCH_COUNT_CAPS.companion
  );
  writeCoPracticeResearchWeekLedger(store, ledger);
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string | null | undefined} routeClass
 * @param {() => Date} [now]
 */
export function noteCoPracticeResearchRouteClass(storage, routeClass, now = () => new Date()) {
  if (!isCoPracticeResearchRouteClass(routeClass)) return;
  const store = resolveStorage(storage);
  if (!store) return;
  const weekKey = resolveIsoWeekKey(now);
  if (!weekKey) return;
  const ledger = readCoPracticeResearchWeekLedger(store);
  const bucket = ensureWeekBucket(ledger, weekKey);
  if (!bucket.route) bucket.route = {};
  bucket.route[routeClass] = clampResearchCount(
    (bucket.route[routeClass] || 0) + 1,
    CO_PRACTICE_RESEARCH_COUNT_CAPS.companion
  );
  writeCoPracticeResearchWeekLedger(store, ledger);
}

/**
 * No production sitWithYin key yet — call only when instrumentation lands.
 *
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 */
export function noteCoPracticeResearchSitWithYin(storage, now = () => new Date()) {
  const store = resolveStorage(storage);
  if (!store) return;
  const weekKey = resolveIsoWeekKey(now);
  if (!weekKey) return;
  const ledger = readCoPracticeResearchWeekLedger(store);
  const bucket = ensureWeekBucket(ledger, weekKey);
  bucket.sitWithYin = clampResearchCount(
    (bucket.sitWithYin || 0) + 1,
    CO_PRACTICE_RESEARCH_COUNT_CAPS.sitWithYin
  );
  writeCoPracticeResearchWeekLedger(store, ledger);
}
