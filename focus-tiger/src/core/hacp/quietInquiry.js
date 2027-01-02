/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A · Quiet Inquiry.
 *
 * Four secular quiet themes. Each pairs one real Quiet Wisdom line (a stable
 * id from the daily wisdom pool, content/daily-wisdom) with one reflection
 * question the user can carry into a quiet sit. No scoring, no progress.
 */

import { findDailyWisdomEntry } from '../../content/daily-wisdom/index.js';
import { hacpText, normalizeHacpLocale } from './hacpExperiencesCopy.js';

export const QUIET_INQUIRY_THEMES = Object.freeze([
  Object.freeze({
    id: 'slowing-down',
    labelKey: 'T167_K2A_QI_THEME_SLOWING_DOWN',
    questionKey: 'T167_K2A_QI_Q_SLOWING_DOWN',
    cardId: 'one-breath-return',
    cardTextKey: 'T167_K2A_QI_CARD_ONE_BREATH_RETURN'
  }),
  Object.freeze({
    id: 'letting-go',
    labelKey: 'T167_K2A_QI_THEME_LETTING_GO',
    questionKey: 'T167_K2A_QI_Q_LETTING_GO',
    cardId: 'cling-to-nothing',
    cardTextKey: 'T167_K2A_QI_CARD_CLING_TO_NOTHING'
  }),
  Object.freeze({
    id: 'meeting-uncertainty',
    labelKey: 'T167_K2A_QI_THEME_MEETING_UNCERTAINTY',
    questionKey: 'T167_K2A_QI_Q_MEETING_UNCERTAINTY',
    cardId: 'watch-without-chase',
    cardTextKey: 'T167_K2A_QI_CARD_WATCH_WITHOUT_CHASE'
  }),
  Object.freeze({
    id: 'presence-in-work',
    labelKey: 'T167_K2A_QI_THEME_PRESENCE_IN_WORK',
    questionKey: 'T167_K2A_QI_Q_PRESENCE_IN_WORK',
    cardId: 'catch-this-moment',
    cardTextKey: 'T167_K2A_QI_CARD_CATCH_THIS_MOMENT'
  })
]);

export const QUIET_INQUIRY_DEFAULT_THEME = 'slowing-down';

/** Event other surfaces may listen to when a question is carried into a sit. */
export const QUIET_INQUIRY_SIT_EVENT = 'ft:quiet-inquiry-sit';

export function isQuietInquiryTheme(id) {
  return QUIET_INQUIRY_THEMES.some((t) => t.id === id);
}

/**
 * Localized view of one theme.
 * @param {string} themeId
 * @param {unknown} [locale]
 */
export function resolveQuietInquiryTheme(themeId, locale = 'en') {
  const loc = normalizeHacpLocale(locale);
  const theme = QUIET_INQUIRY_THEMES.find((t) => t.id === themeId) || QUIET_INQUIRY_THEMES[0];
  const poolLocale = loc === 'ja' ? 'ja' : 'en';
  const entry = findDailyWisdomEntry(theme.cardId, poolLocale);
  const cardText = loc === 'zh' || !entry?.text ? hacpText(theme.cardTextKey, loc) : entry.text;
  return {
    id: theme.id,
    label: hacpText(theme.labelKey, loc),
    question: hacpText(theme.questionKey, loc),
    cardId: theme.cardId,
    cardText,
    locale: loc
  };
}

/** All four themes, localized, in display order. */
export function listQuietInquiryThemes(locale = 'en') {
  return QUIET_INQUIRY_THEMES.map((t) => resolveQuietInquiryTheme(t.id, locale));
}
