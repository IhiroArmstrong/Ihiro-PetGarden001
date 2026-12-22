/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Buy Yin a Tea gift picture copy, per locale.
 *
 * The gift data lives in artEditionCatalog.js (TEA_GIFT_ART) with only
 * English and Chinese text. Japanese lives here so the Tip Jar card can show
 * Japanese without changing that catalog. en / zh keep reading TEA_GIFT_ART.
 */

import { TEA_GIFT_ART } from './artEditionCatalog.js';

/** Japanese copy for the tea gift picture (gold duck yi). */
export const TEA_GIFT_ART_JA = Object.freeze({
  captionJa: 'お茶とともに残した一枚',
  nameJa: '金の鴨形の匜（い）',
  storyJa:
    '鴨の頭をした注ぎ口のある器。お茶とともにあり、販売中のどの組にも入りません。'
});

/**
 * @param {string} locale
 * @returns {boolean}
 */
export function isJapaneseLocale(locale) {
  return String(locale ?? '')
    .toLowerCase()
    .split(/[-_]/)[0] === 'ja';
}

/**
 * Caption, name and story of the tea gift picture for the given locale.
 * zh → Chinese, ja / ja-* → Japanese, everything else → English (as before).
 * @param {string} locale
 * @returns {{ caption: string, name: string, story: string }}
 */
export function resolveTeaGiftArtCopy(locale) {
  if (locale === 'zh') {
    return {
      caption: TEA_GIFT_ART.captionZh,
      name: TEA_GIFT_ART.nameZh,
      story: TEA_GIFT_ART.storyZh
    };
  }
  if (isJapaneseLocale(locale)) {
    return {
      caption: TEA_GIFT_ART_JA.captionJa,
      name: TEA_GIFT_ART_JA.nameJa,
      story: TEA_GIFT_ART_JA.storyJa
    };
  }
  return {
    caption: TEA_GIFT_ART.captionEn,
    name: TEA_GIFT_ART.nameEn,
    story: TEA_GIFT_ART.storyEn
  };
}
