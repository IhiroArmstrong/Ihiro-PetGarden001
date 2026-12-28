/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { mergeLocalePack } from '../locales/mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../locales/localeSliceModules.js';

const here = dirname(fileURLToPath(import.meta.url));

function read(rel) {
  return readFileSync(join(here, rel), 'utf8');
}

function mergedDictionaries() {
  const bases = {
    en: JSON.parse(read('../locales/en.json')),
    zh: JSON.parse(read('../locales/zh.json')),
    ja: JSON.parse(read('../locales/ja.json'))
  };
  const merged = mergeLocalePack(bases, LOCALE_SLICES);
  assert.deepEqual(merged.errors, []);
  return merged.dictionaries;
}

describe('JA Support and Why Samatia polish (T56)', () => {
  it('scopes Japanese phrase wrapping to Support card copy, footer, and CTAs', () => {
    const src = read('./SupportYinModalUI.js');
    assert.match(src, /:lang\(ja\) \.yin-support-card__blurb/);
    assert.match(src, /:lang\(ja\) \.yin-support-card__benefits/);
    assert.match(src, /:lang\(ja\) \.yin-support-modal__desktop-ram/);
    assert.match(src, /:lang\(ja\) \.yin-support-card__cta/);
    assert.match(src, /word-break:\s*auto-phrase/);
    assert.match(src, /overflow-wrap:\s*anywhere/);
    assert.match(src, /line-break:\s*strict/);
    assert.match(
      src,
      /:lang\(ja\) \.yin-support-card__cta \{[\s\S]*?white-space:\s*nowrap/
    );
    assert.match(src, /:lang\(ja\) \.yin-support-modal \{[\s\S]*?width:\s*min\(980px/);
    assert.match(src, /width:\s*min\(720px, calc\(100vw - 28px\)\)/);
  });

  it('scopes Japanese phrase wrapping to Why Samatia headings, lead, and body', () => {
    const src = read('./WhySamatiaDeckUI.js');
    assert.match(src, /:lang\(ja\) \.why-samatia-deck__title/);
    assert.match(src, /:lang\(ja\) \.why-samatia-deck__body/);
    assert.match(src, /:lang\(ja\) \.why-samatia-deck__cover-title/);
    assert.match(src, /word-break:\s*auto-phrase/);
    assert.match(src, /overflow-wrap:\s*anywhere/);
    assert.match(src, /line-break:\s*strict/);
  });

  it('resolves the merged JA Support title to 応援とアンロック without changing EN or ZH', () => {
    const dict = mergedDictionaries();
    assert.equal(dict.ja.SUPPORT_MODAL_TITLE, '応援とアンロック');
    assert.equal(dict.ja.SUPPORT_MODAL_TITLE.includes('解除'), false);
    assert.equal(dict.en.SUPPORT_MODAL_TITLE, 'Support & unlock');
    assert.equal(dict.zh.SUPPORT_MODAL_TITLE, '支持与解锁');
    const frozenJa = JSON.parse(read('../locales/ja.json'));
    assert.equal(frozenJa.SUPPORT_MODAL_TITLE, '応援と解除');
  });
});
