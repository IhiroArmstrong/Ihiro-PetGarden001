/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

/**
 * Seven mood-first Help Center chips → KB-EDU-0007…0013 (series PR 5).
 * @see docs/task-briefs/task-why-samatia-story-and-7-guides.md §5.2–5.3
 */

export const HELP_CENTER_SITUATION_NAV_HEADING_KEY = 'HELP_CENTER_SITUATION_NAV_HEADING';

/**
 * @typedef {object} HelpCenterSituationChip
 * @property {string} articleId KB-EDU id
 * @property {string} labelKey locale chip short label
 */

/** @type {readonly HelpCenterSituationChip[]} */
export const HELP_CENTER_SITUATION_CHIPS = Object.freeze([
  Object.freeze({
    articleId: 'KB-EDU-0007',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0007'
  }),
  Object.freeze({
    articleId: 'KB-EDU-0008',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0008'
  }),
  Object.freeze({
    articleId: 'KB-EDU-0009',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0009'
  }),
  Object.freeze({
    articleId: 'KB-EDU-0010',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0010'
  }),
  Object.freeze({
    articleId: 'KB-EDU-0011',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0011'
  }),
  Object.freeze({
    articleId: 'KB-EDU-0012',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0012'
  }),
  Object.freeze({
    articleId: 'KB-EDU-0013',
    labelKey: 'HELP_CENTER_SITUATION_CHIP_KB_EDU_0013'
  })
]);