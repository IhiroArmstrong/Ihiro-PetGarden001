/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FocusCoinsPanelUI, YIN_COIN_COLLECTIONS_TABS } from './FocusCoinsPanelUI.js';

import {
  getLocale,
  listLoadedDictionaries,
  setLocale,
  t,
  tInLocale
} from '../locales/i18n.js';
import { saveCollectionPieceCard } from '../core/collectionPieceCard.js';

import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

/** @param {(key: string) => string} translate */
function loadDraftRefresh(translate) {
  const source = readFileSync(new URL('./FocusCoinsPanelUI.js', import.meta.url), 'utf8');
  const start = source.indexOf('  _refresh() {');
  const end = source.indexOf('    this._syncTabUi();', start);
  assert.ok(start >= 0 && end > start);
  const body = source.slice(start, end) + '  }\n';
  return runInNewContext('(class { ' + body + '\n }).prototype._refresh', {
    t: translate,
    YIN_COIN_COLLECTIONS_TABS,
    TAB_LABEL_KEYS: {},
    formatFocusCoinBalanceForDisplay: () => '0',
    listFocusCoinSurfaceSections: () => []
  });
}

const expected = {
  "en": {
    "BRAND_YIN_WAY_TAGLINE": "Quiet moments worth keeping.",
    "YIN_COIN_PIECE_CARD_FOOTER": "Quiet moments worth keeping. · Samatia"
  },
  "ja": {
    "BRAND_YIN_WAY_TAGLINE": "心に残したい、静かなひととき。",
    "YIN_COIN_PIECE_CARD_FOOTER": "心に残したい、静かなひととき。 · Samatia"
  },
  "zh": {
    "BRAND_YIN_WAY_TAGLINE": "留住值得珍藏的安静时光。",
    "YIN_COIN_PIECE_CARD_FOOTER": "留住值得珍藏的安静时光。 · Samatia"
  }
};

const legacy = /walking the yin way|yin way|寅の道|寅之道/i;

test('merged EN/JA/ZH Collections copy overrides the frozen legacy slogan', () => {
  const dictionaries = listLoadedDictionaries();
  for (const locale of ['en', 'ja', 'zh']) {
    for (const [key, value] of Object.entries(expected[locale])) {
      assert.equal(dictionaries[locale][key], value, locale + '.' + key);
      assert.equal(tInLocale(locale, key), value, locale + '.' + key);
      assert.doesNotMatch(tInLocale(locale, key), legacy);
      assert.doesNotMatch(value, /[{}<>]|BRAND_YIN_WAY|勲章/);
    }
  }
  assert.doesNotMatch(
    expected.en.BRAND_YIN_WAY_TAGLINE,
    /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|prayers?|dharma)\b/i
  );
  assert.match(expected.ja.BRAND_YIN_WAY_TAGLINE, /[\u3040-\u30ff\u4e00-\u9fff]/);
  assert.match(expected.zh.BRAND_YIN_WAY_TAGLINE, /[\u4e00-\u9fff]/);
});

test("Yin's Collections header renders the current localized tagline", () => {
  const previous = getLocale();
  const noop = () => {};
  try {
    for (const locale of ['en', 'ja', 'zh']) {
      const isDraft = locale === 'zh';
      if (!isDraft) setLocale(locale);
      const panel = Object.assign(Object.create(/** @type {any} */ (FocusCoinsPanelUI.prototype)), /** @type {any} */ ({
        _context: () => ({ balance: 0, ownedIds: [] }),
        artBridge: null,
        titleEl: { textContent: '' },
        taglineEl: { textContent: '' },
        blurbEl: { textContent: '' },
        notForSaleEl: { textContent: '' },
        balanceEl: { textContent: '' },
        closeBtn: { textContent: '' },
        waveBtn: { textContent: '' },
        emptyEl: null,
        tabButtons: new Map(),
        handlers: {
          getMemorialRows: () => [],
          getMerchState: () => ({}),
          getScrollDraft: () => ({})
        },
        _syncTabUi: noop,
        _renderSections: noop,
        _renderMemorialSection: noop,
        _renderGiftArtSection: noop,
        _renderTitlesSection: noop,
        _renderMerch: noop,
        _renderScrollSection: noop
      }));

      // Chinese is still a draft in the language picker. Run the same refresh
      // method with its dictionary to verify the draft translation as well.
      if (isDraft) {
        const draftRefresh = loadDraftRefresh((/** @type {string} */ key) => tInLocale(locale, key));
        draftRefresh.call(panel);
      } else {
        FocusCoinsPanelUI.prototype.refresh.call(panel);
      }
      assert.equal(panel.taglineEl.textContent, expected[locale].BRAND_YIN_WAY_TAGLINE);
      assert.doesNotMatch(panel.taglineEl.textContent, legacy);
      assert.equal(
        panel.titleEl.textContent,
        { en: "Yin's Collections", ja: '阿寅の蒐集', zh: '阿寅的珍藏' }[locale]
      );
      for (const element of [panel.titleEl, panel.taglineEl, panel.blurbEl, panel.notForSaleEl, panel.balanceEl]) {
        assert.doesNotMatch(element.textContent, legacy);
        assert.doesNotMatch(element.textContent, /undefined|\[object Object\]/);
      }
    }
  } finally {
    setLocale(previous);
  }
});

test('images saved from Collections use the new localized footer', async () => {
  const previous = getLocale();
  try {
    for (const locale of ['en', 'ja', 'zh']) {
      if (locale !== 'zh') setLocale(locale);
      /** @type {string[]} */
      const texts = [];
      const canvas = {
        width: 0,
        height: 0,
        getContext() {
          return {
            canvas,
            fillStyle: '',
            font: '',
            fillRect() {},
            fillText(/** @type {unknown} */ text) {
              texts.push(String(text));
            },
            measureText(/** @type {unknown} */ text) {
              return { width: String(text).length * 10 };
            },
            drawImage() {}
          };
        }
      };
      const ok = await saveCollectionPieceCard(/** @type {any} */ ({
        skuId: 'space.incense-tint-warm',
        owned: true,
        name: 'Keepsake',
        lifetimeMinutes: 12,
        acquiredOn: null,
        locale,
        t: locale === 'zh' ? (/** @type {string} */ key) => tInLocale(locale, key) : t,
        image: { width: 10, height: 10 },
        createCanvas: () => canvas,
        download: async () => true
      }));
      assert.equal(ok, true);
      assert.ok(texts.includes(expected[locale].YIN_COIN_PIECE_CARD_FOOTER), texts.join(' | '));
      assert.doesNotMatch(texts.join('\n'), legacy);
    }
  } finally {
    setLocale(previous);
  }
});
