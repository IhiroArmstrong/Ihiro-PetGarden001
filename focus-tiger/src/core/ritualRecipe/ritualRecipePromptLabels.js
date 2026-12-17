/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Short user-facing labels for ritual-recipe prompt ids in edit dropdowns.
 * Values stay as catalog ids; only display copy changes.
 */

/** @type {Readonly<Record<string, string>>} */
export const RITUAL_RECIPE_PROMPT_LABEL_KEYS = Object.freeze({
  'arrive.soft': 'RITUAL_RECIPE_PROMPT_LABEL_ARRIVE_SOFT',
  'arrive.deep.quiet': 'RITUAL_RECIPE_PROMPT_LABEL_ARRIVE_DEEP_QUIET',
  'arrive.evening.soft': 'RITUAL_RECIPE_PROMPT_LABEL_ARRIVE_EVENING_SOFT',
  'focus.deep.hold': 'RITUAL_RECIPE_PROMPT_LABEL_FOCUS_DEEP_HOLD',
  'transition.hand': 'RITUAL_RECIPE_PROMPT_LABEL_TRANSITION_HAND',
  'transition.deep.return': 'RITUAL_RECIPE_PROMPT_LABEL_TRANSITION_DEEP_RETURN',
  'transition.evening.rest': 'RITUAL_RECIPE_PROMPT_LABEL_TRANSITION_EVENING_REST',
  'reflect.line': 'RITUAL_RECIPE_PROMPT_LABEL_REFLECT_LINE',
  'reflect.deep.note': 'RITUAL_RECIPE_PROMPT_LABEL_REFLECT_DEEP_NOTE',
  'reflect.evening.close': 'RITUAL_RECIPE_PROMPT_LABEL_REFLECT_EVENING_CLOSE'
});

/**
 * @param {unknown} promptId
 * @returns {string | null}
 */
export function promptLabelKeyForId(promptId) {
  if (typeof promptId !== 'string' || !promptId) return null;
  return RITUAL_RECIPE_PROMPT_LABEL_KEYS[promptId] ?? null;
}
