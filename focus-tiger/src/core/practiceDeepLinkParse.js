/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Practice deep-link query & URL parsing (Brief: task-deep-link-shortcuts-cookbook §3
 * + Apple Shortcuts & Workflows T149-K1).
 * Pure functions only — no UI, no fetch, no localStorage.
 */

import { MICRO_RITUAL_DURATION_OPTIONS_MINUTES } from './MicroRitual.js';
import { isCheckoutReturnSearch } from './paymentCheckoutThanks.js';

/**
 * @typedef {'sit' | 'breath' | 'micro' | 'breathing' | 'grounding' | 'ritual' | 'confide'} PracticeDeepLinkStart
 */
/** @typedef {'morning-arrival' | 'evening-unwind'} PracticeDeepLinkRitualId */

export const PRACTICE_DEEP_LINK_START_PARAM = 'start';
export const PRACTICE_DEEP_LINK_MIN_PARAM = 'min';
export const PRACTICE_DEEP_LINK_MINUTES_PARAM = 'minutes';
export const PRACTICE_DEEP_LINK_ID_PARAM = 'id';

/** Defensive upper bound on incoming deep-link input length. */
export const PRACTICE_DEEP_LINK_MAX_LENGTH = 2048;

/** Allowed positive integer minute range for Apple Shortcuts `minutes=` param. */
export const PRACTICE_DEEP_LINK_MINUTES_MIN = 1;
export const PRACTICE_DEEP_LINK_MINUTES_MAX = 120;

/** Default breathing minutes when `start=breathing` omits `minutes=`. */
export const PRACTICE_DEEP_LINK_BREATHING_DEFAULT_MINUTES = 3;

/** @type {ReadonlySet<PracticeDeepLinkStart>} */
export const PRACTICE_DEEP_LINK_START_WHITELIST = new Set(
  /** @type {PracticeDeepLinkStart[]} */ ([
    'sit',
    'breath',
    'micro',
    'breathing',
    'grounding',
    'ritual',
    'confide'
  ])
);

/** @type {ReadonlySet<PracticeDeepLinkRitualId>} */
export const PRACTICE_DEEP_LINK_RITUAL_ID_WHITELIST = new Set(
  /** @type {PracticeDeepLinkRitualId[]} */ ([
    'morning-arrival',
    'evening-unwind'
  ])
);

/** Allowed custom schemes when a full URL is passed to `parsePracticeDeepLink`. */
export const PRACTICE_DEEP_LINK_ALLOWED_SCHEMES = Object.freeze([
  'samatia',
  'focus-tiger'
]);

/** Allowed hosts when a full URL is passed to `parsePracticeDeepLink`. */
export const PRACTICE_DEEP_LINK_ALLOWED_HOSTS = Object.freeze([
  'practice',
  'app'
]);

/** Sit + micro share the MicroRitual duration table for legacy `min=`. */
export const PRACTICE_DEEP_LINK_SIT_MINUTES = MICRO_RITUAL_DURATION_OPTIONS_MINUTES;

/** Legacy `start=breath` only supports one wall-clock minute. */
export const PRACTICE_DEEP_LINK_BREATH_MINUTES = Object.freeze([1]);

/**
 * Canonical 6 Apple Shortcuts / workflow deep links (SSOT for UI + tests).
 */
