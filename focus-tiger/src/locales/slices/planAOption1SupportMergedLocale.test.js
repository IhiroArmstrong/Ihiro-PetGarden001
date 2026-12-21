/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Restored Pro / companion add-on sales copy (in-place in plan-a-option1-support-sale-stop.json)
 * must override base sale-stop strings without reintroducing legacy Confide or sale-stop wording.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from '../mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../localeSliceModules.js';
import planASlice from './plan-a-option1-support-sale-stop.json' with { type: 'json' };

const ALL_KEYS = [
  'SUPPORT_PRO_BLURB',
  'SUPPORT_COMPANION_ADDON_BLURB',
  'SUPPORT_COMPANION_ADDON_CTA_OWNED',
  'SUPPORT_CHECKOUT_SALE_PAUSED',
  'SUPPORT_PRO_BENEFIT_2',
  'CONTENT_UNLOCK_COMPANION_UPSELL',
  'CONTENT_UNLOCK_COMPANION_CTA',
  'SUPPORT_COMPANION_ADDON_CTA',
  'SUPPORT_COMPANION_ADDON_ERROR'
];

const SALES_KEYS = ALL_KEYS.filter((k) => k !== 'SUPPORT_CHECKOUT_SALE_PAUSED');

const here = dirname(fileURLToPath(import.meta.url));
const localesDir = join(here, '..');

function loadMerged(locale) {
  const bases = {
    en: JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8')),
    zh: JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8')),
    ja: JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'))
  };
  const { dictionaries, errors } = mergeLocalePack(bases, LOCALE_SLICES);
  assert.equal(errors.length, 0, errors.join('; '));
  return dictionaries[locale];
}

test('restored checkout: merged Support keys match in-place slice', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const merged = loadMerged(locale);
    for (const key of ALL_KEYS) {
      assert.equal(merged[key], planASlice[locale][key], `${locale}.${key}`);
    }
  }
});

const FORBIDDEN_IN_SALES_COPY = {
  en: [/Confide/i, /not open to guests/i, /checkout is paused/i, /entry not open yet/i],
  zh: [/倾诉/, /尚未对客人开放/, /新结账现已暂停/, /入口尚未开放/],
  ja: [/コンファイド/, /ゲストに開いていません/, /決済は停止/, /入口はまだ開いていません/, /進階/]
};

test('restored checkout: merged sales copy drops legacy Confide and sale-stop wording', () => {
  for (const [locale, patterns] of Object.entries(FORBIDDEN_IN_SALES_COPY)) {
    const merged = loadMerged(locale);
    const blob = SALES_KEYS.map((k) => String(merged[k] ?? '')).join('\n');
    for (const pattern of patterns) {
      assert.doesNotMatch(blob, pattern, locale);
    }
  }
});

test('locale slices: in-place slice filename preserved', () => {
  const names = LOCALE_SLICES.map((s) => s.filename);
  assert.equal(names.includes('plan-a-option1-support-sale-stop.json'), true);
  assert.equal(names.includes('pro-addon-checkout-restore.json'), false);
});
