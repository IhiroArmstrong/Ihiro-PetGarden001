/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local calendar day key for Focus Circle was-here-today (YYYY-MM-DD).
 */

/**
 * @returns {string}
 */
export function getViewerTimeZone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof tz === 'string' && tz ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * @param {number} [ms]
 * @param {string} [timeZone]
 * @returns {string}
 */
export function toLocalDayKey(ms = Date.now(), timeZone = getViewerTimeZone()) {
  let date;
  try {
    date = new Date(ms);
  } catch {
    date = new Date(NaN);
  }
  // Non-finite / unparsable / out-of-range timestamps must not throw RangeError
  // into Focus Circle presence / was-here flows: fall back to "now".
  if (!Number.isFinite(date.getTime())) date = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fall through
  }
  return date.toISOString().slice(0, 10);
}
