/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import slice from '../../locales/slices/t167-k1-hacp-entry.json' with { type: 'json' };

/** Language-invariant HACP brand badge (identical in EN / ZH / JA). */
export const HACP_BRAND_BADGE = 'HACP';

/**
 * Normalize locale tag to one of the supported slice buckets ('en' | 'zh' | 'ja').
 * @param {unknown} locale
 * @returns {'en' | 'zh' | 'ja'}
 */
export function normalizeHacpLocale(locale) {
  const raw = String(locale || 'en').trim().toLowerCase();
  if (raw.startsWith('ja')) return 'ja';
  if (raw.startsWith('zh')) return 'zh';
  return 'en';
}

/**
 * Look up a localized string from the standalone T167-K1 HACP slice with EN fallback.
 * @param {string} key
 * @param {string} [locale]
 * @param {Record<string, string | number>} [vars]
 * @returns {string}
 */
export function hacpText(key, locale = 'en', vars = null) {
  if (key === 'HACP_ENTRY_BADGE') return HACP_BRAND_BADGE;
  const lang = normalizeHacpLocale(locale);
  const table = slice[lang] || slice.en;
  let value =
    (table && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null) ??
    (slice.en && Object.prototype.hasOwnProperty.call(slice.en, key) ? slice.en[key] : null) ??
    key;
  if (vars && typeof value === 'string') {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}

/**
 * @param {string} key
 * @returns {boolean}
 */
export function hasHacpTextKey(key) {
  if (key === 'HACP_ENTRY_BADGE') return true;
  return Boolean(slice.en && Object.prototype.hasOwnProperty.call(slice.en, key));
}
