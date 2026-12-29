/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1a — Apple Focus companion: strict 4-mode whitelist.
 *
 * The companion only ever reacts to a mode the user (or the user's own
 * automation, e.g. an Apple Shortcuts Focus automation) actively configured.
 * It never reads, collects, infers or monitors window titles, keyboard input,
 * active apps, screen content or overtime hours.
 */

export const FOCUS_COMPANION_MODES = Object.freeze(['work', 'personal', 'dnd', 'off']);

export const FOCUS_COMPANION_DEFAULT_MODE = 'off';

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isFocusCompanionMode(value) {
  return typeof value === 'string' && FOCUS_COMPANION_MODES.includes(value);
}

/**
 * Normalize a user-configured mode. Case and surrounding whitespace are
 * tolerated. Invalid input is rejected (never coerced into a mode) and the
 * result says so explicitly.
 *
 * @param {unknown} input
 * @returns {{ ok: true, mode: 'work'|'personal'|'dnd'|'off', normalized: true, reason: null }
 *   | { ok: false, mode: null, normalized: false, reason: 'empty'|'invalid_type'|'unknown_mode', input: string }}
 */
export function normalizeFocusCompanionMode(input) {
  if (typeof input !== 'string') {
    return { ok: false, mode: null, normalized: false, reason: 'invalid_type', input: '' };
  }
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) {
    return { ok: false, mode: null, normalized: false, reason: 'empty', input: '' };
  }
  if (!FOCUS_COMPANION_MODES.includes(cleaned)) {
    return {
      ok: false,
      mode: null,
      normalized: false,
      reason: 'unknown_mode',
      input: cleaned.slice(0, 40)
    };
  }
  return { ok: true, mode: cleaned, normalized: true, reason: null };
}
