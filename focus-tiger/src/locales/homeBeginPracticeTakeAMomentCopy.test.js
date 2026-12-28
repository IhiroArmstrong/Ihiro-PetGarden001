/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Home primary CTA copy: "Begin Practice" -> "Take a Moment" (JA ひと息つく, ZH 停一拍).
// Locks the merged runtime value of HOME_BEGIN_PRACTICE in EN / ZH / JA, and that
// the wide + narrow home shells still label the CTA (and its aria-label) from it.
// Reads slice files from disk so it does not depend on the generated slice index.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';

const here = dirname(fileURLToPath(import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const slicesDir = join(here, 'slices');
const slices = readdirSync(slicesDir)
  .filter((name) => name.endsWith('.json'))
  .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));

const { dictionaries, errors } = mergeLocalePack(
  {
    en: readJson(join(here, 'en.json')),
    zh: readJson(join(here, 'zh.json')),
    ja: readJson(join(here, 'ja.json'))
  },
  slices
);

const EXPECTED = {
  en: 'Take a Moment',
  zh: '停一拍',
  ja: 'ひと息つく'
};

const OLD = {
  en: 'Begin Practice',
  zh: '开始练习',
  ja: '練習をはじめる'
};

describe('home primary CTA copy HOME_BEGIN_PRACTICE', () => {
  it('merges locale slices without errors', () => {
    assert.deepEqual(errors, []);
  });

  for (const locale of ['en', 'zh', 'ja']) {
    it(`merged ${locale} HOME_BEGIN_PRACTICE is "${EXPECTED[locale]}"`, () => {
      assert.equal(dictionaries[locale].HOME_BEGIN_PRACTICE, EXPECTED[locale]);
      assert.notEqual(dictionaries[locale].HOME_BEGIN_PRACTICE, OLD[locale]);
    });
  }

  it('only home-begin-practice.json owns HOME_BEGIN_PRACTICE', () => {
    const owners = slices
      .filter((slice) =>
        ['en', 'zh', 'ja'].some(
          (locale) => slice.data?.[locale] && 'HOME_BEGIN_PRACTICE' in slice.data[locale]
        )
      )
      .map((slice) => slice.filename);
    assert.deepEqual(owners, ['home-begin-practice.json']);
  });

  it('wide and narrow home shells label the CTA and its aria-label from HOME_BEGIN_PRACTICE', () => {
    for (const file of ['WideIdleMoreMenu.js', 'NarrowIdleShell.js']) {
      const src = readFileSync(join(here, '..', 'ui', file), 'utf8');
      assert.match(src, /const beginLabel = t\('HOME_BEGIN_PRACTICE'\);/, file);
      assert.match(src, /beginPracticeBtn\.textContent = beginLabel;/, file);
      assert.match(src, /'aria-label',\s*beginLabel/, file);
    }
  });

  it('keeps the generic custom-ritual "Begin practice" button unchanged', () => {
    const rituals = readJson(join(slicesDir, 'custom-rituals-library.json'));
    assert.equal(rituals.en.CUSTOM_RITUALS_START, 'Begin practice');
  });
});
