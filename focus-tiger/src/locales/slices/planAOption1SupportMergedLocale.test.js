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

const RETIRED_ADDON_UPSELL = {
  en: [
    /\$29\.99/,
    /companion add-on/i,
    /already own sanctuary lifetime\?/i,
    /add on-device local ai companion/i,
    /unlock (ai )?companion/i,
    /one-time, no subscription/i
  ],
  zh: [/\$29\.99/, /加购/, /解锁 AI 陪伴/, /解锁陪伴/, /已买圣所终身版/],
  ja: [/\$29\.99/, /追加購入/, /コンパニオンを解放/, /AI コンパニオンを解放/, /をお持ちですか/]
};

test('first-pack: plan-a slice drops the retired companion add-on upsell (EN/ZH/JA)', () => {
  for (const [locale, patterns] of Object.entries(RETIRED_ADDON_UPSELL)) {
    const merged = loadMerged(locale);
    const blob = ALL_KEYS.map((k) => String(merged[k] ?? '')).join('\n');
    for (const pattern of patterns) {
      assert.doesNotMatch(blob, pattern, `${locale} ${pattern}`);
    }
    for (const key of ALL_KEYS) {
      assert.doesNotMatch(String(planASlice[locale][key] ?? ''), /\$89\.99/, `${locale}.${key}`);
    }
  }
});

test('first-pack: Sanctuary Lifetime is named as already including on-device Local AI', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const merged = loadMerged(locale);
    for (const key of ['SUPPORT_COMPANION_ADDON_BLURB', 'CONTENT_UNLOCK_COMPANION_UPSELL']) {
      const value = String(merged[key] ?? '');
      if (locale === 'en') {
        assert.match(value, /Yin's Sanctuary \(Lifetime\) already includes on-device Local AI/, `${locale}.${key}`);
      } else if (locale === 'zh') {
        assert.match(value, /阿寅的圣所（终身版）已直接包含本机 Local AI/, `${locale}.${key}`);
      } else {
        assert.match(value, /阿寅の聖域（生涯版）には端末内 Local AI がすでに含まれています/, `${locale}.${key}`);
      }
    }
  }
  const en = loadMerged('en');
  assert.equal(en.CONTENT_UNLOCK_COMPANION_CTA, 'Included');
  assert.equal(en.SUPPORT_COMPANION_ADDON_CTA, 'Included');
  assert.equal(loadMerged('zh').CONTENT_UNLOCK_COMPANION_CTA, '已包含');
  assert.equal(loadMerged('ja').CONTENT_UNLOCK_COMPANION_CTA, '含まれています');
});
