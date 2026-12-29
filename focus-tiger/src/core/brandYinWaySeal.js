/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Brand seal (statement footer) for export surfaces.
 * SSOT: `docs/task-briefs/task-brand-yin-way-tagline.md` · `task-brand-seal-export-surfaces.md`
 */

import sealCopy from '../locales/slices/brand-seal-copy.json' with { type: 'json' };

/** i18n key for export / watermark footer (period, no question mark). */
export const BRAND_YIN_WAY_SEAL_I18N_KEY = 'BRAND_YIN_WAY_SEAL';

/** Fallback seal copy when a translator has no dedicated slice value. */
export const BRAND_YIN_WAY_SEAL_DEFAULTS = Object.freeze({
  en: 'Quiet moments worth keeping. · Samatia',
  ja: '心に残したい、静かなひととき。 · Samatia',
  zh: '留住值得珍藏的安静时光。 · Samatia'
});

const LEGACY_SEAL_LOCALES = new Map([
  ['Walking the Yin Way. · Samatia', 'en'],
  ['Walking the Yin Way. · Focus Tiger', 'en'],
  ['寅の道を歩む。 · Samatia', 'ja'],
  ['寅の道を歩む。 · Focus Tiger', 'ja'],
  ['體驗寅之道。 · Samatia', 'zh'],
  ['體驗寅之道。 · Focus Tiger', 'zh']
]);

/** @param {string} locale */
export function getDefaultBrandYinWaySeal(locale = 'en') {
  const lang = String(locale || 'en').toLowerCase().split('-')[0];
  const key = lang === 'ja' || lang === 'zh' ? lang : 'en';
  return sealCopy[key]?.BRAND_YIN_WAY_SEAL || BRAND_YIN_WAY_SEAL_DEFAULTS[key];
}

/**
 * @param {object} [opts]
 * @param {(key: string) => string} opts.t
 * @param {string} [opts.locale]
 * @returns {string}
 */
export function resolveBrandYinWaySeal({ t, locale } = {}) {
  if (typeof t !== 'function') {
    throw new Error('resolveBrandYinWaySeal: t required');
  }
  const value = t(BRAND_YIN_WAY_SEAL_I18N_KEY);
  if (typeof value === 'string' && LEGACY_SEAL_LOCALES.has(value)) {
    return getDefaultBrandYinWaySeal(LEGACY_SEAL_LOCALES.get(value));
  }
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value === BRAND_YIN_WAY_SEAL_I18N_KEY
  ) {
    return getDefaultBrandYinWaySeal(locale || 'en');
  }
  return value;
}
