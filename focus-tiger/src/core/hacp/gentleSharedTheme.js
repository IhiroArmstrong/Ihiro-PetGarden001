/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A · Gentle Shared Theme.
 *
 * An optional weekly theme shown inside The Quiet Circle. Deterministic ISO
 * week rotation, display only: no check-in, no streak, no points. The user may
 * collapse it for the current week; it can be expanded again, and a new week
 * starts expanded.
 */

import { hacpText, normalizeHacpLocale } from './hacpExperiencesCopy.js';
import {
  readHacpQuietExperiencesState,
  writeHacpQuietExperiencesState
} from './hacpQuietExperiencesStore.js';

export const GENTLE_SHARED_THEME_IDS = Object.freeze(
  Array.from({ length: 8 }, (_, i) => 'gst-' + String(i + 1).padStart(2, '0'))
);

/** ISO-8601 week key (YYYY-Www) from local date parts. */
export function isoWeekKey(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((t.getTime() - yearStart) / 86400000 + 1) / 7);
  return t.getUTCFullYear() + '-W' + String(week).padStart(2, '0');
}

/** Sequential week index so consecutive weeks step through the pool. */
export function isoWeekIndex(weekKey) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(weekKey || ''));
  if (!m) return 0;
  return Number(m[1]) * 53 + Number(m[2]);
}

export function gentleSharedThemeIdForWeek(weekKey) {
  const n = GENTLE_SHARED_THEME_IDS.length;
  const idx = ((isoWeekIndex(weekKey) % n) + n) % n;
  return GENTLE_SHARED_THEME_IDS[idx];
}

/**
 * @param {{ date?: Date, locale?: unknown, storage?: any }} [opts]
 */
export function resolveGentleSharedTheme(opts = {}) {
  const week = isoWeekKey(opts.date ?? new Date());
  const id = gentleSharedThemeIdForWeek(week);
  const loc = normalizeHacpLocale(opts.locale);
  const n = id.slice(4);
  const state = readHacpQuietExperiencesState(opts.storage);
  const collapsed = state.sharedThemeCollapsedWeek === week;
  return {
    week,
    id,
    title: hacpText('T167_K2A_GST_T' + n + '_TITLE', loc),
    line: hacpText('T167_K2A_GST_T' + n + '_LINE', loc),
    collapsed,
    locale: loc
  };
}

/** Collapse (true) or re-expand (false) this week's strip. */
export function setGentleSharedThemeCollapsed(collapsed, opts = {}) {
  const week = isoWeekKey(opts.date ?? new Date());
  writeHacpQuietExperiencesState(
    { sharedThemeCollapsedWeek: collapsed ? week : '' },
    opts.storage
  );
  return Boolean(collapsed);
}
