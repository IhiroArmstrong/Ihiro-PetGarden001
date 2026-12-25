/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Locale lookup for the D1–D4 flow-oriented secondary menus and optional
 * landing-surface 3–5 step guide disclosure.
 *
 * Imports the dedicated slice directly so localeSliceModules.js stays untouched
 * for zero-conflict parallel delivery, falling back to core t(key) for shared
 * keys (such as D5 journey items and Confide waiting label).
 */

import flowMenuGuideSlice from '../locales/slices/cold-start-flow-menu-guide.json' with { type: 'json' };
import { getLocale, t } from '../locales/i18n.js';

/**
 * @param {string} key
 * @param {string} [localeOverride]
 * @returns {string}
 */
export function tColdStartFlowCopy(key, localeOverride) {
  if (!key) return '';
  const locale = localeOverride || getLocale();
  const dict = flowMenuGuideSlice?.[locale];
  if (dict && typeof dict[key] === 'string') return dict[key];
  const enFallback = flowMenuGuideSlice?.en;
  if (enFallback && typeof enFallback[key] === 'string') return enFallback[key];
  return t(key);
}

/**
 * Expose raw slice dictionary for unit-test copy/parity assertions.
 */
export const COLD_START_FLOW_MENU_GUIDE_SLICE = flowMenuGuideSlice;
