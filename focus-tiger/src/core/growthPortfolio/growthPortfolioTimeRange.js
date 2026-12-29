/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K1a — Personal Growth Portfolio time ranges (pure, injectable `now`).
 *
 * Ranges (local calendar time):
 * - last30Days: rolling window [now - 30 days, now]
 * - thisSeason: current calendar quarter, from its first day 00:00 to now
 * - thisYear:   January 1st 00:00 of the current year to now
 *
 * No storage, no network.
 */

export const GROWTH_PORTFOLIO_RANGES = Object.freeze(['last30Days', 'thisSeason', 'thisYear']);
export const GROWTH_PORTFOLIO_DEFAULT_RANGE = 'last30Days';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {unknown} range
 * @returns {range is 'last30Days' | 'thisSeason' | 'thisYear'}
 */
export function isGrowthPortfolioRange(range) {
  return typeof range === 'string' && GROWTH_PORTFOLIO_RANGES.includes(range);
}

/**
 * @param {unknown} range
 */
export function normalizeGrowthPortfolioRange(range) {
  return isGrowthPortfolioRange(range) ? range : GROWTH_PORTFOLIO_DEFAULT_RANGE;
}

/**
 * @param {Date | number | string} [now]
 * @returns {Date}
 */
export function resolveGrowthPortfolioNow(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) return new Date(now.getTime());
  if (typeof now === 'number' && Number.isFinite(now)) return new Date(now);
  if (typeof now === 'string' && now) {
    const d = new Date(now);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/**
 * Parse a stored timestamp or local date key into epoch ms, or null.
 * Plain `YYYY-MM-DD` keys are read as local noon so the calendar day is stable
 * across time zones. Impossible calendar days (2026-02-30) return null.
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseGrowthPortfolioTime(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T| )/.exec(s);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const probe = new Date(0);
    probe.setFullYear(y, mo - 1, d);
    if (probe.getFullYear() !== y || probe.getMonth() !== mo - 1 || probe.getDate() !== d) {
      return null;
    }
    if (s.length === 10) return new Date(y, mo - 1, d, 12, 0, 0, 0).getTime();
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * @param {unknown} range
 * @param {Date | number | string} [now]
 * @returns {{ range: string, startMs: number, endMs: number, start: string, end: string }}
 */
export function resolveGrowthPortfolioRange(range, now) {
  const key = normalizeGrowthPortfolioRange(range);
  const end = resolveGrowthPortfolioNow(now);
  let start;
  if (key === 'thisSeason') {
    const quarterStartMonth = Math.floor(end.getMonth() / 3) * 3;
    start = new Date(end.getFullYear(), quarterStartMonth, 1, 0, 0, 0, 0);
  } else if (key === 'thisYear') {
    start = new Date(end.getFullYear(), 0, 1, 0, 0, 0, 0);
  } else {
    start = new Date(end.getTime() - 30 * DAY_MS);
  }
  return {
    range: key,
    startMs: start.getTime(),
    endMs: end.getTime(),
    start: start.toISOString(),
    end: end.toISOString()
  };
}

/**
 * Inclusive on both ends. Unknown timestamps are outside every range.
 * @param {unknown} atMs
 * @param {{ startMs: number, endMs: number }} bounds
 */
export function isWithinGrowthPortfolioRange(atMs, bounds) {
  if (typeof atMs !== 'number' || !Number.isFinite(atMs) || !bounds) return false;
  return atMs >= bounds.startMs && atMs <= bounds.endMs;
}
