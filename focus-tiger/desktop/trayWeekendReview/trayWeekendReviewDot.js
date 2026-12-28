/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T138-K2 — subtle menu-bar tray weekend review dot (reserved interface for T136).
 *
 * On Saturday / Sunday (local time), while no quiet weekly review has been
 * recorded for the current ISO week (Monday-start, `YYYY-Www`, same key as
 * T136 quiet reflection), the tray shows a tiny "•" next to its title and a
 * gentle tooltip line. It never calls `Notification`, never opens a popup or
 * modal, and never changes the tray menu.
 *
 * State lives in memory only (no new localStorage key). T136 can tell the main
 * process a review was recorded through `markWeeklyReviewSeen` /
 * `setWeekendReviewState` (IPC `desktop:tray-weekend-review-set`).
 */

export const TRAY_WEEKEND_REVIEW_SET_CHANNEL = 'desktop:tray-weekend-review-set';
export const WEEKEND_REVIEW_DOT = '•';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_KEY_RE = /^\d{4}-W\d{2}$/;

export const WEEKEND_REVIEW_TOOLTIP = Object.freeze({
  en: 'A quiet moment to look back on your week',
  ja: '今週を静かに振り返るひととき',
  zh: '周末安静回看这一周'
});

/**
 * @param {unknown} now
 * @returns {Date}
 */
function toDate(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now;
  if (typeof now === 'number' || typeof now === 'string') {
    const d = new Date(now);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/**
 * ISO-8601 week key of the local week (Monday start) containing `now`.
 * @param {Date | number | string} [now]
 * @returns {string}
 */
export function localIsoWeekKey(now) {
  const d = toDate(now);
  const offset = (d.getDay() + 6) % 7;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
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
 * @param {string} [locale]
 * @returns {string}
 */
export function weekendReviewTooltip(locale = '') {
  const tag = String(locale || '').toLowerCase();
  if (tag.startsWith('ja')) return WEEKEND_REVIEW_TOOLTIP.ja;
  if (tag.startsWith('zh')) return WEEKEND_REVIEW_TOOLTIP.zh;
  return WEEKEND_REVIEW_TOOLTIP.en;
}

/**
 * Pure decision: show the dot only on a local Saturday/Sunday when this
 * ISO week has no recorded quiet review.
 *
 * @param {object} [input]
 * @param {Date | number | string} [input.now]
 * @param {string} [input.lastReviewWeekKey]
 * @param {boolean} [input.hasReviewedThisWeek]
 * @param {string} [input.locale]
 * @returns {{ showDot: boolean, tooltip: string, weekKey: string, weekend: boolean }}
 */
export function computeWeekendReviewTrayState(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const now = toDate(src.now);
  const day = now.getDay();
  const weekend = day === 6 || day === 0;
  const weekKey = localIsoWeekKey(now);
  const reviewed =
    src.hasReviewedThisWeek === true ||
    (typeof src.lastReviewWeekKey === 'string' && src.lastReviewWeekKey === weekKey);
  const showDot = weekend && !reviewed;
  return {
    showDot,
    tooltip: showDot ? weekendReviewTooltip(src.locale) : '',
    weekKey,
    weekend
  };
}

/**
 * In-memory runtime + setter interface reserved for T136.
 * @param {{ now?: () => Date, onChange?: () => void }} [deps]
 */
export function createTrayWeekendReviewDot(deps = {}) {
  let lastReviewWeekKey = '';
  let reviewedWeekKey = '';

  const nowDate = () => toDate(typeof deps.now === 'function' ? deps.now() : undefined);

  const runtime = {
    compute(locale = '') {
      const now = nowDate();
      const weekKey = localIsoWeekKey(now);
      return computeWeekendReviewTrayState({
        now,
        lastReviewWeekKey,
        hasReviewedThisWeek: reviewedWeekKey === weekKey,
        locale
      });
    },
    /** Record that the quiet weekly review was seen (defaults to the current week). */
    markWeeklyReviewSeen(weekKey) {
      const key =
        typeof weekKey === 'string' && WEEK_KEY_RE.test(weekKey)
          ? weekKey
          : localIsoWeekKey(nowDate());
      lastReviewWeekKey = key;
      reviewedWeekKey = key;
      deps.onChange?.();
      return runtime.snapshot();
    },
    /**
     * T136 setter. Accepts:
     * - `{ lastReviewWeekKey }` — week key of the latest recorded review
     * - `{ hasReviewedThisWeek: boolean }` — flag for the current week
     * - `{ reviewed: boolean, weekKey? }`
     * @param {object} payload
     */
    setWeekendReviewState(payload) {
      const p = payload && typeof payload === 'object' ? payload : {};
      const current = localIsoWeekKey(nowDate());
      if (typeof p.lastReviewWeekKey === 'string') {
        lastReviewWeekKey = WEEK_KEY_RE.test(p.lastReviewWeekKey) ? p.lastReviewWeekKey : '';
      }
      if (typeof p.hasReviewedThisWeek === 'boolean') {
        reviewedWeekKey = p.hasReviewedThisWeek ? current : '';
      }
      if (typeof p.reviewed === 'boolean') {
        const key =
          typeof p.weekKey === 'string' && WEEK_KEY_RE.test(p.weekKey) ? p.weekKey : current;
        if (p.reviewed) {
          lastReviewWeekKey = key;
          reviewedWeekKey = key;
        } else if (lastReviewWeekKey === key) {
          lastReviewWeekKey = '';
          if (reviewedWeekKey === key) reviewedWeekKey = '';
        }
      }
      deps.onChange?.();
      return runtime.snapshot();
    },
    snapshot() {
      return { lastReviewWeekKey, reviewedWeekKey, ...runtime.compute('') };
    },
    /**
     * Decorate the existing tray presentation with the dot + tooltip line.
     * Returns the input unchanged when the dot is off.
     */
    decorate(presentation, locale = '') {
      const base = presentation && typeof presentation === 'object' ? presentation : {};
      const state = runtime.compute(locale);
      if (!state.showDot) return { ...base, weekendReviewDot: false };
      const trayTitle = typeof base['title'] === 'string' ? base.title.trim() : '';
      const tooltip = typeof base['tooltip'] === 'string' ? base.tooltip.trim() : '';
      return {
        ...base,
        title: trayTitle ? `${trayTitle} ${WEEKEND_REVIEW_DOT}` : WEEKEND_REVIEW_DOT,
        tooltip: tooltip ? `${tooltip} · ${state.tooltip}` : state.tooltip,
        weekendReviewDot: true
      };
    }
  };
  return runtime;
}

/**
 * Register the T136 setter channel. Never triggers a notification.
 * @param {{ ipcMain: { handle: Function }, runtime: ReturnType<typeof createTrayWeekendReviewDot> }} deps
 */
export function attachTrayWeekendReviewIpc(deps) {
  const ipcMain = deps?.ipcMain;
  if (!ipcMain || typeof ipcMain.handle !== 'function' || !deps.runtime) return null;
  ipcMain.handle(TRAY_WEEKEND_REVIEW_SET_CHANNEL, (_event, payload) => ({
    ok: true,
    ...deps.runtime.setWeekendReviewState(payload)
  }));
  return deps.runtime;
}
