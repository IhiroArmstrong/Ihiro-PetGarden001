/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Armstrong 2026-12-27 15:43 · 首包前必做 #06b:
 * user-facing "Badge / Badges" copy reads Keepsake / Keepsakes
 * (zh 同行珍藏 / 成长珍藏, ja 記念の品) in the merged locale packs.
 * Base en/zh/ja.json stay frozen; base-only keys are overridden by
 * slices/keepsake-copy-unification.json.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { mergeLocalePack } from './mergeLocaleSlices.js';

const here = dirname(fileURLToPath(import.meta.url));
const slicesDir = join(here, 'slices');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const bases = {
  en: readJson(join(here, 'en.json')),
  zh: readJson(join(here, 'zh.json')),
  ja: readJson(join(here, 'ja.json'))
};
const slices = readdirSync(slicesDir)
  .filter((name) => name.endsWith('.json'))
  .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));
const merged = mergeLocalePack(bases, slices);
const dict = merged.dictionaries;

/** Base-only keys overridden by the dedicated keepsake slice. */
const BASE_OVERRIDES = {
  FOCUS_CIRCLE_IDENTITY_BADGE_LABEL: ['Keepsake (optional)', '同行珍藏（可选）', '記念の品（任意）'],
  TIP_BADGES_EMPTY: ['Kindness keepsakes appear here after you tip.', '打赏后，善意同行珍藏会出现在这里。', 'ご支援のあと、ここに親切の記念の品が現れます。'],
  TIP_BADGES_CARD_NOTE: ['Tap a keepsake to download the full-resolution image.', '点按同行珍藏可下载高清原图。', '記念の品をタップすると高解像度画像を保存できます。'],
  TIP_BADGES_DOWNLOAD_HINT: ['Tap to save a keepsake image', '点按即可保存同行珍藏图片', 'タップで記念の品の画像を保存'],
  TIP_BADGES_DOWNLOAD_ONE: ['Download this kindness keepsake', '下载这枚善意同行珍藏', 'この親切の記念の品をダウンロード'],
  SANCTUARY_BADGES_DOWNLOAD_HINT: ['Tap to save a prestige keepsake', '点按可保存尊贵同行珍藏', 'タップで記念の品の画像を保存'],
  SANCTUARY_BADGES_DOWNLOAD_ONE: ['Download this Sanctuary keepsake', '下载这枚圣所同行珍藏', 'このサンクチュアリの記念の品をダウンロード'],
  SANCTUARY_BADGES_CARD_NOTE: ['Tap a keepsake to download the full-resolution image.', '点按同行珍藏可下载高清原图。', '記念の品をタップすると高解像度画像を保存できます。'],
  SUPPORT_TEA_BENEFIT_3: ['A small kindness keepsake beside Yin — no unlocks', '阿寅身旁一枚善意小同行珍藏 — 不解锁内容', '阿寅のそばの小さな親切の記念の品 — 解除なし'],
  LOCAL_DATA_CAT_TIP_KINDNESS_BADGES: ['Kindness keepsakes', '感恩同行珍藏', '感謝の記念の品'],
  LOCAL_DATA_CAT_SANCTUARY_BADGES: ['Sanctuary keepsakes', '圣域同行珍藏', '聖域の記念の品']
};

/** Keys that already live in an existing slice and were updated in place. */
const SLICE_KEYS = {
  MENU_ROW_HINT_PRACTICE_MARKS: ['Earned marks and keepsakes', '已获得的成长珍藏', '獲得したしるしと記念の品'],
  PRACTICE_MARKS_PANEL_DOWNLOAD_HINT: [null, '点击成长珍藏可保存为图片。', null],
  HELP_CENTER_ARTICLE_KB_FUNC_0035_TITLE: ['Downloading a Focus Coin keepsake', '下载寅币同行珍藏', 'コイン風の記念の品の保存'],
  HELP_CENTER_ARTICLE_KB_FUNC_0036_TITLE: ['Downloading your keepsake', '下载我的同行珍藏', '記念の品をダウンロード'],
  HELP_CENTER_ARTICLE_HELP_BADGE_NOT_COIN_TITLE: ['Keepsakes are not focus coins', '同行珍藏不能当寅币花', '記念の品はコインではない']
};

const LOCALES = ['en', 'zh', 'ja'];
const OLD_WORD = /\bbadges?\b|徽章|バッジ|徽標/i;

test('locale slices merge cleanly', () => {
  assert.deepEqual(merged.errors, []);
});

test('base-only badge keys are overridden to keepsake copy by keepsake-copy-unification.json', () => {
  const slice = slices.find((s) => s.filename === 'keepsake-copy-unification.json');
  assert.ok(slice, 'keepsake-copy-unification.json missing');
  const keys = Object.keys(BASE_OVERRIDES);
  assert.equal(keys.length, 11);
  assert.deepEqual(Object.keys(slice.data.en).sort(), [...keys].sort());
  for (const key of keys) {
    LOCALES.forEach((loc, i) => {
      assert.equal(dict[loc][key], BASE_OVERRIDES[key][i], `${loc}.${key}`);
      assert.equal(slice.data[loc][key], BASE_OVERRIDES[key][i], `slice ${loc}.${key}`);
    });
  }
});

test('badge keys that live in existing slices read keepsake copy', () => {
  for (const [key, expected] of Object.entries(SLICE_KEYS)) {
    LOCALES.forEach((loc, i) => {
      if (expected[i] === null) return;
      assert.equal(dict[loc][key], expected[i], `${loc}.${key}`);
    });
  }
});

test('merged EN/ZH/JA packs have no user-facing badge / 徽章 / バッジ residue', () => {
  const residue = [];
  for (const loc of LOCALES) {
    for (const [key, value] of Object.entries(dict[loc])) {
      if (OLD_WORD.test(value)) residue.push(`${loc}.${key}: ${value.slice(0, 80)}`);
    }
  }
  assert.deepEqual(residue, []);
});

test('frozen base dictionaries are not edited (overrides live in the slice)', () => {
  assert.equal(bases.en.TIP_BADGES_DOWNLOAD_ONE, 'Download this kindness badge');
  assert.equal(bases.zh.TIP_BADGES_DOWNLOAD_ONE, '下载这枚善意徽章');
  assert.equal(bases.ja.TIP_BADGES_DOWNLOAD_ONE, 'この親切バッジをダウンロード');
});
