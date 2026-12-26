/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Gentle offline / checkout error copy: the four checkout "cloud offline" keys are
 * overridden by slices/gentle-offline-error-copy.json, and the Focus Circle witness
 * kv_missing line no longer says "server". None of them may expose developer jargon
 * (build / 构建 / ビルド / server) in en, zh, or ja.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import { tInLocale } from './i18n.js';
import gentleSlice from './slices/gentle-offline-error-copy.json' with { type: 'json' };
import leaveTraceSlice from './slices/leave-trace-submit-reasons.json' with { type: 'json' };

const CHECKOUT_KEYS = [
  'SUPPORT_PRO_ERROR',
  'TIP_CLOUD_OFFLINE',
  'MEMBERSHIP_CLOUD_OFFLINE',
  'SANCTUARY_CLOUD_OFFLINE'
];
const WITNESS_KEY = 'FOCUS_CIRCLE_WITNESS_SUBMIT_KV';
const LOCALES = ['en', 'zh', 'ja'];

const here = dirname(fileURLToPath(import.meta.url));
const slicesDir = join(here, 'slices');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

test('gentle offline copy: slice owns exactly the four checkout keys in en/zh/ja', () => {
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(gentleSlice[locale]).sort(), [...CHECKOUT_KEYS].sort(), locale);
  }
});

test('gentle offline copy: merged dictionaries take the slice values', () => {
  const bases = {
    en: readJson(join(here, 'en.json')),
    zh: readJson(join(here, 'zh.json')),
    ja: readJson(join(here, 'ja.json'))
  };
  // Merge every slice on disk so a duplicate owner of these keys is caught.
  const all = readdirSync(slicesDir)
    .filter((name) => /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(name))
    .sort()
    .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));
  assert.ok(all.some((s) => s.filename === 'gentle-offline-error-copy.json'));
  const { dictionaries, errors } = mergeLocalePack(bases, all);
  assert.equal(errors.length, 0, errors.join('; '));
  for (const locale of LOCALES) {
    for (const key of CHECKOUT_KEYS) {
      assert.equal(dictionaries[locale][key], gentleSlice[locale][key], locale + '.' + key);
    }
    assert.equal(
      dictionaries[locale][WITNESS_KEY],
      leaveTraceSlice[locale][WITNESS_KEY],
      locale + '.' + WITNESS_KEY
    );
  }
});

test('gentle offline copy: real locale loader resolves the slice text', () => {
  for (const locale of LOCALES) {
    for (const key of CHECKOUT_KEYS) {
      assert.equal(tInLocale(locale, key), gentleSlice[locale][key], locale + '.' + key);
    }
    assert.equal(
      tInLocale(locale, WITNESS_KEY),
      leaveTraceSlice[locale][WITNESS_KEY],
      locale + '.' + WITNESS_KEY
    );
  }
});

test('gentle offline copy: no build / 构建 / ビルド / server jargon reaches the user', () => {
  const jargon = [/build/i, /构建/, /ビルド/, /server/i, /服务器/, /サーバー/];
  for (const locale of LOCALES) {
    for (const key of [...CHECKOUT_KEYS, WITNESS_KEY]) {
      const value = tInLocale(locale, key);
      assert.ok(value && value !== key, locale + '.' + key + ' missing');
      for (const pattern of jargon) {
        assert.doesNotMatch(value, pattern, locale + '.' + key + ': ' + value);
      }
    }
  }
});

test('gentle offline copy: witness kv line in English is the gentle wording', () => {
  assert.equal(
    leaveTraceSlice.en[WITNESS_KEY],
    'The circle notebook is temporarily unavailable. Try again later.'
  );
});
