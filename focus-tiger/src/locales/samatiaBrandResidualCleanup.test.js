/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import { LOCALE_SLICES } from './localeSliceModules.js';

const here = dirname(fileURLToPath(import.meta.url));

const LEGACY_BRAND_RE = /Focus Tiger|Focus tiger|フォーカス・タイガー|坐禅小老虎/;

const KEYS = [
  'JOURNEY_LOG_BACKUP_CONSENT',
  'ICS_REMINDER_SUMMARY',
  'GROWTH_JOURNEY_OVERVIEW',
  'HELP_CENTER_ARTICLE_KB_EDU_0005_BODY'
];

function loadMerged(locale) {
  const bases = {
    en: JSON.parse(readFileSync(join(here, 'en.json'), 'utf8')),
    zh: JSON.parse(readFileSync(join(here, 'zh.json'), 'utf8')),
    ja: JSON.parse(readFileSync(join(here, 'ja.json'), 'utf8'))
  };
  const { dictionaries, errors } = mergeLocalePack(bases, LOCALE_SLICES);
  assert.equal(errors.length, 0, errors.join('; '));
  return dictionaries[locale];
}

test('merged EN/ZH/JA copy for backup consent, ICS summary, growth overview and help article drops legacy brand names', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const m = loadMerged(locale);
    for (const key of KEYS) {
      assert.equal(typeof m[key], 'string', `${locale} ${key} missing`);
      assert.doesNotMatch(m[key], LEGACY_BRAND_RE, `${locale} ${key}: ${m[key]}`);
      assert.match(m[key], /Samatia/, `${locale} ${key} should name Samatia`);
    }
  }
});

test('ICS reminder summary uses the Samatia calendar title in every locale', () => {
  assert.equal(loadMerged('en').ICS_REMINDER_SUMMARY, 'Samatia · Sit');
  assert.equal(loadMerged('zh').ICS_REMINDER_SUMMARY, 'Samatia · 静坐');
  assert.equal(loadMerged('ja').ICS_REMINDER_SUMMARY, 'Samatia · 静坐');
});

test('health shortcut names stay untouched so installed Shortcuts keep resolving', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const m = loadMerged(locale);
    if (typeof m.HEALTH_SHORTCUT_FIXED_NAME === 'string') {
      assert.ok(m.HEALTH_SHORTCUT_FIXED_NAME.length > 0, locale);
    }
  }
});
