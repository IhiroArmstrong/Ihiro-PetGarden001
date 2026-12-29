/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1a — situational suggestion mapping per Focus companion mode.
 * Pure data. Action metadata is for T150-K1b to mount (deep link / entry).
 */

import {
  FOCUS_COMPANION_DEFAULT_MODE,
  normalizeFocusCompanionMode
} from './focusCompanionModes.js';

function freezeSuggestion(item) {
  return Object.freeze({ ...item });
}

export const FOCUS_COMPANION_SUGGESTIONS = Object.freeze({
  ground_2m: freezeSuggestion({
    id: 'ground_2m',
    labelKey: 'FOCUS_COMPANION_SUGGESTION_GROUND_2M',
    label: 'Ground 2 min',
    action: 'grounding',
    minutes: 2,
    deepLink: 'samatia://practice?start=grounding'
  }),
  three_breaths: freezeSuggestion({
    id: 'three_breaths',
    labelKey: 'FOCUS_COMPANION_SUGGESTION_THREE_BREATHS',
    label: 'Three Breaths',
    action: 'breathing',
    minutes: 1,
    deepLink: 'samatia://practice?start=breathing&minutes=1'
  }),
  after_the_meeting: freezeSuggestion({
    id: 'after_the_meeting',
    labelKey: 'FOCUS_COMPANION_SUGGESTION_AFTER_THE_MEETING',
    label: 'After the Meeting',
    action: 'after_the_meeting',
    minutes: null,
    deepLink: null
  }),
  personal_rituals: freezeSuggestion({
    id: 'personal_rituals',
    labelKey: 'FOCUS_COMPANION_SUGGESTION_PERSONAL_RITUALS',
    label: 'Personal Rituals',
    action: 'personal_rituals',
    minutes: null,
    deepLink: null
  }),
  sit_with_yin: freezeSuggestion({
    id: 'sit_with_yin',
    labelKey: 'FOCUS_COMPANION_SUGGESTION_SIT_WITH_YIN',
    label: 'Sit with Yin',
    action: 'sit',
    minutes: null,
    steps: 5,
    deepLink: 'samatia://practice?start=sit'
  })
});

const MODE_SUGGESTION_IDS = Object.freeze({
  work: Object.freeze(['ground_2m', 'three_breaths', 'after_the_meeting']),
  personal: Object.freeze(['personal_rituals', 'sit_with_yin']),
  dnd: Object.freeze([]),
  off: Object.freeze([])
});

const NO_SUPPRESSION = Object.freeze({ suppressReminders: false, suppressWeekendTrayDot: false });
const DND_SUPPRESSION = Object.freeze({ suppressReminders: true, suppressWeekendTrayDot: true });

/**
 * Suppression flags for a mode. Only `dnd` suppresses.
 * @param {unknown} mode
 * @returns {{ suppressReminders: boolean, suppressWeekendTrayDot: boolean }}
 */
export function getFocusCompanionSuppressionFlags(mode) {
  const norm = normalizeFocusCompanionMode(mode);
  return norm.ok && norm.mode === 'dnd' ? DND_SUPPRESSION : NO_SUPPRESSION;
}

/**
 * @param {unknown} mode
 * @param {{ enabled?: boolean }} [opts] when `enabled === false` the companion
 *   stays silent: no suggestions and no suppression (no override).
 * @returns {{
 *   mode: string,
 *   valid: boolean,
 *   enabled: boolean,
 *   suggestions: ReadonlyArray<object>,
 *   suppressReminders: boolean,
 *   suppressWeekendTrayDot: boolean
 * }}
 */
export function getFocusCompanionSuggestions(mode, opts = {}) {
  const norm = normalizeFocusCompanionMode(mode);
  const enabled = !(opts && opts.enabled === false);
  const resolved = norm.ok ? norm.mode : FOCUS_COMPANION_DEFAULT_MODE;
  if (!enabled) {
    return {
      mode: resolved,
      valid: norm.ok,
      enabled: false,
      suggestions: [],
      ...NO_SUPPRESSION
    };
  }
  const flags = getFocusCompanionSuppressionFlags(resolved);
  return {
    mode: resolved,
    valid: norm.ok,
    enabled: true,
    suggestions: MODE_SUGGESTION_IDS[resolved].map((id) => FOCUS_COMPANION_SUGGESTIONS[id]),
    suppressReminders: flags.suppressReminders,
    suppressWeekendTrayDot: flags.suppressWeekendTrayDot
  };
}
