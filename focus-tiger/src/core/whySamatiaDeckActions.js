/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  FOCUS_DURATION_DEFAULT_MINUTES,
  FOCUS_DURATION_OPTIONS_MINUTES
} from './focusDuration.js';

/** Content pages (P1–P5). The brand cover page is extra and only shown on first auto-open. */
export const WHY_SAMATIA_DECK_PAGE_COUNT = 5;

/** Content pages plus the first-run brand cover page. */
export const WHY_SAMATIA_DECK_PAGE_COUNT_WITH_COVER = WHY_SAMATIA_DECK_PAGE_COUNT + 1;

/** Cover page: Continue becomes clickable this long after the cover appears. */
export const WHY_SAMATIA_COVER_CONTINUE_DELAY_MS = 1500;

/** @type {readonly string[]} */
export const WHY_SAMATIA_LIVE_CTA_PAGE_IDS = Object.freeze([
  'p1-direct-sit',
  'p2-breath',
  'p3-inquiry',
  'p4-confide'
]);

/**
 * @returns {number}
 */
export function resolveWhySamatiaP1SitMinutes() {
  if (FOCUS_DURATION_OPTIONS_MINUTES.includes(/** @type {5} */ (5))) {
    return 5;
  }
  return FOCUS_DURATION_DEFAULT_MINUTES;
}

/**
 * @param {number} pageIndex
 * @returns {string | null}
 */
export function whySamatiaLiveCtaIdForPage(pageIndex) {
  switch (pageIndex) {
    case 0:
      return 'p1-direct-sit';
    case 1:
      return 'p2-breath';
    case 2:
      return 'p3-inquiry';
    case 3:
      return 'p4-confide';
    default:
      return null;
  }
}