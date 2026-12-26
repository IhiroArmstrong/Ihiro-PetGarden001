/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { INNER_MIRROR_THEME_KEYS } from './innerMirrorThemeTable.js';
import { isInnerMirrorCrisis } from './innerMirrorCrisis.js';
import { INNER_MIRROR_FORBIDDEN_JUDGMENTS } from './innerMirrorWeeklyReview.js';

/** Monthly review stays template-only facts; same posture as the weekly review. */
export const INNER_MIRROR_MONTHLY_MAY_ENTER_GENERATION = true;

/** Supported windows: a natural calendar month, or the last 30 local calendar days. */
export const INNER_MIRROR_MONTHLY_WINDOW_MODES = Object.freeze(['calendar', 'rolling30']);

export const INNER_MIRROR_MONTHLY_ROLLING_DAYS = 30;

/** Default number of frequent themes returned. */
export const INNER_MIRROR_MONTHLY_TOP_N_DEFAULT = 3;

/** Fewer valid entries than this in the window reads as `not-enough` (same as weekly). */
export const INNER_MIRROR_MONTHLY_MIN_ENTRIES = 3;

const THEME_ORDER = new Map(INNER_MIRROR_THEME_KEYS.map((key, index) => [key, index]));
const VALID_THEME_KEYS = new Set(INNER_MIRROR_THEME_KEYS);

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatLocalDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Days in a 1-based month; handles leap Februaries and 30/31-day months. */
export function innerMirrorDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function validNow(now) {
  return now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
}

/**
 * Parse an entry timestamp into its local calendar day (midnight local).
 * Date-only `YYYY-MM-DD` is read as a local day (not UTC midnight).
 * Impossible calendar dates (e.g. 2025-02-29) are rejected.
 * @param {unknown} at
 * @returns {Date | null}
 */
export function innerMirrorEntryLocalDay(at) {
  if (at instanceof Date) {
    if (Number.isNaN(at.getTime())) return null;
    return new Date(at.getFullYear(), at.getMonth(), at.getDate());
  }
  if (typeof at !== 'string') return null;
  const s = at.trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(s);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > innerMirrorDaysInMonth(y, mo)) return null;
    if (m[0].length === 10) return new Date(y, mo - 1, d);
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function parseMonthKey(month) {
  if (typeof month !== 'string') return null;
  const m = /^(\d{4})-(\d{2})$/.exec(month.trim());
  if (!m) return null;
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  return { year: Number(m[1]), month: mo };
}

/**
 * Resolve the review window in local calendar days.
 * - `calendar`: the natural month `month` (`YYYY-MM`), else the local month of `now`.
 *   An invalid `month` falls back to the local month of `now`.
 * - `rolling30`: the 30 local calendar days ending on the local day of `now` (inclusive).
 * Unknown modes fall back to `calendar`.
 * @param {{ mode?: string, month?: string, now?: Date }} [opts]
 */
export function resolveInnerMirrorMonthlyWindow(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const mode = o.mode === 'rolling30' ? 'rolling30' : 'calendar';
  const now = validNow(o.now);
  let start;
  let endExclusive;
  let month = null;
  if (mode === 'rolling30') {
    endExclusive = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (INNER_MIRROR_MONTHLY_ROLLING_DAYS - 1)
    );
  } else {
    const parsed = parseMonthKey(o.month);
    const year = parsed ? parsed.year : now.getFullYear();
    const mo = parsed ? parsed.month : now.getMonth() + 1;
    start = new Date(year, mo - 1, 1);
    endExclusive = new Date(year, mo, 1);
    month = `${year}-${pad2(mo)}`;
  }
  const endInclusive = new Date(
    endExclusive.getFullYear(),
    endExclusive.getMonth(),
    endExclusive.getDate() - 1
  );
  const dayCount =
    mode === 'rolling30'
      ? INNER_MIRROR_MONTHLY_ROLLING_DAYS
      : innerMirrorDaysInMonth(start.getFullYear(), start.getMonth() + 1);
  return {
    mode,
    month,
    startDate: formatLocalDate(start),
    endDate: formatLocalDate(endInclusive),
    dayCount,
    start,
    endExclusive
  };
}

function themeIsSuppressed(mark) {
  return mark?.status === 'corrected' || mark?.status === 'void';
}

function rowIsCrisis(row) {
  if (row.crisis === true || row.semanticCrisis === true) return true;
  try {
    if (
      isInnerMirrorCrisis({
        text: typeof row.text === 'string' ? row.text : '',
        route: typeof row.route === 'string' ? row.route : undefined,
        semanticCrisis: row.semanticCrisis === true,
        locale: typeof row.locale === 'string' ? row.locale : undefined
      })
    ) {
      return true;
    }
    if (
      typeof row.replacement === 'string' &&
      row.replacement.trim() &&
      isInnerMirrorCrisis({ text: row.replacement })
    ) {
      return true;
    }
  } catch {
    // A crisis check that cannot run must not leak the row into the summary.
    return true;
  }
  return false;
}

function normalizeTopN(topN) {
  const n = Number(topN);
  if (!Number.isFinite(n) || n <= 0) return INNER_MIRROR_MONTHLY_TOP_N_DEFAULT;
  return Math.min(Math.floor(n), INNER_MIRROR_THEME_KEYS.length);
}

