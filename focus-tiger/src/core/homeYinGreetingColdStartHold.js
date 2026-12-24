/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * PO Armstrong 2026-12-21: on first cold start the home Yin greeting banner
 * appeared for ~0.3 s and was then covered by the Why Samatia deck / Five
 * moments compass first cards, and never came back (its daily "shown" marker
 * was already written). While a cold-start first card is on screen, or is
 * still due to appear on this page load, the greeting banner must wait: not
 * shown, not spoken, not marked shown. Users who already saw the cold-start
 * cards keep the current behaviour.
 *
 * Read-only: never writes storage.
 */

import {
  hasSeenColdStartGoalCard,
  COLD_START_GOAL_SEEN_KEY
} from './coldStartGoalGate.js';
import {
  hasSeenFiveMomentsCompass,
  FIVE_MOMENTS_COMPASS_SEEN_KEY
} from './fiveMomentsCompassGate.js';

export { COLD_START_GOAL_SEEN_KEY, FIVE_MOMENTS_COMPASS_SEEN_KEY };

/** First-card roots that cover the home greeting on cold start. */
export const COLD_START_FIRST_CARD_IDS = Object.freeze([
  'cold-start-opening-stage',
  'why-samatia-deck-card',
  'five-moments-compass',
  'cold-start-goal-card',
  'flower-blow-welcome-bubble'
]);

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isPainted(el) {
  if (!el || el.hidden) return false;
  if (el.getAttribute?.('aria-hidden') === 'true') return false;
  if (el.style?.visibility === 'hidden') return false;
  // Deck / compass / goal card fade out before `hidden` is set; they carry
  // `is-visible` only while open.
  if (el.id !== 'flower-blow-welcome-bubble' && !el.classList?.contains('is-visible')) {
    return false;
  }
  return true;
}

/** @param {Document | null | undefined} [doc] */
export function isColdStartFirstCardVisible(doc = globalThis.document) {
  try {
    if (!doc?.getElementById) return false;
    return COLD_START_FIRST_CARD_IDS.some((id) => isPainted(doc.getElementById(id)));
  } catch {
    return false;
  }
}

/**
 * Cold-start first cards not yet seen, so they are still due on this load.
 * @param {Storage | null | undefined} [storage]
 */
export function hasPendingColdStartFirstCard(storage = defaultStorage()) {
  try {
    if (!storage) return false;
    return (
      !hasSeenColdStartGoalCard(storage) || !hasSeenFiveMomentsCompass(storage)
    );
  } catch {
    return false;
  }
}

/**
 * @param {{ doc?: Document | null, storage?: Storage | null }} [opts]
 */
export function shouldHoldHomeYinGreetingForColdStart(opts = {}) {
  const doc = opts.doc === undefined ? globalThis.document : opts.doc;
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage;
  return isColdStartFirstCardVisible(doc) || hasPendingColdStartFirstCard(storage);
}
