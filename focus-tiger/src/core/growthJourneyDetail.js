/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Read-only Growth Journey detail.
 * Upper block: Your Focus (user-chosen). Lower track: companion-rhythm marks.
 * Facts are lifetime minutes plus a rhythm of stored practice dates.
 */

import {
  companionRhythmStripLabels,
  growthJourneyHomeLineModel
} from './growthJourneyHomeLine.js';
import {
  GROWTH_JOURNEY_STAGES,
  normalizeFocusStage
} from './growthJourneyStage.js';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @param {string} dateKey
 * @returns {number}
 */
function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_KEY_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function dateUtcMs(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function extractValidSortedDateKeys(dates) {
  if (!dates || typeof dates[Symbol.iterator] !== 'function') return [];
  return [
    ...new Set([...dates].filter((value) => isValidDateKey(value)))
  ].sort();
}

/**
 * @param {string} earlier
 * @param {string} later
 * @returns {number}
 */
export function growthJourneyDateGapDays(earlier, later) {
  if (!isValidDateKey(earlier) || !isValidDateKey(later)) return Number.NaN;
  return Math.round((dateUtcMs(later) - dateUtcMs(earlier)) / 86400000);
}

/**
 * Practiced dates only, oldest first. A calendar gap becomes one paused mark,
 * and the next practice is marked returned.
 * @param {Iterable<unknown>} dates
 * @returns {{ kind: 'practiced' | 'paused' | 'returned', date?: string }[]}
 */
export function growthJourneyRhythmMarks(dates) {
  const keys = extractValidSortedDateKeys(dates);
  /** @type {{ kind: 'practiced' | 'paused' | 'returned', date?: string }[]} */
  const marks = [];
  for (let i = 0; i < keys.length; i += 1) {
    const date = keys[i];
    if (i > 0 && growthJourneyDateGapDays(keys[i - 1], date) > 1) {
      marks.push({ kind: 'paused' });
      marks.push({ kind: 'returned', date });
      continue;
    }
    marks.push({ kind: 'practiced', date });
  }
  return marks;
}

/**
 * Calendar day key for the current gap-return visit (anti-shame welcome line).
 * Uses the same gap rule as {@link growthJourneyRhythmMarks} paused → returned.
 * @param {string} todayKey local YYYY-MM-DD
 * @param {Iterable<unknown>} practiceDates
 * @returns {string | null} visit id to store after showing once
 */
export function growthJourneyReturnVisitDayKey(todayKey, practiceDates) {
  if (!isValidDateKey(todayKey)) return null;
  const keys = extractValidSortedDateKeys(practiceDates);
  if (keys.length === 0) return null;

  const last = keys[keys.length - 1];
  if (todayKey === last) {
    if (keys.length < 2) return null;
    const prev = keys[keys.length - 2];
    return growthJourneyDateGapDays(prev, last) > 1 ? last : null;
  }
  if (todayKey > last) {
    return growthJourneyDateGapDays(last, todayKey) > 1 ? todayKey : null;
  }
  return null;
}

/**
 * @param {unknown} minutes
 * @param {(key: string) => string} translate
 * @returns {string}
 */
export function growthJourneyLifetimeText(minutes, translate) {
  const raw = Number(minutes);
  const total = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours <= 0) {
    const key =
      mins === 1
        ? 'GROWTH_JOURNEY_LIFETIME_MINUTES_ONE'
        : 'GROWTH_JOURNEY_LIFETIME_MINUTES';
    return translate(key).replaceAll('{minutes}', String(mins));
  }
  return translate('GROWTH_JOURNEY_LIFETIME_HOURS')
    .replaceAll('{hours}', String(hours))
    .replaceAll('{minutes}', String(mins));
}

/**
 * @param {object} input
 * @param {unknown} input.eligibleMinutes
 * @param {unknown} input.lifetimeMinutes
 * @param {unknown} [input.floor]
 * @param {unknown} [input.focusStage]
 * @param {Iterable<unknown>} [input.practiceDates]
 * @param {(key: string) => string} input.translate
 */
export function growthJourneyDetailModel({
  eligibleMinutes,
  lifetimeMinutes,
  floor = null,
  focusStage = null,
  practiceDates = [],
  translate
} = {}) {
  const rawEligible = Number(eligibleMinutes);
  const safeEligibleMinutes =
    Number.isFinite(rawEligible) && rawEligible > 0 ? rawEligible : 0;
  const line = growthJourneyHomeLineModel(safeEligibleMinutes, floor, translate);
  const focus = normalizeFocusStage(focusStage);
  return {
    focusStage: focus,
    milestone: line.milestone,
    position: line.position,
    here: translate('GROWTH_JOURNEY_DETAIL_HERE'),
    notALevel: translate('GROWTH_JOURNEY_NOT_A_LEVEL'),
    nextStep: '',
    stages: companionRhythmStripLabels(translate),
    focusStages: GROWTH_JOURNEY_STAGES.map((id) => ({
      id,
      label: translate(`GROWTH_JOURNEY_FOCUS_TITLE_${id.toUpperCase()}`),
      subtitle: translate(`GROWTH_JOURNEY_FOCUS_SUB_${id.toUpperCase()}`),
      blurb: translate(`GROWTH_JOURNEY_FOCUS_BLURB_${id.toUpperCase()}`)
    })),
    lifetimeText: growthJourneyLifetimeText(lifetimeMinutes, translate),
    rhythm: growthJourneyRhythmMarks(practiceDates)
  };
}
