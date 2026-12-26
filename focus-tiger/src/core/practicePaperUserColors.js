/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T28 — Practice Paper user self-rating color marks (read-only T52).
 *
 * Maps the end-of-practice self-rating (ease / restless / tired, 顺 / 乱 / 倦)
 * that T65 already reads for the rolling 7-day block onto gentle product
 * tones: warm beige / misty blue / pale ochre. Days without an end check-in,
 * and imported rows without one of the three states, stay a neutral empty dot.
 * No score, no new ledger, no traffic-light health colors.
 */

import { installPracticePaperCheckInRhythmLegend } from './practicePaperCheckInRhythmLegend.js';

/** @typedef {'ease' | 'restless' | 'tired'} AwakenCheckInLabel */
/** @typedef {'warm-beige' | 'misty-blue' | 'pale-ochre' | 'neutral'} PracticePaperUserColorTone */

export const PRACTICE_PAPER_USER_COLOR_NEUTRAL = 'neutral';

/** Tone names (not clinical labels) for each T52 end self-rating. */
export const PRACTICE_PAPER_USER_COLOR_TONES = Object.freeze({
  ease: 'warm-beige',
  restless: 'misty-blue',
  tired: 'pale-ochre'
});

/**
 * Gentle product palette. Deliberately muted paper tones, never a
 * red / yellow / green health-check set.
 */
export const PRACTICE_PAPER_USER_COLOR_PALETTE = Object.freeze({
  'warm-beige': '#e8d3b0',
  'misty-blue': '#b9c6d3',
  'pale-ochre': '#d9b98a',
  neutral: 'transparent'
});

/**
 * @param {unknown} label T52 end self-rating, or null/undefined for no check-in
 * @returns {PracticePaperUserColorTone}
 */
export function practicePaperUserColorTone(label) {
  if (label === 'ease' || label === 'restless' || label === 'tired') {
    return PRACTICE_PAPER_USER_COLOR_TONES[label];
  }
  return PRACTICE_PAPER_USER_COLOR_NEUTRAL;
}

/**
 * Decorate the T65 rolling 7-day slots with a read-only color tone.
 * Returns null when the T65 block itself is absent (empty window stays hidden).
 *
 * @param {null | undefined | { slots?: { dateKey: string, label: unknown }[] }} block
 * @returns {null | { slots: { dateKey: string, label: AwakenCheckInLabel | null, tone: PracticePaperUserColorTone }[] }}
 */
export function withPracticePaperUserColors(block) {
  if (!block || !Array.isArray(block.slots)) return null;
  const slots = block.slots.map((slot) => {
    const label =
      slot && (slot.label === 'ease' || slot.label === 'restless' || slot.label === 'tired')
        ? slot.label
        : null;
    return {
      dateKey: slot && typeof slot.dateKey === 'string' ? slot.dateKey : '',
      label,
      tone: practicePaperUserColorTone(label)
    };
  });
  return { slots };
}

// P1 label-overlap fix: decorate the rendered 7-day dots (remove per-dot word
// labels, add dot aria-label/title, append a wrapping 3-item legend).
// No-op without a DOM, so node unit tests are unaffected.
installPracticePaperCheckInRhythmLegend();
