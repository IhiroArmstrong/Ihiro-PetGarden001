/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1e — route samatia://focus deep links through the strict T150-K1c parser.
 *
 * Pure classification only. The existing practice / checkout classifier treats
 * the `focus` host as foreign, so this module runs first and claims every URL
 * that targets the focus host. Only the four canonical links
 * `samatia://focus?mode=work|personal|dnd|off` are accepted; anything else on
 * the focus host is consumed and dropped. The raw URL is never forwarded.
 */

import { parseFocusDeepLink } from '../../src/core/focusCompanion/focusDeepLinkParse.js';

/** Any scheme followed by an authority that starts with "focus". */
const FOCUS_AUTHORITY_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/focus(?:[/?#@:]|$)/i;

/**
 * @typedef {{ handled: false }
 *   | { handled: true, ok: true, mode: 'work' | 'personal' | 'dnd' | 'off' }
 *   | { handled: true, ok: false, reason: string }} FocusDeepLinkRoute
 */

/**
 * @param {unknown} rawUrl
 * @returns {FocusDeepLinkRoute}
 */
export function classifyFocusDeepLink(rawUrl) {
  try {
    if (typeof rawUrl !== 'string') return { handled: false };
    if (!FOCUS_AUTHORITY_RE.test(rawUrl)) return { handled: false };
    const parsed = parseFocusDeepLink(rawUrl);
    if (parsed && parsed.ok === true) {
      const mode = parsed.mode;
      if (mode === 'work' || mode === 'personal' || mode === 'dnd' || mode === 'off') {
        return { handled: true, ok: true, mode };
      }
    }
    const reason = parsed && typeof parsed.reason === 'string' ? parsed.reason : 'invalid_url';
    return { handled: true, ok: false, reason };
  } catch {
    return { handled: true, ok: false, reason: 'invalid_url' };
  }
}

/**
 * Cold start / second instance: pick the first argv entry that targets the
 * focus host. Returns null when none is present.
 * @param {unknown} argv
 * @returns {string | null}
 */
export function findFocusDeepLinkArg(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv) {
    if (classifyFocusDeepLink(arg).handled) return /** @type {string} */ (arg);
  }
  return null;
}

export const FOCUS_DEEP_LINK_CHANNEL = 'desktop:focus-deep-link';
export const FOCUS_DEEP_LINK_TAKE_CHANNEL = 'desktop:focus-deep-link-take';

/**
 * Holds at most one validated mode until the renderer can receive it.
 * Only allowlisted modes are ever stored.
 */
export function createFocusDeepLinkQueue() {
  /** @type {string | null} */
  let pendingMode = null;
  return Object.freeze({
    /** @param {unknown} mode */
    set(mode) {
      if (mode === 'work' || mode === 'personal' || mode === 'dnd' || mode === 'off') {
        pendingMode = mode;
        return true;
      }
      return false;
    },
    peek() {
      return pendingMode;
    },
    /** @returns {{ ok: true, mode: string } | { ok: false, mode: null }} */
    take() {
      const mode = pendingMode;
      pendingMode = null;
      if (mode == null) return { ok: false, mode: null };
      return { ok: true, mode };
    }
  });
}
