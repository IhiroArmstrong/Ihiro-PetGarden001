/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// TODO-004: brand-human-within-tagline.json must be registered in the
// (tracked) locale slice index so EN/JA/ZH copy loads outside Vite/npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from '../mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../localeSliceModules.js';
import slice from './brand-human-within-tagline.json' with { type: 'json' };

const here = dirname(fileURLToPath(import.meta.url));

function loadMerged() {
  const localesDir = join(here, '..');
  const bases = {
    en: JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8')),
    zh: JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8')),
    ja: JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'))
  };
  const { dictionaries, errors } = mergeLocalePack(bases, LOCALE_SLICES);
  assert.equal(errors.length, 0, errors.join('; '));
  return dictionaries;
}

test('brand-human-within-tagline slice is registered in localeSliceModules', () => {
  const names = LOCALE_SLICES.map((entry) => entry.filename);
  assert.ok(
    names.includes('brand-human-within-tagline.json'),
    'brand-human-within-tagline.json missing from LOCALE_SLICES'
  );
});

test('every slice file on disk is registered in localeSliceModules', () => {
  const source = readFileSync(
    join(here, '..', 'localeSliceModules.js'),
    'utf8'
  );
  const registered = new Set(
    [...source.matchAll(/\.\/slices\/([a-z0-9-]+\.json)/g)].map((m) => m[1])
  );
  const onDisk = readdirSync(here).filter((name) =>
    /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(name)
  );
  const missing = onDisk.filter((name) => !registered.has(name));
  assert.deepEqual(missing, []);
});

test('brand tagline copy loads for EN / JA / ZH from the merged pack', () => {
  const merged = loadMerged();
  for (const locale of ['en', 'ja', 'zh']) {
    assert.equal(
      merged[locale].BRAND_HUMAN_WITHIN_TAGLINE,
      slice[locale].BRAND_HUMAN_WITHIN_TAGLINE,
      locale
    );
    assert.equal(
      merged[locale].WHY_SAMATIA_DECK_COVER_CONTINUE,
      slice[locale].WHY_SAMATIA_DECK_COVER_CONTINUE,
      locale
    );
  }
});
