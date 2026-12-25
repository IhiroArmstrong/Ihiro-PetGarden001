/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Copy lookup for the legacy orientation-card backup. The slice JSON is
 * imported directly so the backup copy stays readable even if the generated
 * locale index changes; lookups fall back to English, then the key.
 */

import slice from '../locales/slices/cold-start-goal-legacy-backup.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';

export const COLD_START_LEGACY_BACKUP_SLICE = slice;

/**
 * @param {string} key
 * @param {string} [locale]
 * @returns {string}
 */
export function legacyBackupText(key, locale = getLocale()) {
  const pack = slice[locale] ?? null;
  if (pack && typeof pack[key] === 'string' && pack[key]) return pack[key];
  const en = slice.en?.[key];
  return typeof en === 'string' && en ? en : String(key ?? '');
}

/** Search keywords across en / zh / ja. */
export function listLegacyBackupSearchKeywords() {
  /** @type {string[]} */
  const out = [];
  for (const pack of Object.values(slice)) {
    for (const [key, value] of Object.entries(pack)) {
      if (!/^CSGLB_HELP_(TITLE|KEYWORD_\d+)$/.test(key)) continue;
      if (typeof value === 'string' && value.trim()) out.push(value);
    }
  }
  return out;
}
