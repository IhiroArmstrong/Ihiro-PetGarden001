/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1c — strict parser for samatia://focus?mode=work|personal|dnd|off.
 * Pure function only. Desktop routing is left to T150-K1b.
 */

/** @typedef {'work' | 'personal' | 'dnd' | 'off'} FocusDeepLinkMode */
/**
 * @typedef {{ ok: true, mode: FocusDeepLinkMode } | { ok: false, reason: string }} FocusDeepLinkResult
 */

export const FOCUS_DEEP_LINK_MAX_LENGTH = 2048;

const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const WHITESPACE_RE = /[\s\u180e\u200b-\u200f\u2060\ufeff]/;

/**
 * @param {string} reason
 * @returns {{ ok: false, reason: string }}
 */
function fail(reason) {
  return { ok: false, reason };
}

/** @param {string} value */
function isReserved(value) {
  return value === '__proto__' || value === 'prototype' || value === 'constructor';
}

/**
 * Accept only the four canonical literal links. Never decode, trim, or coerce input.
 * @param {unknown} input
 * @returns {FocusDeepLinkResult}
 */
export function parseFocusDeepLink(input) {
  try {
    if (typeof input !== 'string') return fail('invalid_type');
    if (input.length > FOCUS_DEEP_LINK_MAX_LENGTH) return fail('input_too_long');
    if (CONTROL_RE.test(input)) return fail('control_character');
    if (WHITESPACE_RE.test(input)) return fail('whitespace');
    if (input.includes('%')) return fail('encoded_input');

    if (!input.startsWith('samatia://')) {
      const scheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.exec(input);
      if (scheme && scheme[0] !== 'samatia:') return fail('unsupported_scheme');
      return fail('invalid_url');
    }

    if (input.includes('#')) return fail('unsupported_fragment');

    const rest = input.slice('samatia://'.length);
    const question = rest.indexOf('?');
    const target = question === -1 ? rest : rest.slice(0, question);
    const slash = target.indexOf('/');
    const authority = slash === -1 ? target : target.slice(0, slash);

    if (authority.includes('@')) return fail('credentials_not_allowed');
    if (authority !== 'focus') return fail('unsupported_host');
    if (slash !== -1) return fail('unsupported_path');

    const query = question === -1 ? '' : rest.slice(question + 1);
    if (!query) return fail('missing_mode');

    const parts = query.split('&');
    let modeCount = 0;
    for (const part of parts) {
      const eq = part.indexOf('=');
      const key = eq === -1 ? part : part.slice(0, eq);
      if (key === 'mode') modeCount += 1;
      if (isReserved(key)) return fail('reserved_name');
    }
    if (modeCount > 1) return fail('duplicate_mode');

    for (const part of parts) {
      const eq = part.indexOf('=');
      const key = eq === -1 ? part : part.slice(0, eq);
      if (key !== 'mode') return fail('unsupported_parameter');
    }

    const eqIndex = query.indexOf('=');
    if (eqIndex === -1) return fail('missing_mode');
    const mode = query.slice(eqIndex + 1);
    if (mode === '') return fail('missing_mode');
    if (isReserved(mode)) return fail('reserved_name');

    if (mode === 'work' || mode === 'personal' || mode === 'dnd' || mode === 'off') {
      if (input === 'samatia://focus?mode=' + mode) return { ok: true, mode };
    }
    return fail('unsupported_mode');
  } catch {
    return fail('invalid_url');
  }
}
