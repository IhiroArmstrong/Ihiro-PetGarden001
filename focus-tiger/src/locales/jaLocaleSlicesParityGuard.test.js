/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Guard: merged EN/JA locale parity (bases + slices) and ja copy fixed in
// fix/p2-ja-locale-slices-parity-audit must not regress.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import {
  listExtraJaKeys,
  listJaEqualToEn,
  listJaMissingJapaneseScript,
  listMissingJaKeys
} from './jaCopyGuards.js';

const localesDir = new URL('./', import.meta.url);
const slicesDir = new URL('./slices/', import.meta.url);

function readJson(url) {
  return JSON.parse(readFileSync(url, 'utf8'));
}

function loadMerged() {
  const bases = {
    en: readJson(new URL('en.json', localesDir)),
    zh: readJson(new URL('zh.json', localesDir)),
    ja: readJson(new URL('ja.json', localesDir))
  };
  const slices = readdirSync(slicesDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((filename) => ({ filename, data: readJson(new URL(filename, slicesDir)) }));
  return { bases, slices, merged: mergeLocalePack(bases, slices) };
}

/** Placeholder tokens: {name}, {{name}}, ${name}, %s / %d. */
function placeholders(value) {
  return [...String(value).matchAll(/\$\{[^}]*\}|\{\{?[^{}]*\}?\}|%[sd]/g)]
    .map((m) => m[0].replace(/\s+/g, ''))
    .sort();
}

/**
 * Placeholder gaps that are intentional: Japanese has no singular/plural unit,
 * so the unit word is written inline (分) instead of {minuteUnit}.
 */
const INTENTIONAL_PLACEHOLDER_DIFFS = new Set(['SESSION_END_OBSERVED_MINUTES']);

describe('ja locale parity guard (merged bases + slices)', () => {
  const { bases, slices, merged } = loadMerged();
  const en = merged.dictionaries.en;
  const ja = merged.dictionaries.ja;

  it('slices merge without errors', () => {
    assert.deepEqual(merged.errors, []);
    assert.ok(slices.length > 0);
  });

  it('every en key exists in ja and ja has no extra keys', () => {
    assert.deepEqual(listMissingJaKeys(en, ja), []);
    assert.deepEqual(listExtraJaKeys(en, ja), []);
    assert.deepEqual(listMissingJaKeys(bases.en, bases.ja), []);
  });

  it('no ja value is empty or blank', () => {
    const empty = Object.keys(ja).filter(
      (key) => typeof ja[key] !== 'string' || ja[key].trim().length === 0
    );
    assert.deepEqual(empty, []);
  });

  it('each slice keeps identical key sets across en, zh and ja', () => {
    for (const slice of slices) {
      const enKeys = Object.keys(slice.data.en || {}).sort();
      for (const locale of ['zh', 'ja']) {
        assert.deepEqual(
          Object.keys(slice.data[locale] || {}).sort(),
          enKeys,
          `${slice.filename}: ${locale} keys differ from en`
        );
      }
    }
  });

  it('en and ja use the same placeholder set for every key', () => {
    const mismatches = Object.keys(en)
      .filter((key) => key in ja && !INTENTIONAL_PLACEHOLDER_DIFFS.has(key))
      .filter((key) => placeholders(en[key]).join(',') !== placeholders(ja[key]).join(','));
    assert.deepEqual(mismatches, []);
  });

  it('the intentional {minuteUnit} omission stays a Japanese inline unit', () => {
    assert.match(en.SESSION_END_OBSERVED_MINUTES, /\{minuteUnit\}/);
    assert.doesNotMatch(ja.SESSION_END_OBSERVED_MINUTES, /\{minuteUnit\}/);
    assert.match(ja.SESSION_END_OBSERVED_MINUTES, /\{minutes\}\s*分/);
  });

  it('ja values are not English placeholders and contain Japanese script', () => {
    assert.deepEqual(listJaEqualToEn(en, ja), []);
    assert.deepEqual(listJaMissingJapaneseScript(ja), []);
  });
});

describe('ja copy fixed by ja-locale-slices-parity-audit does not regress', () => {
  const { ja } = loadMerged().merged.dictionaries;

  it('GROWTH_JOURNAL_ASK_BODY names the privacy page in Japanese', () => {
    assert.doesNotMatch(ja.GROWTH_JOURNAL_ASK_BODY, /\bPrivacy\b/);
    assert.match(ja.GROWTH_JOURNAL_ASK_BODY, /プライバシー/);
  });

  it('PRIVACY_SHEET_DEFAULT_STORAGE names the privacy page in Japanese', () => {
    assert.doesNotMatch(ja.PRIVACY_SHEET_DEFAULT_STORAGE, /\bPrivacy\b/);
    assert.match(ja.PRIVACY_SHEET_DEFAULT_STORAGE, /「プライバシー」/);
  });

  it('RITUAL_RECIPE_EDIT_FOCUS label is Japanese', () => {
    assert.doesNotMatch(ja.RITUAL_RECIPE_EDIT_FOCUS, /\bFocus\b/);
    assert.match(ja.RITUAL_RECIPE_EDIT_FOCUS, /集中/);
  });

  it('CLOUD_PRESENCE_NETWORK_HINT names the circle in Japanese', () => {
    assert.doesNotMatch(ja.CLOUD_PRESENCE_NETWORK_HINT, /\bCircle\b/);
    assert.match(ja.CLOUD_PRESENCE_NETWORK_HINT, /私の輪/);
  });

  it('WALLPAPER_SAVE_NOTE names Sanctuary in Japanese', () => {
    assert.doesNotMatch(ja.WALLPAPER_SAVE_NOTE, /\bPass\b/);
    assert.match(ja.WALLPAPER_SAVE_NOTE, /サンクチュアリ/);
  });
});
