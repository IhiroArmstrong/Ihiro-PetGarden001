/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { mergeLocalePack } from '../mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../localeSliceModules.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => JSON.parse(readFileSync(join(here, '..', name), 'utf8'));

describe('Support modal footer names Samatia Pro and Sanctuary Lifetime', () => {
  const { dictionaries } = mergeLocalePack(
    { en: read('en.json'), zh: read('zh.json'), ja: read('ja.json') },
    LOCALE_SLICES
  );

  it('merged EN/ZH/JA footer has no retired companion add-on or $29.99 residue', () => {
    for (const loc of ['en', 'zh', 'ja']) {
      const note = dictionaries[loc].SUPPORT_WEB_LOCAL_AI_NOTE;
      assert.equal(typeof note, 'string', loc);
      assert.doesNotMatch(note, /companion add-on/i, loc);
      assert.doesNotMatch(note, /lifetime companion/i, loc);
      assert.doesNotMatch(note, /29\.99/, loc);
      assert.doesNotMatch(note, /终身加购|加购本机|追加購入|コンパニオン追加/, loc);
      assert.match(note, /Samatia Pro/, loc);
    }
  });

  it('merged footer names the lifetime Sanctuary in each language', () => {
    assert.match(
      dictionaries.en.SUPPORT_WEB_LOCAL_AI_NOTE,
      /Samatia Pro and Yin's Sanctuary \(Lifetime\)/
    );
    assert.match(dictionaries.zh.SUPPORT_WEB_LOCAL_AI_NOTE, /Samatia Pro 与阿寅的圣所（终身版）/);
    assert.match(dictionaries.ja.SUPPORT_WEB_LOCAL_AI_NOTE, /Samatia Pro と阿寅の聖域（生涯版）/);
  });

  it('Support modal still renders the footer from SUPPORT_WEB_LOCAL_AI_NOTE', () => {
    const src = readFileSync(join(here, '../../ui/SupportYinModalUI.js'), 'utf8');
    assert.match(src, /this\.webLocalAiNote\.textContent = t\('SUPPORT_WEB_LOCAL_AI_NOTE'\)/);
  });
});