export const APPLE_SHORTCUTS_DEEP_LINKS = Object.freeze([
  Object.freeze({
    id: 'quiet-moment',
    labelKey: 'APPLE_SHORTCUTS_ACTION_SIT',
    url: 'samatia://practice?start=sit&minutes=3',
    start: 'sit',
    minutes: 3
  }),
  Object.freeze({
    id: 'breathing',
    labelKey: 'APPLE_SHORTCUTS_ACTION_BREATHING',
    url: 'samatia://practice?start=breathing&minutes=3',
    start: 'breathing',
    minutes: 3
  }),
  Object.freeze({
    id: 'grounding',
    labelKey: 'APPLE_SHORTCUTS_ACTION_GROUNDING',
    url: 'samatia://practice?start=grounding',
    start: 'grounding'
  }),
  Object.freeze({
    id: 'morning-arrival',
    labelKey: 'APPLE_SHORTCUTS_ACTION_MORNING_ARRIVAL',
    url: 'samatia://practice?start=ritual&id=morning-arrival',
    start: 'ritual',
    ritualId: 'morning-arrival'
  }),
  Object.freeze({
    id: 'evening-unwind',
    labelKey: 'APPLE_SHORTCUTS_ACTION_EVENING_UNWIND',
    url: 'samatia://practice?start=ritual&id=evening-unwind',
    start: 'ritual',
    ritualId: 'evening-unwind'
  }),
  Object.freeze({
    id: 'confide',
    labelKey: 'APPLE_SHORTCUTS_ACTION_CONFIDE',
    url: 'samatia://practice?start=confide',
    start: 'confide'
  })
]);

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * @typedef {(
 *   | { start: 'sit' | 'breath' | 'micro' | 'breathing', minutes: number }
 *   | { start: 'grounding' | 'confide' }
 *   | { start: 'ritual', ritualId: PracticeDeepLinkRitualId }
 * )} PracticeDeepLinkIntent
 */

/**
 * Extract safe URLSearchParams from a query string or full `samatia://` / `focus-tiger://` URL.
 * Returns `null` when the input fails structural safety checks.
 *
 * @param {unknown} raw
 * @returns {URLSearchParams | null}
 */
function searchParamsFromUnknown(raw) {
  let text;
  try {
    text = String(raw ?? '').trim();
  } catch {
    return null;
  }
  if (!text) return new URLSearchParams();
  if (text.length > PRACTICE_DEEP_LINK_MAX_LENGTH) return null;
  if (CONTROL_CHAR_RE.test(text)) return null;

  if (SCHEME_PREFIX_RE.test(text)) {
    try {
      const url = new URL(text);
      const scheme = url.protocol.replace(/:$/, '').toLowerCase();
      if (!PRACTICE_DEEP_LINK_ALLOWED_SCHEMES.includes(scheme)) return null;
      if (url.username || url.password) return null;
      const host = url.host.toLowerCase();
      if (!PRACTICE_DEEP_LINK_ALLOWED_HOSTS.includes(host)) return null;
      if (url.pathname && url.pathname !== '/') return null;
      const query = url.search.startsWith('?') ? url.search.slice(1) : url.search;
      return new URLSearchParams(query);
    } catch {
      return null;
    }
  }

  const query = text.startsWith('?') ? text.slice(1) : text;
  return new URLSearchParams(query);
}

/**
 * Parse a strict positive integer minute value (rejects decimals, signs, exponent, junk).
 *
 * @param {string} raw
 * @returns {number | null}
 */
