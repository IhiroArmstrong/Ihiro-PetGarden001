/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mergeLocalePack } from '../locales/mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../locales/localeSliceModules.js';
import sealCopy from '../locales/slices/brand-seal-copy.json' with { type: 'json' };
import {
  BRAND_YIN_WAY_SEAL_DEFAULTS,
  BRAND_YIN_WAY_SEAL_I18N_KEY,
  getDefaultBrandYinWaySeal,
  resolveBrandYinWaySeal
} from './brandYinWaySeal.js';

const here = dirname(fileURLToPath(import.meta.url));
const expected = {
  en: 'Quiet moments worth keeping. · Samatia',
  ja: '心に残したい、静かなひととき。 · Samatia',
  zh: '留住值得珍藏的安静时光。 · Samatia'
};

test('resolveBrandYinWaySeal reads BRAND_YIN_WAY_SEAL via t()', () => {
  for (const locale of /** @type {const} */ (['en', 'ja', 'zh'])) {
    const seen = [];
    const seal = resolveBrandYinWaySeal({
      t: (key) => {
        seen.push(key);
        return key === BRAND_YIN_WAY_SEAL_I18N_KEY ? sealCopy[locale].BRAND_YIN_WAY_SEAL : key;
      }
    });
    assert.deepEqual(seen, [BRAND_YIN_WAY_SEAL_I18N_KEY]);
    assert.equal(seal, expected[locale]);
  }
  assert.throws(() => resolveBrandYinWaySeal(/** @type {any} */ ({})), /t required/);
});

test('T87: merged locale seal uses Samatia on export watermark', () => {
  const en = JSON.parse(readFileSync(join(here, '../locales/en.json'), 'utf8'));
  const ja = JSON.parse(readFileSync(join(here, '../locales/ja.json'), 'utf8'));
  const zh = JSON.parse(readFileSync(join(here, '../locales/zh.json'), 'utf8'));
  const slices = [
    ...LOCALE_SLICES.filter((slice) => slice.filename !== 'brand-seal-copy.json'),
    { filename: 'brand-seal-copy.json', data: sealCopy }
  ];
  const { dictionaries, errors } = mergeLocalePack({ en, zh, ja }, slices);
  assert.deepEqual(errors, []);
  assert.equal(
    slices.filter((slice) => slice.data?.en && Object.hasOwn(slice.data.en, BRAND_YIN_WAY_SEAL_I18N_KEY)).length,
    1
  );
  for (const locale of /** @type {const} */ (['en', 'ja', 'zh'])) {
    assert.equal(sealCopy[locale].BRAND_YIN_WAY_SEAL, expected[locale]);
    assert.equal(dictionaries[locale].BRAND_YIN_WAY_SEAL, expected[locale]);
    assert.doesNotMatch(
      dictionaries[locale].BRAND_YIN_WAY_SEAL,
      /Walking the Yin Way|寅の道を歩む|體驗寅之道|[?]/
    );
  }
});

test('legacy seal translations resolve to the new Samatia copy in the same language', () => {
  const legacy = {
    en: ['Walking the Yin Way. · Samatia', 'Walking the Yin Way. · Focus Tiger'],
    ja: ['寅の道を歩む。 · Samatia', '寅の道を歩む。 · Focus Tiger'],
    zh: ['體驗寅之道。 · Samatia', '體驗寅之道。 · Focus Tiger']
  };
  for (const locale of /** @type {const} */ (['en', 'ja', 'zh'])) {
    for (const value of legacy[locale]) {
      assert.equal(resolveBrandYinWaySeal({ t: () => value }), expected[locale]);
    }
  }
});

test('missing seal translations use localized defaults', () => {
  assert.deepEqual(BRAND_YIN_WAY_SEAL_DEFAULTS, expected);
  for (const locale of /** @type {const} */ (['en', 'ja', 'zh'])) {
    for (const value of ['', BRAND_YIN_WAY_SEAL_I18N_KEY]) {
      assert.equal(resolveBrandYinWaySeal({ t: () => value, locale }), expected[locale]);
    }
  }
  assert.equal(resolveBrandYinWaySeal({ t: () => '' }), expected.en);
  assert.equal(getDefaultBrandYinWaySeal('ja-JP'), expected.ja);
  assert.equal(getDefaultBrandYinWaySeal('fr'), expected.en);
});

test('an explicit custom translated seal remains supported', () => {
  assert.equal(
    resolveBrandYinWaySeal({ t: () => 'A quiet export · Samatia' }),
    'A quiet export · Samatia'
  );
});
