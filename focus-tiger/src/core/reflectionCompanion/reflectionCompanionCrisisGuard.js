/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 — crisis gate for the Reflection Companion core.
 *
 * 100% reuses `isInnerMirrorCrisis` from innerMirrorCrisis.js. No second
 * crisis word list lives here. Fail-closed: if the check throws, or returns
 * anything other than a boolean, the input is treated as blocked.
 */

import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

export const REFLECTION_COMPANION_CRISIS_BLOCKED = 'crisis_blocked';
export const REFLECTION_COMPANION_CRISIS_CHECK_ERROR = 'crisis_check_error';

function textOf(item) {
  if (typeof item === 'string') return item;
  if (item && typeof item === 'object' && typeof item.text === 'string') return item.text;
  return '';
}

/**
 * @param {unknown} inputs one text / quote, or an array of them
 * @param {{ locale?: string, crisisChecker?: typeof isInnerMirrorCrisis }} [opts]
 * @returns {{ ok: true, blocked: false } | { ok: false, blocked: true, reason: 'crisis_blocked' | 'crisis_check_error' }}
 */
export function checkReflectionCompanionCrisis(inputs, opts = {}) {
  const checker = typeof opts.crisisChecker === 'function' ? opts.crisisChecker : isInnerMirrorCrisis;
  const locale = typeof opts.locale === 'string' && opts.locale ? opts.locale : 'en';
  try {
    const list = Array.isArray(inputs) ? inputs : [inputs];
    for (const item of list) {
      if (item && typeof item === 'object' && item.semanticCrisis === true) {
        return { ok: false, blocked: true, reason: REFLECTION_COMPANION_CRISIS_BLOCKED };
      }
      const text = textOf(item).trim();
      if (!text) continue;
      const hit = checker({ text, locale });
      if (hit === true) {
        return { ok: false, blocked: true, reason: REFLECTION_COMPANION_CRISIS_BLOCKED };
      }
      if (hit !== false) {
        return { ok: false, blocked: true, reason: REFLECTION_COMPANION_CRISIS_CHECK_ERROR };
      }
    }
    return { ok: true, blocked: false };
  } catch {
    return { ok: false, blocked: true, reason: REFLECTION_COMPANION_CRISIS_CHECK_ERROR };
  }
}
