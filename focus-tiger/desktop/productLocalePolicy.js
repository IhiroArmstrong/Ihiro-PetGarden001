/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Product UI locale for tray / Mac app menu (no Electron import — unit-testable).
 * Ready product locales are en + ja. Never follow OS Chinese when product is en/ja.
 */

import fs from 'node:fs';
import path from 'node:path';

/**
 * @param {string} userDataDir
 * @returns {string}
 */
export function productLocalePrefsPath(userDataDir) {
  return path.join(userDataDir, 'product-locale.json');
}

/**
 * @param {unknown} raw
 * @returns {'en' | 'ja'}
 */
export function normalizeProductLocale(raw) {
  const tag = String(raw || '')
    .trim()
    .toLowerCase();
  if (tag === 'ja' || tag.startsWith('ja-')) return 'ja';
  return 'en';
}

/**
 * @param {string} userDataDir
 * @returns {'en' | 'ja'}
 */
export function loadProductLocalePrefs(userDataDir) {
  try {
    const raw = JSON.parse(fs.readFileSync(productLocalePrefsPath(userDataDir), 'utf8'));
    return normalizeProductLocale(raw?.locale);
  } catch {
    return 'en';
  }
}

/**
 * @param {string} userDataDir
 * @param {{ locale?: string }} prefs
 * @returns {{ locale: 'en' | 'ja' }}
 */
export function saveProductLocalePrefs(userDataDir, prefs) {
  const next = { locale: normalizeProductLocale(prefs?.locale) };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(productLocalePrefsPath(userDataDir), `${JSON.stringify(next)}\n`);
  return next;
}

/**
 * Tray / product-written menu labels follow the product locale only.
 * OS app.getLocale() is ignored so a Chinese Mac with English product stays English.
 * @param {{ productLocale?: string, appLocale?: string }} [input]
 * @returns {'en' | 'ja'}
 */
export function resolveTrayMenuLocale(input = {}) {
  return normalizeProductLocale(input.productLocale);
}
