/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K1a — local calendar week helpers for A Quiet Reflection.
 * Weeks start on Monday (local time), matching the ISO week key used for storage.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {unknown} now
 * @returns {Date}
 */
export function resolveQuietReflectionNow(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) return new Date(now.getTime());
  if (typeof now === 'number' || typeof now === 'string') {
    const d = new Date(now);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/**
 * @param {Date} d
 * @returns {string} local YYYY-MM-DD
 */
export function quietReflectionLocalDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Monday 00:00 local time of the week containing `now`.
 * @param {Date} now
 * @returns {Date}
 */
export function quietReflectionWeekStart(now) {
  const d = resolveQuietReflectionNow(now);
  const offset = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
}

/**
 * ISO-8601 week key (e.g. `2026-W53`) of the local week containing `now`.
 * @param {Date | number | string} [now]
 * @returns {string}
 */
export function quietReflectionWeekKey(now) {
  const monday = quietReflectionWeekStart(resolveQuietReflectionNow(now));
  // Thursday of this week decides the ISO week-year.
  const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3);
  const isoYear = thursday.getFullYear();
  const jan4 = new Date(isoYear, 0, 4);
  const firstMonday = new Date(isoYear, 0, 4 - ((jan4.getDay() + 6) % 7));
  const week =
    Math.round(
      (Date.UTC(thursday.getFullYear(), thursday.getMonth(), thursday.getDate()) -
        Date.UTC(firstMonday.getFullYear(), firstMonday.getMonth(), firstMonday.getDate())) /
        (7 * DAY_MS)
    ) + 1;
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

/**
 * @param {Date} weekStart Monday 00:00
 * @returns {Date} next Monday 00:00 (exclusive end)
 */
export function quietReflectionWeekEndExclusive(weekStart) {
  return new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7);
}

/**
 * Parse a stored timestamp (ISO string or epoch ms) into a Date, or null.
 * Rejects impossible ISO calendar days (e.g. 2026-02-30) instead of rolling over.
 * @param {unknown} value
 * @returns {Date | null}
 */
export function parseQuietReflectionTimestamp(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value !== 'string' || !value.trim()) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const day = Number(m[3]);
    const probe = new Date(0);
    probe.setFullYear(y, mo - 1, day);
    if (probe.getFullYear() !== y || probe.getMonth() !== mo - 1 || probe.getDate() !== day) {
      return null;
    }
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @param {Date | null} at
 * @param {Date} start inclusive
 * @param {Date} end exclusive
 */
export function isWithinQuietReflectionWeek(at, start, end) {
  return Boolean(at) && at.getTime() >= start.getTime() && at.getTime() < end.getTime();
}
