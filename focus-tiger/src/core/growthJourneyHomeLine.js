/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home-row copy and fill for the companion-rhythm line.
 * Labels describe sitting time together. They are not Your Focus stages.
 */

import {
  COMPANION_RHYTHM_MILESTONE_1_MINUTES,
  COMPANION_RHYTHM_MILESTONE_2_MINUTES,
  COMPANION_RHYTHM_MILESTONE_3_MINUTES,
  COMPANION_RHYTHM_MILESTONE_4_MINUTES,
  COMPANION_RHYTHM_MILESTONES,
  companionRhythmMilestoneForMinutes,
  companionRhythmMilestoneFromStageFloor,
  laterCompanionRhythmMilestone,
  normalizeCompanionRhythmMilestone
} from './growthJourneyStage.js';

/**
 * Non-finite minutes (Infinity / NaN) or values whose coercion throws
 * (Symbol, throwing valueOf) read as 0 instead of pinning Long companion
 * or crashing the home line paint.
 * @param {unknown} minutes
 * @returns {unknown}
 */
function finiteMinutesOrZero(minutes) {
  let n;
  try {
    n = Number(minutes);
  } catch {
    return 0;
  }
  return Number.isFinite(n) ? n : 0;
}

const MILESTONE_START_MINUTES = Object.freeze({
  first_steps: COMPANION_RHYTHM_MILESTONE_1_MINUTES,
  settling_in: COMPANION_RHYTHM_MILESTONE_2_MINUTES,
  regular_pace: COMPANION_RHYTHM_MILESTONE_3_MINUTES,
  long_companion: COMPANION_RHYTHM_MILESTONE_4_MINUTES
});

/**
 * 0 before the first mark, 1 at Long companion. A higher furthest mark pins
 * the fill at that mark's start. Four labels sit at 0, 1/3, 2/3, 1.
 * @param {unknown} minutes
 * @param {unknown} [furthest]
 * @returns {number}
 */
export function companionRhythmTrackPosition(minutes, furthest) {
  const n = Math.max(0, Number(finiteMinutesOrZero(minutes)) || 0);
  const computed = companionRhythmMilestoneForMinutes(n);
  const shown = laterCompanionRhythmMilestone(computed, furthest);
  const segments = COMPANION_RHYTHM_MILESTONES.length - 1;
  if (!shown) {
    return Math.min(
      1 / COMPANION_RHYTHM_MILESTONES.length,
      (n / COMPANION_RHYTHM_MILESTONE_1_MINUTES) *
        (1 / COMPANION_RHYTHM_MILESTONES.length)
    );
  }
  const shownIndex = COMPANION_RHYTHM_MILESTONES.indexOf(shown);
  const computedIndex = computed
    ? COMPANION_RHYTHM_MILESTONES.indexOf(computed)
    : -1;
  if (shownIndex > computedIndex) {
    return shownIndex / segments;
  }
  if (shown === 'long_companion') return 1;
  const start = MILESTONE_START_MINUTES[shown];
  const nextId = COMPANION_RHYTHM_MILESTONES[shownIndex + 1];
  const end = MILESTONE_START_MINUTES[nextId];
  const span = end - start;
  const t = span <= 0 ? 0 : Math.min(1, Math.max(0, (n - start) / span));
  return (shownIndex + t) / segments;
}

/**
 * @param {unknown} floorOrMilestone
 * @returns {string | null}
 */
export function resolveCompanionRhythmMark(floorOrMilestone) {
  return (
    normalizeCompanionRhythmMilestone(floorOrMilestone) ||
    companionRhythmMilestoneFromStageFloor(floorOrMilestone)
  );
}

/**
 * @param {unknown} id
 * @returns {string}
 */
export function companionRhythmLabelKey(id) {
  return `COMPANION_RHYTHM_LABEL_${String(id || '').toUpperCase()}`;
}

/**
 * @param {unknown} minutes
 * @param {unknown} floor
 * @param {(key: string) => string} translate
 * @returns {{
 *   milestone: string | null,
 *   text: string,
 *   cardSentence: string,
 *   position: number
 * }}
 */
export function growthJourneyHomeLineModel(minutes, floor, translate) {
  const safeMinutes = finiteMinutesOrZero(minutes);
  const furthest = resolveCompanionRhythmMark(floor);
  const fromMinutes = companionRhythmMilestoneForMinutes(safeMinutes);
  const milestone = laterCompanionRhythmMilestone(fromMinutes, furthest);
  const text = milestone ? translate(companionRhythmLabelKey(milestone)) : '';
  return {
    milestone,
    text,
    cardSentence: text,
    position: companionRhythmTrackPosition(safeMinutes, furthest)
  };
}

/**
 * @param {(key: string) => string} translate
 * @returns {{ id: string, label: string }[]}
 */
export function companionRhythmStripLabels(translate) {
  return COMPANION_RHYTHM_MILESTONES.map((id) => ({
    id,
    label: translate(companionRhythmLabelKey(id))
  }));
}

/**
 * @param {{
 *   journeyRow: HTMLElement,
 *   journeyText: HTMLElement,
 *   journeyDot: HTMLElement
 * }} els
 * @param {unknown} minutes
 * @param {unknown} floor
 * @param {(key: string) => string} translate
 */
export function paintGrowthJourneyHomeLine(els, minutes, floor, translate) {
  const line = growthJourneyHomeLineModel(minutes, floor, translate);
  els.journeyText.textContent = line.text;
  els.journeyDot.style.left = `${line.position * 100}%`;
}
