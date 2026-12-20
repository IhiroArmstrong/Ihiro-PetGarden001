/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * D5 SSOT shared by the cold-start orientation card D5 menu (#2301) and the
 * Home v2 bottom journey-strip D5 menu (#2304).
 *
 * Armstrong 2026-12-20:
 * - Both D5 menus show the same four items (journey-strip order and copy).
 * - Both unlock on >= 3 completed practices OR >= 3 practice days.
 */

export const D5_JOURNEY_MIN_COMPLETED_PRACTICES = 3;
export const D5_JOURNEY_MIN_PRACTICE_DAYS = 3;

/** Four D5 menu items in display order. `id` is the journey-strip item id. */
export const D5_JOURNEY_MENU_ITEMS = Object.freeze([
  Object.freeze({ id: 'explain', labelKey: 'JOURNEY_MENU_ITEM_EXPLAIN' }),
  Object.freeze({ id: 'lotus', labelKey: 'JOURNEY_MENU_ITEM_LOTUS' }),
  Object.freeze({ id: 'honesty', labelKey: 'JOURNEY_MENU_ITEM_HONESTY' }),
  Object.freeze({ id: 'paper', labelKey: 'JOURNEY_MENU_ITEM_PAPER' })
]);

/** Prefix for orientation-card secondary ids (e.g. `d5-journey-explain`). */
export const D5_ORIENTATION_ITEM_PREFIX = 'd5-journey-';

/**
 * @param {string} journeyItemId
 * @returns {string}
 */
export function d5OrientationItemId(journeyItemId) {
  return `${D5_ORIENTATION_ITEM_PREFIX}${journeyItemId}`;
}

/**
 * Map an orientation-card secondary id back to the journey-strip item id.
 * @param {unknown} itemId
 * @returns {string | null}
 */
export function d5JourneyItemIdFromOrientationId(itemId) {
  if (typeof itemId !== 'string' || !itemId.startsWith(D5_ORIENTATION_ITEM_PREFIX)) {
    return null;
  }
  const id = itemId.slice(D5_ORIENTATION_ITEM_PREFIX.length);
  return D5_JOURNEY_MENU_ITEMS.some((row) => row.id === id) ? id : null;
}

function count(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}

/**
 * D5 unlock (OR semantics): >= 3 completed practices OR >= 3 practice days.
 * Accepts both naming conventions used by the two surfaces.
 *
 * @param {{
 *   completedSessions?: unknown,
 *   completedPracticeCount?: unknown,
 *   practiceDays?: unknown,
 *   distinctPracticeDays?: unknown
 * }} [counts]
 * @returns {boolean}
 */
export function isD5JourneyUnlocked(counts = {}) {
  const c = counts && typeof counts === 'object' ? counts : {};
  const completed = count(c.completedSessions ?? c.completedPracticeCount);
  const days = count(c.practiceDays ?? c.distinctPracticeDays);
  return (
    completed >= D5_JOURNEY_MIN_COMPLETED_PRACTICES ||
    days >= D5_JOURNEY_MIN_PRACTICE_DAYS
  );
}
