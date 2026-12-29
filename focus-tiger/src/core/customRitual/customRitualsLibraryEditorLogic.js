/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_REJECT,
  CUSTOM_RITUAL_STEP_KINDS
} from './customRitualSchema.js';

/**
 * @param {string} uiLocale from i18n getLocale()
 * @returns {'en' | 'ja'}
 */
export function customRitualLocaleFromUiLocale(uiLocale) {
  return uiLocale === 'ja' ? 'ja' : 'en';
}

/**
 * @param {readonly import('./customRitualSchema.js').CustomRitualStep[]} steps
 * @param {number} index
 * @param {-1 | 1} delta
 * @returns {import('./customRitualSchema.js').CustomRitualStep[]}
 */
export function moveStepInList(steps, index, delta) {
  const next = steps.map((s) => ({ ...s }));
  const target = index + delta;
  if (index < 0 || index >= next.length || target < 0 || target >= next.length) {
    return next;
  }
  const tmp = next[index];
  next[index] = next[target];
  next[target] = tmp;
  return next;
}

/**
 * @param {import('./customRitualSchema.js').CustomRitualStepKind} kind
 * @returns {import('./customRitualSchema.js').CustomRitualStep}
 */
export function defaultStepForKind(kind) {
  if (kind === 'breath') {
    return {
      kind: 'breath',
      inhaleSec: 4,
      holdSec: 0,
      exhaleSec: 4,
      waitSec: 0,
      rounds: 3
    };
  }
  if (kind === 'silence') {
    return { kind: 'silence', durationSec: 60 };
  }
  if (kind === 'bell') {
    return { kind: 'bell', role: 'open' };
  }
  if (kind === 'grounding') {
    return { kind: 'grounding', durationSec: 60 };
  }
  if (kind === 'reflection') {
    return { kind: 'reflection' };
  }
  return { kind: 'prompt', text: '…' };
}

/**
 * @param {import('./customRitualSchema.js').CustomRitual} starter
 * @param {string} copyTitle
 * @param {'en' | 'ja'} locale
 */
export function buildUserCopyFromRitual(starter, copyTitle, locale) {
  return {
    title: copyTitle,
    locale,
    origin: 'user',
    ambientSoundId: starter.ambientSoundId,
    steps: starter.steps.map((step) => ({ ...step }))
  };
}

/**
 * @param {string | null} reason
 * @returns {string | null} i18n key
 */
export function startRejectToMessageKey(reason) {
  if (reason === 'empty_steps') return 'CUSTOM_RITUALS_ERR_EMPTY_STEPS';
  if (reason === 'unsaved') return 'CUSTOM_RITUALS_ERR_UNSAVED_START';
  if (reason === 'missing') return 'CUSTOM_RITUALS_ERR_GENERIC';
  if (reason === 'entitlement') return 'CUSTOM_RITUALS_LOCKED_HINT';
  return rejectReasonToMessageKey(reason);
}

/**
 * @param {string | null} reason
 * @returns {string | null} i18n key
 */
export function rejectReasonToMessageKey(reason) {
  if (!reason) return null;
  if (reason === CUSTOM_RITUAL_REJECT.TITLE) {
    return 'CUSTOM_RITUALS_ERR_TITLE';
  }
  if (reason === CUSTOM_RITUAL_REJECT.TOO_MANY_STEPS) {
    return 'CUSTOM_RITUALS_ERR_TOO_MANY_STEPS';
  }
  if (reason === CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT) {
    return 'CUSTOM_RITUALS_ERR_LIBRARY_LIMIT';
  }
  if (reason === CUSTOM_RITUAL_REJECT.INVALID_STEP_KIND) {
    return 'CUSTOM_RITUALS_ERR_INVALID_STEP';
  }
  return 'CUSTOM_RITUALS_ERR_GENERIC';
}

// T152-K1: grounding / reflection are valid stored kinds, but the library
// editor UI (out of scope for this knife) has no field controls for them yet,
// so the add-step picker keeps offering the original four kinds.
export const CUSTOM_RITUAL_EDITOR_STEP_KINDS = Object.freeze(
  CUSTOM_RITUAL_STEP_KINDS.filter((kind) => kind !== 'grounding' && kind !== 'reflection')
);
export const CUSTOM_RITUAL_EDITOR_MAX_STEPS = CUSTOM_RITUAL_MAX_STEPS;