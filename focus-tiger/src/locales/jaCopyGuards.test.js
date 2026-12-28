/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unit · jaCopyGuards (parity / script / placeholder helpers for i18n:sync).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasJapaneseScript,
  isJaProperNounAllowlisted,
  listJaEqualToEn,
  listJaMissingJapaneseScript,
  listMissingJaKeys
} from './jaCopyGuards.js';

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';

const localesHere = dirname(fileURLToPath(import.meta.url));

test('hasJapaneseScript accepts kana and kanji-only labels', () => {
  assert.equal(hasJapaneseScript('到着'), true);
  assert.equal(hasJapaneseScript('回復'), true);
  assert.equal(hasJapaneseScript('正直チェックイン'), true);
  assert.equal(hasJapaneseScript('フォーカス'), true);
  assert.equal(hasJapaneseScript('Honesty Check-in'), false);
  assert.equal(hasJapaneseScript('Arrive'), false);
  assert.equal(hasJapaneseScript('Focus Tiger'), false);
});

test('designer kana-only rule would reject kanji labels — we intentionally allow kanji', () => {
  // Regression note for product review: do not require hiragana/katakana alone.
  assert.equal(/[\u3040-\u309F\u30A0-\u30FF]/.test('到着'), false);
  assert.equal(hasJapaneseScript('到着'), true);
});

test('listMissingJaKeys / equal-en / missing-script', () => {
  const en = {
    A: 'Hello',
    B: 'World',
    APP_TITLE: 'Focus Tiger',
    AMBIENT_TRACK_RAIN: 'Rain'
  };
  const ja = {
    A: 'こんにちは',
    B: 'World',
    APP_TITLE: 'Focus Tiger',
    AMBIENT_TRACK_RAIN: 'Rain',
    C: '余分'
  };
  assert.deepEqual(listMissingJaKeys({ ...en, NEW: 'x' }, ja), ['NEW']);
  assert.deepEqual(listJaEqualToEn(en, ja), ['B']);
  assert.deepEqual(listJaMissingJapaneseScript({ X: 'Only Latin' }), ['X']);
  assert.deepEqual(listJaMissingJapaneseScript({ Y: '到着' }), []);
  assert.equal(isJaProperNounAllowlisted('APP_TITLE'), true);
  assert.equal(isJaProperNounAllowlisted('AMBIENT_TRACK_X'), true);
  assert.equal(isJaProperNounAllowlisted('HINT_APP_PURPOSE_COLOPHON_BYLINE'), true);
  assert.equal(isJaProperNounAllowlisted('BTN_FOCUS_START'), false);
});

// Testie T31 O-1: the Japanese Practice imprints tab and its help article
// read 記念の印 (restrained keepsake tone), never the medal-like 勲章の印.
// ja.json is a frozen base, so the tab label is overridden by
// slices/ja-keepsake-imprints-copy.json; the guard checks the merged pack.
const JA_IMPRINTS_RESIDUE = '勲章';

function readLocaleJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function loadMergedJaPack() {
  const slices = readdirSync(join(localesHere, 'slices'))
    .filter((name) => name.endsWith('.json'))
    .map((filename) => ({
      filename,
      data: readLocaleJson(join(localesHere, 'slices', filename))
    }));
  return mergeLocalePack(
    {
      en: readLocaleJson(join(localesHere, 'en.json')),
      zh: readLocaleJson(join(localesHere, 'zh.json')),
      ja: readLocaleJson(join(localesHere, 'ja.json'))
    },
    slices
  );
}

test('merged Japanese user-facing copy has no 勲章 residue (T31 O-1)', () => {
  const merged = loadMergedJaPack();
  assert.deepEqual(merged.errors, []);
  const residue = Object.entries(merged.dictionaries.ja)
    .filter(([, value]) => typeof value === 'string' && value.includes(JA_IMPRINTS_RESIDUE))
    .map(([key, value]) => `ja.${key}: ${value.slice(0, 60)}`);
  assert.deepEqual(residue, []);
});

test('Japanese slice values have no 勲章 residue (T31 O-1)', () => {
  const residue = [];
  for (const name of readdirSync(join(localesHere, 'slices')).filter((n) => n.endsWith('.json'))) {
    const ja = readLocaleJson(join(localesHere, 'slices', name)).ja || {};
    for (const [key, value] of Object.entries(ja)) {
      if (typeof value === 'string' && value.includes(JA_IMPRINTS_RESIDUE)) {
        residue.push(`${name} ja.${key}`);
      }
    }
  }
  assert.deepEqual(residue, []);
});

test('Practice imprints tab and help article read 記念の印 in Japanese', () => {
  const ja = loadMergedJaPack().dictionaries.ja;
  assert.equal(ja.YIN_COIN_TAB_IMPRINTS, '記念の印');
  assert.equal(ja.HELP_CENTER_ARTICLE_KB_FUNC_0063_TITLE, '記念の印');
  assert.ok(ja.HELP_CENTER_ARTICLE_KB_FUNC_0063_BODY.includes('「記念の印」タブ'));
  const slice = readLocaleJson(join(localesHere, 'slices', 'ja-keepsake-imprints-copy.json'));
  // EN / ZH tab labels stay exactly as the frozen bases.
  assert.equal(slice.en.YIN_COIN_TAB_IMPRINTS, readLocaleJson(join(localesHere, 'en.json')).YIN_COIN_TAB_IMPRINTS);
  assert.equal(slice.zh.YIN_COIN_TAB_IMPRINTS, readLocaleJson(join(localesHere, 'zh.json')).YIN_COIN_TAB_IMPRINTS);
});
