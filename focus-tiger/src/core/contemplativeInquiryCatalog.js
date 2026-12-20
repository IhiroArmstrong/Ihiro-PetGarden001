/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T79 v2 Contemplative Inquiry — 8-koan catalog (ex1 + 7 classical Chinese & Japanese Zen koans).
 * Pure data & lookup helpers. Fixed locale keys only; no religious preaching.
 */

export const CONTEMPLATIVE_INQUIRY_DEFAULT_KOAN_ID = 'ex1';

/**
 * @typedef {object} ContemplativeInquiryKoan
 * @property {string} id
 * @property {string} titleKey
 * @property {string} eraKey
 * @property {string} promptKey
 * @property {string} questionKey
 * @property {string} aboutKey
 */

/** @type {readonly ContemplativeInquiryKoan[]} */
export const CONTEMPLATIVE_INQUIRY_KOANS = Object.freeze([
  Object.freeze({
    id: 'ex1',
    titleKey: 'CI_KOAN_EX1_TITLE',
    eraKey: 'CI_KOAN_EX1_ERA',
    promptKey: 'CI_KOAN_EX1_PROMPT',
    questionKey: 'CI_EX1_QUESTION',
    aboutKey: 'CI_EX1_KNOWLEDGE'
  }),
  Object.freeze({
    id: 'koan-huatou-who',
    titleKey: 'CI_KOAN_HUATOU_TITLE',
    eraKey: 'CI_KOAN_HUATOU_ERA',
    promptKey: 'CI_KOAN_HUATOU_PROMPT',
    questionKey: 'CI_KOAN_HUATOU_PROMPT',
    aboutKey: 'CI_KOAN_HUATOU_ABOUT'
  }),
  Object.freeze({
    id: 'koan-zhaozhou-mu',
    titleKey: 'CI_KOAN_MU_TITLE',
    eraKey: 'CI_KOAN_MU_ERA',
    promptKey: 'CI_KOAN_MU_PROMPT',
    questionKey: 'CI_KOAN_MU_PROMPT',
    aboutKey: 'CI_KOAN_MU_ABOUT'
  }),
  Object.freeze({
    id: 'koan-zhaozhou-cypress',
    titleKey: 'CI_KOAN_CYPRESS_TITLE',
    eraKey: 'CI_KOAN_CYPRESS_ERA',
    promptKey: 'CI_KOAN_CYPRESS_PROMPT',
    questionKey: 'CI_KOAN_CYPRESS_PROMPT',
    aboutKey: 'CI_KOAN_CYPRESS_ABOUT'
  }),
  Object.freeze({
    id: 'koan-huineng-wind-flag',
    titleKey: 'CI_KOAN_WIND_FLAG_TITLE',
    eraKey: 'CI_KOAN_WIND_FLAG_ERA',
    promptKey: 'CI_KOAN_WIND_FLAG_PROMPT',
    questionKey: 'CI_KOAN_WIND_FLAG_PROMPT',
    aboutKey: 'CI_KOAN_WIND_FLAG_ABOUT'
  }),
  Object.freeze({
    id: 'koan-zhaozhou-tea',
    titleKey: 'CI_KOAN_TEA_TITLE',
    eraKey: 'CI_KOAN_TEA_ERA',
    promptKey: 'CI_KOAN_TEA_PROMPT',
    questionKey: 'CI_KOAN_TEA_PROMPT',
    aboutKey: 'CI_KOAN_TEA_ABOUT'
  }),
  Object.freeze({
    id: 'koan-hakuin-one-hand',
    titleKey: 'CI_KOAN_ONE_HAND_TITLE',
    eraKey: 'CI_KOAN_ONE_HAND_ERA',
    promptKey: 'CI_KOAN_ONE_HAND_PROMPT',
    questionKey: 'CI_KOAN_ONE_HAND_PROMPT',
    aboutKey: 'CI_KOAN_ONE_HAND_ABOUT'
  }),
  Object.freeze({
    id: 'koan-dogen-genjokoan',
    titleKey: 'CI_KOAN_GENJOKOAN_TITLE',
    eraKey: 'CI_KOAN_GENJOKOAN_ERA',
    promptKey: 'CI_KOAN_GENJOKOAN_PROMPT',
    questionKey: 'CI_KOAN_GENJOKOAN_PROMPT',
    aboutKey: 'CI_KOAN_GENJOKOAN_ABOUT'
  })
]);

const KOAN_BY_ID = new Map(CONTEMPLATIVE_INQUIRY_KOANS.map((k) => [k.id, k]));

/**
 * @param {unknown} id
 * @returns {boolean}
 */
export function isKnownContemplativeInquiryKoanId(id) {
  return typeof id === 'string' && KOAN_BY_ID.has(id);
}

/**
 * @param {unknown} id
 * @returns {ContemplativeInquiryKoan}
 */
export function getContemplativeInquiryKoan(id) {
  if (typeof id === 'string' && KOAN_BY_ID.has(id)) {
    return /** @type {ContemplativeInquiryKoan} */ (KOAN_BY_ID.get(id));
  }
  return CONTEMPLATIVE_INQUIRY_KOANS[0];
}

/**
 * @param {unknown} currentId
 * @returns {ContemplativeInquiryKoan}
 */
export function getNextContemplativeInquiryKoan(currentId) {
  const idx = CONTEMPLATIVE_INQUIRY_KOANS.findIndex((k) => k.id === currentId);
  const nextIdx = idx >= 0 ? (idx + 1) % CONTEMPLATIVE_INQUIRY_KOANS.length : 1;
  return CONTEMPLATIVE_INQUIRY_KOANS[nextIdx];
}