export function fillInnerMirrorMonthlyLine(template, { count, name, days }) {
  return String(template || '')
    .replaceAll('{count}', String(count))
    .replaceAll('{name}', String(name || ''))
    .replaceAll('{days}', String(days ?? ''));
}

/**
 * Monthly review facts. Read-only: never mutates `state`, its entries, or storage.
 * Output carries only rule-key names, counts and local dates — never source text.
 *
 * @param {{ entries?: unknown[], themeMarks?: Record<string, { status?: string }> } | unknown[] | null | undefined} state
 * @param {{
 *   mode?: 'calendar' | 'rolling30',
 *   month?: string,
 *   now?: Date,
 *   topN?: number,
 *   applyCorrectionGate?: boolean,
 *   copy?: {
 *     notEnough?: string,
 *     themeLine?: string,
 *     labels?: Record<string, string>
 *   }
 * }} [opts]
 */
export function buildInnerMirrorMonthlyReview(state, opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const applyCorrectionGate = o.applyCorrectionGate !== false;
  const copy = o.copy && typeof o.copy === 'object' ? o.copy : {};
  const labels = copy.labels && typeof copy.labels === 'object' ? copy.labels : {};
  const topN = normalizeTopN(o.topN);
  const win = resolveInnerMirrorMonthlyWindow(o);
  const window = {
    mode: win.mode,
    month: win.month,
    startDate: win.startDate,
    endDate: win.endDate,
    dayCount: win.dayCount
  };

  const entries = Array.isArray(state)
    ? state
    : state && typeof state === 'object' && Array.isArray(state.entries)
      ? state.entries
      : [];
  const themeMarks =
    !Array.isArray(state) &&
    state &&
    typeof state === 'object' &&
    state.themeMarks &&
    typeof state.themeMarks === 'object'
      ? state.themeMarks
      : {};

  const counts = Object.fromEntries(INNER_MIRROR_THEME_KEYS.map((k) => [k, 0]));
  const days = new Set();
  let entryCount = 0;
  let skippedCrisisCount = 0;
  let skippedInvalidCount = 0;

  for (const row of entries) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      skippedInvalidCount += 1;
      continue;
    }
    if (row.themeStatus === 'void') continue;
    const day = innerMirrorEntryLocalDay(row.at);
    if (!day) {
      skippedInvalidCount += 1;
      continue;
    }
    if (day < win.start || day >= win.endExclusive) continue;
    if (rowIsCrisis(row)) {
      skippedCrisisCount += 1;
      continue;
    }
    entryCount += 1;
    days.add(formatLocalDate(day));
    const seen = new Set();
    for (const key of Array.isArray(row.themes) ? row.themes : []) {
      if (typeof key !== 'string' || seen.has(key) || !VALID_THEME_KEYS.has(key)) continue;
      seen.add(key);
      counts[key] += 1;
    }
  }

  const ranked = INNER_MIRROR_THEME_KEYS.filter((key) => {
    if ((counts[key] || 0) < 1) return false;
    if (applyCorrectionGate && themeIsSuppressed(themeMarks[key])) return false;
    return true;
  })
    .map((key) => ({ key, count: counts[key] }))
    .sort((a, b) => b.count - a.count || THEME_ORDER.get(a.key) - THEME_ORDER.get(b.key));

  const topThemes = ranked.slice(0, topN).map((row) => ({
    key: row.key,
    count: row.count,
    name:
      typeof labels[row.key] === 'string' && labels[row.key] ? labels[row.key] : row.key
  }));

  const activeDates = [...days].sort();
  const activeDays = activeDates.length;
  const kind = entryCount < INNER_MIRROR_MONTHLY_MIN_ENTRIES ? 'not-enough' : 'summary';
  const lines =
    kind === 'not-enough'
      ? [String(copy.notEnough || '')]
      : topThemes.map((row) =>
          fillInnerMirrorMonthlyLine(copy.themeLine, {
            count: row.count,
            name: row.name,
            days: activeDays
          })
        );

  return {
    kind,
    window,
    entryCount,
    activeDays,
    activeDates,
    topThemes,
    lines,
    observation: { stance: 'observational', diagnostic: false, evaluative: false },
    facts: {
      entryCount,
      activeDays,
      skippedCrisisCount,
      skippedInvalidCount,
      keys: topThemes.map((row) => ({ key: row.key, count: row.count }))
    }
  };
}

export function monthlyReviewOutputText(review) {
  if (!review || typeof review !== 'object') return '';
  const lines = Array.isArray(review.lines) ? review.lines : [];
  const names = Array.isArray(review.topThemes)
    ? review.topThemes.map((row) => String(row?.name || ''))
    : [];
  return [...lines, ...names].join('\n');
}

export function monthlyReviewContainsForbiddenJudgment(review) {
  let hay = monthlyReviewOutputText(review).toLowerCase();
  try {
    hay += '\n' + JSON.stringify(review ?? null).toLowerCase();
  } catch {
    // ignore unserializable review
  }
  return INNER_MIRROR_FORBIDDEN_JUDGMENTS.some((phrase) =>
    hay.includes(String(phrase).toLowerCase())
  );
}

export function monthlyReviewLeaksSourceText(review, texts) {
  let hay = monthlyReviewOutputText(review);
  try {
    hay += '\n' + JSON.stringify(review ?? null);
  } catch {
    // ignore
  }
  return (Array.isArray(texts) ? texts : []).some((text) => {
    const t = String(text || '').trim();
    return t.length > 0 && hay.includes(t);
  });
}

