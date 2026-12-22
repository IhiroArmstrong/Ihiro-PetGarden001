/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TEA_GIFT_ART } from './artEditionCatalog.js';
import {
  TEA_GIFT_ART_JA,
  resolveTeaGiftArtCopy
} from './teaGiftArtLocaleCopy.js';
import { MUSTARD_SEED_SEAL_CASES } from './mustardSeedSeal.js';
import { mustardSeedSealPoemLinesForExport } from './saveMustardSeedSealImage.js';
import {
  MEMORIAL_SEAL_DIRECTORY,
  formatMemorialSealAttribution,
  memorialSealEntryToVerseCase
} from './memorialSealDirectory.js';
import { hasJapaneseScript } from '../locales/jaCopyGuards.js';

const LATIN_WORD = /[A-Za-z]{2,}/;
const KANA = /[\u3040-\u30ff]/;

function assertJapanese(text, label) {
  assert.equal(typeof text, 'string', `${label} is a string`);
  assert.ok(text.trim() !== '', `${label} is not empty`);
  assert.ok(hasJapaneseScript(text), `${label} contains Japanese script: ${text}`);
  assert.ok(!LATIN_WORD.test(text), `${label} has no English words: ${text}`);
}

describe('Tea gift picture copy (Tip Jar) in Japanese', () => {
  for (const locale of ['ja', 'ja-JP']) {
    it(`${locale}: caption, name and story are Japanese, not the English fallback`, () => {
      const copy = resolveTeaGiftArtCopy(locale);
      assertJapanese(copy.caption, 'caption');
      assertJapanese(copy.name, 'name');
      assertJapanese(copy.story, 'story');
      assert.notEqual(copy.name, TEA_GIFT_ART.nameEn);
      assert.notEqual(copy.story, TEA_GIFT_ART.storyEn);
      assert.notEqual(copy.caption, TEA_GIFT_ART.captionEn);
      assert.deepEqual(copy, {
        caption: TEA_GIFT_ART_JA.captionJa,
        name: TEA_GIFT_ART_JA.nameJa,
        story: TEA_GIFT_ART_JA.storyJa
      });
    });
  }

  it('en and other non-zh locales keep the English copy', () => {
    for (const locale of ['en', 'es', 'de', '']) {
      assert.deepEqual(resolveTeaGiftArtCopy(locale), {
        caption: TEA_GIFT_ART.captionEn,
        name: TEA_GIFT_ART.nameEn,
        story: TEA_GIFT_ART.storyEn
      });
    }
  });

  it('zh keeps the Chinese copy', () => {
    assert.deepEqual(resolveTeaGiftArtCopy('zh'), {
      caption: TEA_GIFT_ART.captionZh,
      name: TEA_GIFT_ART.nameZh,
      story: TEA_GIFT_ART.storyZh
    });
  });
});

describe('Mustard-seed seal export poem lines in Japanese', () => {
  for (const locale of ['ja', 'ja-JP']) {
    it(`${locale}: every case exports the Japanese poem with kana, English secondary, no Chinese-only primary`, () => {
      assert.equal(MUSTARD_SEED_SEAL_CASES.length, 5);
      for (const verse of MUSTARD_SEED_SEAL_CASES) {
        const lines = mustardSeedSealPoemLinesForExport(verse.id, locale);
        assert.deepEqual(lines.primaryLines, [...verse.poemJa], `${verse.id} primary`);
        assert.deepEqual(lines.secondaryLines, [...verse.poemEn], `${verse.id} secondary`);
        assert.ok(lines.primaryLines.some((l) => KANA.test(l)), `${verse.id} primary has kana`);
        assert.notDeepEqual(lines.primaryLines, [...verse.poemEn]);
      }
    });
  }

  it('en keeps English primary and Chinese secondary', () => {
    for (const verse of MUSTARD_SEED_SEAL_CASES) {
      const lines = mustardSeedSealPoemLinesForExport(verse.id, 'en');
      assert.deepEqual(lines.primaryLines, [...verse.poemEn]);
      assert.deepEqual(lines.secondaryLines, [...verse.poemZh]);
    }
  });

  it('zh keeps Chinese primary and English secondary', () => {
    for (const verse of MUSTARD_SEED_SEAL_CASES) {
      const lines = mustardSeedSealPoemLinesForExport(verse.id, 'zh');
      assert.deepEqual(lines.primaryLines, [...verse.poemZh]);
      assert.deepEqual(lines.secondaryLines, [...verse.poemEn]);
    }
  });

  it('unknown case id still returns empty lines for ja', () => {
    assert.deepEqual(mustardSeedSealPoemLinesForExport('nope', 'ja'), {
      primaryLines: [],
      secondaryLines: []
    });
  });
});

describe('Memorial seal attribution in Japanese', () => {
  it('every directory entry carries a Japanese attribution', () => {
    assert.ok(MEMORIAL_SEAL_DIRECTORY.length >= 17);
    for (const entry of MEMORIAL_SEAL_DIRECTORY) {
      assertJapanese(entry.attributionJa, `${entry.id} attributionJa`);
      assert.equal(
        memorialSealEntryToVerseCase(entry).attributionJa,
        entry.attributionJa
      );
    }
  });

  for (const locale of ['ja', 'ja-JP']) {
    it(`${locale}: archive attribution line is Japanese instead of Chinese · English`, () => {
      for (const entry of MEMORIAL_SEAL_DIRECTORY) {
        const line = formatMemorialSealAttribution(entry, locale);
        assert.equal(line, entry.attributionJa);
        assertJapanese(line, `${entry.id} attribution`);
      }
    });
  }

  it('without locale, en and zh keep the previous Chinese · English line', () => {
    for (const entry of MEMORIAL_SEAL_DIRECTORY) {
      const zh = entry.attributionZh?.trim();
      const en = entry.attributionEn?.trim();
      const expected = zh && en ? `${zh} · ${en}` : en || zh || '';
      assert.equal(formatMemorialSealAttribution(entry), expected);
      assert.equal(formatMemorialSealAttribution(entry, 'en'), expected);
      assert.equal(formatMemorialSealAttribution(entry, 'zh'), expected);
    }
  });
});
