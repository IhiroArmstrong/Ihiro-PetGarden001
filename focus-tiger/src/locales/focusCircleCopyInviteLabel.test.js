/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle invite copy button label: the button now copies the full invite
 * text (gentle explanation + link), so its label is overridden by
 * slices/focus-circle-copy-invite-label.json to "Copy invite" / "复制邀请" /
 * "招待をコピー" instead of the old code-only wording.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import { tInLocale } from './i18n.js';
import slice from './slices/focus-circle-copy-invite-label.json' with { type: 'json' };

const KEY = 'PRIVACY_SHEET_FOCUS_CIRCLE_COPY';
const LOCALES = ['en', 'zh', 'ja'];
const EXPECTED = { en: 'Copy invite', zh: '复制邀请', ja: '招待をコピー' };
const OLD = { en: 'Copy invite code', zh: '复制暗号', ja: '合言葉をコピー' };

const here = dirname(fileURLToPath(import.meta.url));
const slicesDir = join(here, 'slices');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

test('copy invite label: slice owns only PRIVACY_SHEET_FOCUS_CIRCLE_COPY in en/zh/ja', () => {
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(slice[locale]).sort(), [KEY], locale);
    assert.equal(slice[locale][KEY], EXPECTED[locale], locale);
  }
});

test('copy invite label: only this slice overrides the key, and the merge is clean', () => {
  const bases = {
    en: readJson(join(here, 'en.json')),
    zh: readJson(join(here, 'zh.json')),
    ja: readJson(join(here, 'ja.json'))
  };
  const all = readdirSync(slicesDir)
    .filter((name) => /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(name))
    .sort()
    .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));
  const owners = all
    .filter((s) => LOCALES.some((l) => s.data?.[l] && Object.hasOwn(s.data[l], KEY)))
    .map((s) => s.filename);
  assert.deepEqual(owners, ['focus-circle-copy-invite-label.json']);
  const { dictionaries, errors } = mergeLocalePack(bases, all);
  assert.equal(errors.length, 0, errors.join('; '));
  for (const locale of LOCALES) {
    assert.equal(dictionaries[locale][KEY], EXPECTED[locale], locale);
  }
});

test('copy invite label: real locale loader resolves the new label in en/zh/ja', () => {
  for (const locale of LOCALES) {
    const value = tInLocale(locale, KEY);
    assert.equal(value, EXPECTED[locale], locale);
    assert.notEqual(value, OLD[locale], locale + ' still shows the code-only label');
  }
});