function parsePositiveIntegerMinute(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

/**
 * @param {'sit' | 'breath' | 'micro'} start
 * @param {number} minutes
 * @returns {boolean}
 */
function legacyMinutesAllowedForStart(start, minutes) {
  if (start === 'breath') {
    return PRACTICE_DEEP_LINK_BREATH_MINUTES.includes(minutes);
  }
  return PRACTICE_DEEP_LINK_SIT_MINUTES.includes(minutes);
}

/**
 * @param {number} minutes
 * @returns {boolean}
 */
function shortcutMinutesAllowed(minutes) {
  return (
    Number.isSafeInteger(minutes) &&
    minutes >= PRACTICE_DEEP_LINK_MINUTES_MIN &&
    minutes <= PRACTICE_DEEP_LINK_MINUTES_MAX
  );
}

/**
 * Parse external practice entry from a query string or `samatia://` / `focus-tiger://` URL.
 * Unknown, out-of-range, or malformed input → `null` (discard whole link).
 *
 * @param {unknown} search Query string (`?start=sit&minutes=3`) or full URL (`samatia://practice?start=sit&minutes=3`).
 * @returns {PracticeDeepLinkIntent | null}
 */
export function parsePracticeDeepLink(search) {
  const params = searchParamsFromUnknown(search);
  if (!params) return null;

  const startRaw = params.get(PRACTICE_DEEP_LINK_START_PARAM);
  if (startRaw == null || startRaw === '') return null;

  const start = String(startRaw).trim().toLowerCase();
  if (!PRACTICE_DEEP_LINK_START_WHITELIST.has(/** @type {PracticeDeepLinkStart} */ (start))) {
    return null;
  }

  if (start === 'grounding') {
    return { start: 'grounding' };
  }

  if (start === 'confide') {
    return { start: 'confide' };
  }

  if (start === 'ritual') {
    const idRaw = params.get(PRACTICE_DEEP_LINK_ID_PARAM);
    if (idRaw == null || idRaw === '') return null;
    const ritualId = String(idRaw).trim().toLowerCase();
    if (
      !PRACTICE_DEEP_LINK_RITUAL_ID_WHITELIST.has(
        /** @type {PracticeDeepLinkRitualId} */ (ritualId)
      )
    ) {
      return null;
    }
    return {
      start: 'ritual',
      ritualId: /** @type {PracticeDeepLinkRitualId} */ (ritualId)
    };
  }

  if (start === 'breathing') {
    const minutesRaw = params.get(PRACTICE_DEEP_LINK_MINUTES_PARAM);
    const minRaw = params.get(PRACTICE_DEEP_LINK_MIN_PARAM);
    if (minutesRaw != null) {
      if (minutesRaw.trim() === '') return null;
      const minutes = parsePositiveIntegerMinute(minutesRaw);
      if (minutes == null || !shortcutMinutesAllowed(minutes)) return null;
      return { start: 'breathing', minutes };
    }
    if (minRaw != null) {
      if (minRaw.trim() === '') return null;
      const minutes = parsePositiveIntegerMinute(minRaw);
      if (minutes == null || !shortcutMinutesAllowed(minutes)) return null;
      return { start: 'breathing', minutes };
    }
    return {
      start: 'breathing',
      minutes: PRACTICE_DEEP_LINK_BREATHING_DEFAULT_MINUTES
    };
  }

  if (start === 'sit') {
    const minutesRaw = params.get(PRACTICE_DEEP_LINK_MINUTES_PARAM);
    if (minutesRaw != null) {
      if (minutesRaw.trim() === '') return null;
      const minutes = parsePositiveIntegerMinute(minutesRaw);
      if (minutes == null || !shortcutMinutesAllowed(minutes)) return null;
      return { start: 'sit', minutes };
    }
    const minRaw = params.get(PRACTICE_DEEP_LINK_MIN_PARAM);
    if (minRaw == null || minRaw === '') return null;
    const minutes = parsePositiveIntegerMinute(minRaw);
    if (minutes == null || !legacyMinutesAllowedForStart('sit', minutes)) {
      return null;
    }
    return { start: 'sit', minutes };
  }

  // Legacy 'breath' | 'micro'
  const minRaw = params.get(PRACTICE_DEEP_LINK_MIN_PARAM);
  if (minRaw == null || minRaw === '') return null;
  const minutes = parsePositiveIntegerMinute(minRaw);
  if (minutes == null) return null;
  if (!legacyMinutesAllowedForStart(/** @type {'breath' | 'micro'} */ (start), minutes)) {
    return null;
  }
  return {
    start: /** @type {'breath' | 'micro'} */ (start),
    minutes
  };
}

/**
 * Checkout return queries take priority over practice `start`/`min` (Electron + Worker).
 *
 * @param {unknown} search
 * @returns {PracticeDeepLinkIntent | null}
 */
export function parsePracticeDeepLinkUnlessCheckout(search) {
  try {
    if (isCheckoutReturnSearch(search)) return null;
  } catch {
    return null;
  }
  return parsePracticeDeepLink(search);
}
