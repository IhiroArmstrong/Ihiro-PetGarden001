/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Chinese VOICE_INPUT_* copy: slices/voice-input-ja.json overrides the zh base,
 * and its zh section must be Simplified Chinese product copy with no English
 * sentence residue. Placeholders must match en and ja.
 *
 * zh.json itself is a frozen base ledger (check-locale-slices refuses edits mixed
 * with slice changes), so this test locks the merged / loaded zh copy that users
 * actually see, and records that the slice owns every VOICE_INPUT_* key.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import { tInLocale } from './i18n.js';

const VOICE_KEYS = [
  'VOICE_INPUT_SPEAK_TO_TYPE',
  'VOICE_INPUT_SPEAK_TO_TYPE_ARIA',
  'VOICE_INPUT_SPEAK_AGAIN',
  'VOICE_INPUT_SPEAK_AGAIN_ARIA',
  'VOICE_INPUT_LISTENING',
  'VOICE_INPUT_TRANSCRIBING',
  'VOICE_INPUT_STOP',
  'VOICE_INPUT_STOP_ARIA',
  'VOICE_INPUT_ERROR_GENERIC',
  'VOICE_INPUT_ERROR_NO_SPEECH',
  'VOICE_INPUT_TRUNCATED',
  'VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE',
  'VOICE_INPUT_ERROR_PERMISSION'
];

const here = dirname(fileURLToPath(import.meta.url));
const slicesDir = join(here, 'slices');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const voiceSlice = readJson(join(slicesDir, 'voice-input-ja.json'));
const zhBase = readJson(join(here, 'zh.json'));

function mergedFromDisk() {
  const bases = {
    en: readJson(join(here, 'en.json')),
    zh: zhBase,
    ja: readJson(join(here, 'ja.json'))
  };
  const all = readdirSync(slicesDir)
    .filter((name) => /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(name))
    .sort()
    .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));
  return mergeLocalePack(bases, all);
}

function placeholders(value) {
  return [...String(value).matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();
}

const HAN = /\p{Script=Han}/u;
// Two or more ASCII words in a row = an English phrase left untranslated.
const ENGLISH_PHRASE = /[A-Za-z]+(?:[\s'’]+[A-Za-z]+)+/;

test('zh voice input: slice owns all 13 VOICE_INPUT_* keys in en/zh/ja', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    assert.deepEqual(Object.keys(voiceSlice[locale]).sort(), [...VOICE_KEYS].sort(), locale);
  }
});

test('zh voice input: merged zh dictionary and real loader resolve the Chinese slice text', () => {
  const { dictionaries, errors } = mergedFromDisk();
  assert.equal(errors.length, 0, errors.join('; '));
  for (const key of VOICE_KEYS) {
    assert.equal(dictionaries.zh[key], voiceSlice.zh[key], 'merged zh.' + key);
    assert.equal(tInLocale('zh', key), voiceSlice.zh[key], 'tInLocale zh.' + key);
  }
});

test('zh voice input: every zh VOICE_INPUT_* value is Chinese with no English phrase residue', () => {
  for (const key of VOICE_KEYS) {
    const value = tInLocale('zh', key);
    assert.equal(typeof value, 'string', key);
    assert.notEqual(value, key, key + ' missing');
    assert.match(value, HAN, key + ' has no Chinese characters: ' + value);
    assert.doesNotMatch(value, ENGLISH_PHRASE, key + ' still has an English phrase: ' + value);
    assert.notEqual(value, voiceSlice.en[key], key + ' still equals the English copy');
  }
});

test('zh voice input: placeholders match en and ja exactly', () => {
  for (const key of VOICE_KEYS) {
    const zh = placeholders(voiceSlice.zh[key]);
    assert.deepEqual(zh, placeholders(voiceSlice.en[key]), key + ' vs en');
    assert.deepEqual(zh, placeholders(voiceSlice.ja[key]), key + ' vs ja');
    assert.deepEqual(placeholders(tInLocale('zh', key)), placeholders(tInLocale('en', key)), key + ' loaded');
  }
});

test('zh voice input: en and ja slice copy stay unchanged by the zh localization', () => {
  assert.equal(voiceSlice.en.VOICE_INPUT_SPEAK_TO_TYPE, 'Speak to type');
  assert.equal(voiceSlice.ja.VOICE_INPUT_SPEAK_TO_TYPE, '音声で入力');
  assert.equal(tInLocale('en', 'VOICE_INPUT_SPEAK_TO_TYPE'), 'Speak to type');
  assert.equal(tInLocale('ja', 'VOICE_INPUT_SPEAK_TO_TYPE'), '音声で入力');
});

test('zh voice input: zh.json base keys that exist are shadowed by the slice', () => {
  const baseKeys = Object.keys(zhBase).filter((k) => k.startsWith('VOICE_INPUT_'));
  assert.ok(baseKeys.length > 0);
  for (const key of baseKeys) {
    assert.ok(VOICE_KEYS.includes(key), 'unexpected zh.json key ' + key);
    assert.equal(tInLocale('zh', key), voiceSlice.zh[key], key);
  }
});
