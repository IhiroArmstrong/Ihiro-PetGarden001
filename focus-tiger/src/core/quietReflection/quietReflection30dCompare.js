/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K2 — read-only "about 30 days ago vs lately" awareness comparison for
 * the expanded A Quiet Reflection view (Relates to #639).
 *
 * Reuses `buildInnerMirrorMonthlyReview` twice (rolling 30 local days):
 * - lately: the 30 local days ending today
 * - earlier: the 30 local days ending 30 days ago
 * so the Inner Mirror crisis-entry exclusion stays intact, untouched.
 *
 * Output carries theme keys and window dates only: no counts, scores,
 * percentages, grades or judgmental labels. When either window has too little
 * history the result is a calm `not-enough` state. Never writes storage.
 */

import { readInnerMirrorState } from '../innerMirror/innerMirrorStore.js';
import {
  INNER_MIRROR_MONTHLY_ROLLING_DAYS,
  buildInnerMirrorMonthlyReview
} from '../innerMirror/innerMirrorMonthlyReview.js';

export const QUIET_REFLECTION_30D_THEME_LABEL_KEYS = Object.freeze({
  criticized: 'INNER_MIRROR_LABEL_CRITICIZED',
  rush: 'INNER_MIRROR_LABEL_RUSH',
  tired: 'INNER_MIRROR_LABEL_TIRED',
  avoid: 'INNER_MIRROR_LABEL_AVOID',
  unspoken: 'INNER_MIRROR_LABEL_UNSPOKEN',
  friction: 'INNER_MIRROR_LABEL_FRICTION',
  pause: 'INNER_MIRROR_LABEL_PAUSE'
});

function safeNow(now) {
  try {
    const d = now === undefined || now === null ? new Date() : now instanceof Date ? now : new Date(now);
    return Number.isFinite(d.getTime()) ? d : new Date();
  } catch {
    return new Date();
  }
}

function themeKeys(review) {
  const rows = Array.isArray(review?.topThemes) ? review.topThemes : [];
  return rows
    .map((row) => (typeof row?.key === 'string' ? row.key : ''))
    .filter((key) => Object.prototype.hasOwnProperty.call(QUIET_REFLECTION_30D_THEME_LABEL_KEYS, key));
}

function windowOf(review) {
  const w = review?.window || {};
  return {
    startDate: typeof w.startDate === 'string' ? w.startDate : '',
    endDate: typeof w.endDate === 'string' ? w.endDate : ''
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ now?: Date | number | string, state?: object }} [opts]
 *   `state` may be passed directly (tests); otherwise Inner Mirror state is read.
 */
export function buildQuietReflection30dCompare(storage, opts = {}) {
  const now = safeNow(opts.now);
  let state = opts.state;
  if (state === undefined) {
    try {
      state = readInnerMirrorState(storage);
    } catch {
      state = { entries: [], themeMarks: {} };
    }
  }
  const earlierNow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - INNER_MIRROR_MONTHLY_ROLLING_DAYS
  );

  let recent = null;
  let earlier = null;
  try {
    recent = buildInnerMirrorMonthlyReview(state, { mode: 'rolling30', now });
    earlier = buildInnerMirrorMonthlyReview(state, { mode: 'rolling30', now: earlierNow });
  } catch {
    recent = null;
    earlier = null;
  }

  const recentKeys = themeKeys(recent);
  const earlierKeys = themeKeys(earlier);
  const enough =
    recent?.kind === 'summary' &&
    earlier?.kind === 'summary' &&
    (recentKeys.length > 0 || earlierKeys.length > 0);

  const earlierSet = new Set(earlierKeys);
  const recentSet = new Set(recentKeys);

  return {
    kind: enough ? 'compare' : 'not-enough',
    earlier: {
      window: windowOf(earlier),
      themeKeys: enough ? earlierKeys : []
    },
    recent: {
      window: windowOf(recent),
      themeKeys: enough ? recentKeys : []
    },
    stayed: enough ? recentKeys.filter((k) => earlierSet.has(k)) : [],
    newlyNoticed: enough ? recentKeys.filter((k) => !earlierSet.has(k)) : [],
    quieterNow: enough ? earlierKeys.filter((k) => !recentSet.has(k)) : [],
    observation: { stance: 'observational', diagnostic: false, evaluative: false }
  };
}
