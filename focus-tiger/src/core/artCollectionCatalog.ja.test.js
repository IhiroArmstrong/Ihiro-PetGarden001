/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ART_COLLECTION_SHEETS,
  artSheetName,
  artSheetStory
} from './artCollectionCatalog.js';
import { ART_EDITION_SETS } from './artEditionCatalog.js';
import { hasJapaneseScript } from '../locales/jaCopyGuards.js';

const LATIN_WORD = /[A-Za-z]{2,}/;

function assertJapanese(text, label) {
  assert.equal(typeof text, 'string', `${label} is a string`);
  assert.ok(text.trim() !== '', `${label} is not empty`);
  assert.ok(hasJapaneseScript(text), `${label} contains Japanese script: ${text}`);
  assert.ok(!LATIN_WORD.test(text), `${label} has no English words: ${text}`);
}

describe('Art Collection edition copy in Japanese', () => {
  it('has exactly the four edition sets', () => {
    assert.deepEqual(
      ART_EDITION_SETS.map((set) => set.id),
      ['celadon-relief-five', 'cizhou-red-green-five', 'ge-crackle-1010-g1', 'ge-crackle-1010-g2']
    );
  });

  for (const locale of ['ja', 'ja-JP']) {
    it(`${locale}: all four set cards show Japanese name and story, not the English fallback`, () => {
      for (const set of ART_EDITION_SETS) {
        const name = artSheetName(locale, set);
        const story = artSheetStory(locale, set);
        assertJapanese(name, `${set.id} name`);
        assertJapanese(story, `${set.id} story`);
        assert.equal(name, set.nameJa);
        assert.equal(story, set.storyJa);
        assert.notEqual(name, set.nameEn);
        assert.notEqual(story, set.storyEn);
      }
    });

    it(`${locale}: every piece inside the four sets has a Japanese name and story`, () => {
      for (const set of ART_EDITION_SETS) {
        assert.equal(set.sheets.length, 5, `${set.id} has five pieces`);
        for (const piece of set.sheets) {
          assertJapanese(artSheetName(locale, piece), `${piece.id} name`);
          assertJapanese(artSheetStory(locale, piece), `${piece.id} story`);
        }
      }
    });
  }

  it('en: all four sets and their pieces keep the English strings', () => {
    for (const set of ART_EDITION_SETS) {
      assert.equal(artSheetName('en', set), set.nameEn);
      assert.equal(artSheetStory('en', set), set.storyEn);
      for (const piece of set.sheets) {
        assert.equal(artSheetName('en', piece), piece.nameEn);
        assert.equal(artSheetStory('en', piece), piece.storyEn);
      }
    }
    assert.equal(artSheetName('en', ART_EDITION_SETS[0]), 'Celadon relief five');
    assert.equal(artSheetName('en', ART_EDITION_SETS[2]), 'Ge crackle five (I)');
    assert.equal(artSheetName('en', ART_EDITION_SETS[3]), 'Ge crackle five (II)');
  });

  it('zh: all four sets and their pieces keep the Chinese strings', () => {
    for (const set of ART_EDITION_SETS) {
      assert.equal(artSheetName('zh', set), set.nameZh);
      assert.equal(artSheetStory('zh', set), set.storyZh);
      for (const piece of set.sheets) {
        assert.equal(artSheetName('zh', piece), piece.nameZh);
        assert.equal(artSheetStory('zh', piece), piece.storyZh);
      }
    }
    assert.equal(artSheetName('zh', ART_EDITION_SETS[0]), '青瓷浮雕五件');
    assert.equal(artSheetName('zh', ART_EDITION_SETS[2]), '哥窑开片五件（壹）');
  });

  it('other locales keep the previous English fallback', () => {
    for (const locale of ['es', 'de', 'fr', '', undefined]) {
      for (const set of ART_EDITION_SETS) {
        assert.equal(artSheetName(locale, set), set.nameEn);
        assert.equal(artSheetStory(locale, set), set.storyEn);
      }
    }
  });

  it('ja: catalog rows without Japanese text still fall back to English', () => {
    for (const row of ART_COLLECTION_SHEETS) {
      if (row.nameJa) continue;
      assert.equal(artSheetName('ja', row), row.nameEn);
      assert.equal(artSheetStory('ja', row), row.storyEn);
    }
  });
});
