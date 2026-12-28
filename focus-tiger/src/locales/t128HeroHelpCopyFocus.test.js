/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T128 hero + in-app "?" help copy focus (Armstrong Option A).
// Locks the merged runtime copy of the three "?" entry points in EN / ZH / JA:
// the purpose card body, the Help Center intro, and Why Samatia deck page 1.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import { LOCALE_SLICES } from './localeSliceModules.js';

const here = dirname(fileURLToPath(import.meta.url));
const base = (name) => JSON.parse(readFileSync(join(here, name), 'utf8'));
const { dictionaries, errors } = mergeLocalePack(
  { en: base('en.json'), zh: base('zh.json'), ja: base('ja.json') },
  LOCALE_SLICES
);

const POSITIONING = {
  en: 'A personal space on your Mac for mental clarity and inner growth.',
  zh: '为内心清明与内在成长而设的、Mac 上的个人空间。',
  ja: '心の静けさと内面の成長のための、Mac の中のパーソナルスペース。'
};

const PURPOSE_POINTS = {
  en: ['Mindful Daily Rituals', 'Inner Growth', 'Not a traditional Pomodoro timer. Not a typical noisy meditation app.'],
  zh: ['日常正念仪式', '内在成长', '它不是传统的番茄钟，也不是催促人的普通冥想应用。'],
  ja: ['毎日のマインドフルな儀式', '内面の成長', '従来のポモドーロタイマーでも、急かすふつうの瞑想アプリでもありません。']
};

const OLD_PURPOSE_OPENERS = {
  en: /Wellness isn't only about the gym|quiet digital culture/i,
  zh: /健康不只在于健身房/,
  ja: /運動は、からだを整える/
};

describe('T128 Option A: in-app ? entry points share one focused positioning', () => {
  it('locale slices merge without errors', () => {
    assert.deepEqual(errors, []);
  });

  for (const locale of ['en', 'zh', 'ja']) {
    it(locale + ': purpose card body opens on Mental Reset + personal space, then two points and the category line', () => {
      const body = dictionaries[locale].HINT_APP_PURPOSE_BODY;
      assert.ok(body.startsWith(POSITIONING[locale]), locale + ': positioning sentence first');
      const [rituals, growth, distinction] = PURPOSE_POINTS[locale];
      const r = body.indexOf(rituals, POSITIONING[locale].length);
      const g = body.indexOf(growth, POSITIONING[locale].length);
      const d = body.indexOf(distinction);
      assert.ok(r > 0 && g > r && d > g, locale + ': rituals, growth, distinction order');
      assert.doesNotMatch(body, OLD_PURPOSE_OPENERS[locale]);
    });

    it(locale + ': Help Center intro opens on the same positioning sentence and keeps its operating notes', () => {
      const intro = dictionaries[locale].HELP_CENTER_INTRO;
      assert.ok(intro.startsWith(POSITIONING[locale]), locale + ': intro opens on positioning');
      assert.ok(intro.length > POSITIONING[locale].length + 10, locale + ': operating notes kept after the opener');
    });

    it(locale + ': Why Samatia deck page 1 speaks only of the personal space and Mental Reset', () => {
      const deck = dictionaries[locale];
      assert.equal(deck.WHY_SAMATIA_DECK_P1_TITLE, POSITIONING[locale]);
      assert.doesNotMatch(deck.WHY_SAMATIA_DECK_P1_TITLE + ' ' + deck.WHY_SAMATIA_DECK_P1_BODY, /local AI|本地 AI|ローカル AI|Local AI/i);
    });
  }

  it('en: wellness disclaimer stays intact', () => {
    assert.match(dictionaries.en.HINT_APP_PURPOSE_WELLNESS_BODY, /not a zen master, and does not give dharma transmission/);
  });
});
