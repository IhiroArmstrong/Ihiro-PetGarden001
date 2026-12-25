/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Copy lookup for Product Knife 2 stepped / contextual hints and the
 * "Just looking around" home one-liner. The dedicated slice is imported
 * directly so localeSliceModules.js stays untouched.
 */

import slice from '../locales/slices/cold-start-stepped-hints.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';

export const COLD_START_STEPPED_HINTS_SLICE = slice;

export const STEPPED_HINT_LOCALES = Object.freeze(['en', 'zh', 'ja']);

/**
 * @param {string} key
 * @param {string} [locale]
 * @param {Record<string, string | number>} [vars]
 * @returns {string}
 */
export function steppedHintText(key, locale = getLocale(), vars = null) {
  const pack = slice?.[locale];
  let value = pack && typeof pack[key] === 'string' ? pack[key] : slice?.en?.[key];
  if (typeof value !== 'string' || !value) value = String(key ?? '');
  if (vars) {
    for (const [name, v] of Object.entries(vars)) {
      value = value.replaceAll('{' + name + '}', String(v));
    }
  }
  return value;
}
