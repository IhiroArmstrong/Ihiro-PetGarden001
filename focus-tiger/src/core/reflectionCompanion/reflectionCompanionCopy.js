/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 — trilingual copy for the Reflection Companion core, read from the
 * standalone slice `locales/slices/reflection-companion.json`.
 */

import slice from '../../locales/slices/reflection-companion.json' with { type: 'json' };

export const REFLECTION_COMPANION_LOCALES = Object.freeze(['en', 'ja', 'zh']);

export function normalizeReflectionCompanionLocale(locale) {
  const value = typeof locale === 'string' ? locale.toLowerCase().slice(0, 2) : '';
  return REFLECTION_COMPANION_LOCALES.includes(value) ? value : 'en';
}

/**
 * @param {string} key
 * @param {string} [locale]
 * @param {Record<string, string>} [vars]
 */
export function reflectionCompanionCopy(key, locale = 'en', vars = {}) {
  const lang = normalizeReflectionCompanionLocale(locale);
  const table = slice[lang] || slice.en;
  let text = typeof table[key] === 'string' ? table[key] : slice.en[key] || '';
  for (const [name, value] of Object.entries(vars || {})) {
    text = text.split(`{{${name}}}`).join(String(value ?? ''));
  }
  return text;
}

export function reflectionCompanionSlice() {
  return slice;
}
