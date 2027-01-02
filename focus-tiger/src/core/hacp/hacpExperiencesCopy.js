/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A — copy helper for the three quiet co-practice experiences.
 * Reads locales/slices/t167-k2-hacp-experiences.json directly (EN / JA / ZH).
 */

import slice from '../../locales/slices/t167-k2-hacp-experiences.json' with { type: 'json' };

/** @param {unknown} value */
export function normalizeHacpLocale(value) {
  let v = value;
  try {
    if (typeof v === 'function') v = v();
  } catch {
    v = 'en';
  }
  const s = String(v || 'en').toLowerCase();
  if (s.startsWith('ja')) return 'ja';
  if (s.startsWith('zh')) return 'zh';
  return 'en';
}

/**
 * @param {string} key
 * @param {unknown} [locale]
 */
export function hacpText(key, locale = 'en') {
  const pack = slice[normalizeHacpLocale(locale)] || slice.en;
  return pack[key] ?? slice.en[key] ?? '';
}

export const HACP_EXPERIENCES_SLICE = slice;
