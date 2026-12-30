/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pack 2 — home default preselection by persisted cold-start orientation.
 *
 * Pure mapping from the persisted orientation choice to a gentle default
 * focus-duration highlight (and, for D2, a gentle ambient track suggestion).
 * These are suggestions only:
 * - they apply only while the user has no stored focus-duration preference;
 * - they never write `focus-tiger.focus-duration-pref.v1` or
 *   `focus-tiger.ambient-pref.v1`;
 * - ambient stays opt-in: the suggestion never turns sound on;
 * - nothing here starts a model fetch.
 *
 * Orientation ids (coldStartGoalGate.js):
 *   study-work = D1, breath = D2, mindfulness = D3, confide = D4,
 *   growth-journey = D5, browse = just looking.
 */

import { getColdStartGoalSessionChoice } from './coldStartGoalGate.js';
import {
  FOCUS_DURATION_DEFAULT_MINUTES,
  FOCUS_DURATION_OPTIONS_MINUTES
} from './focusDuration.js';

/** Ambient pref key (same literal as AmbientSoundscapeController; read-only here). */
export const ORIENTATION_AMBIENT_PREF_STORAGE_KEY = 'focus-tiger.ambient-pref.v1';

/** Existing gentle default built-in track (Morning Stillness). */
export const ORIENTATION_GENTLE_AMBIENT_TRACK_ID = 'morning-stillness';

/**
 * Focus chips are 10 / 15 / 25 / 45 (shortest 10). Breath practice keeps its
 * own 1-minute default and is not changed here.
 * ambientId null = keep the existing ambient default.
 * @type {Readonly<Record<string, Readonly<{ focusMinutes: number, ambientId: string | null }>>>}
 */
export const ORIENTATION_HOME_DEFAULTS = Object.freeze({
  'study-work': Object.freeze({ focusMinutes: 25, ambientId: null }),
  breath: Object.freeze({
    focusMinutes: 10,
    ambientId: ORIENTATION_GENTLE_AMBIENT_TRACK_ID
  }),
  mindfulness: Object.freeze({ focusMinutes: 15, ambientId: null }),
  confide: Object.freeze({ focusMinutes: 10, ambientId: null })
});

/**
 * @param {unknown} orientation
 * @returns {{ focusMinutes: number, ambientId: string | null } | null}
 */
export function getOrientationHomeDefaults(orientation) {
  if (typeof orientation !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(ORIENTATION_HOME_DEFAULTS, orientation)) {
    return null;
  }
  return ORIENTATION_HOME_DEFAULTS[orientation];
}

/**
 * @param {unknown} orientation
 * @param {number} fallback
 * @returns {number}
 */
export function resolveOrientationDefaultFocusMinutes(orientation, fallback) {
  const mapped = getOrientationHomeDefaults(orientation)?.focusMinutes;
  if (
    Number.isFinite(mapped) &&
    FOCUS_DURATION_OPTIONS_MINUTES.includes(/** @type {10|15|25|45} */ (mapped))
  ) {
    return mapped;
  }
  return fallback;
}

/**
 * @param {unknown} orientation
 * @param {string | null} fallback
 * @returns {string | null}
 */
export function resolveOrientationDefaultAmbientId(orientation, fallback) {
  const mapped = getOrientationHomeDefaults(orientation)?.ambientId;
  return typeof mapped === 'string' && mapped ? mapped : fallback;
}

/**
 * Read the persisted orientation. Never throws.
 * Pass the localStorage object; sessionStorage is optional (legacy mirror).
 *
 * @param {Storage | null | undefined} localStorage
 * @param {Storage | null | undefined} [sessionStorage]
 * @returns {string | null}
 */
export function readPersistedOrientationChoice(localStorage, sessionStorage) {
  try {
    const choice = getColdStartGoalSessionChoice(
      sessionStorage ?? localStorage,
      localStorage
    );
    return typeof choice === 'string' ? choice : null;
  } catch {
    return null;
  }
}

/**
 * True when the user has any stored ambient preference (even corrupt JSON).
 * Read failure counts as stored, so a suggestion never overrides an unreadable pref.
 *
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function hasStoredAmbientPreference(storage) {
  if (!storage?.getItem) return false;
  try {
    return storage.getItem(ORIENTATION_AMBIENT_PREF_STORAGE_KEY) != null;
  } catch {
    return true;
  }
}

/**
 * Ambient suggestion for display / later opt-in only. Returns fallback when the
 * user already saved an ambient preference. Never writes storage, never enables sound.
 *
 * @param {{
 *   localStorage?: Storage | null,
 *   sessionStorage?: Storage | null,
 *   fallback?: string | null
 * }} [options]
 * @returns {string | null}
 */
export function resolveOrientationAmbientSuggestion({
  localStorage = null,
  sessionStorage = null,
  fallback = null
} = {}) {
  if (hasStoredAmbientPreference(localStorage)) return fallback;
  const orientation = readPersistedOrientationChoice(localStorage, sessionStorage);
  return resolveOrientationDefaultAmbientId(orientation, fallback);
}

export { FOCUS_DURATION_DEFAULT_MINUTES };
