/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Plan A (2026-12-20): crisis / safety lines are never overwritten by the cloud
 * confide-copy overlay, even when the deployed Worker still serves an old sentence.
 */

import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { CONFIDE_CORPUS, confideLineText } from './confideCorpus.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  CONFIDE_COPY_CORPUS_IDS,
  CONFIDE_COPY_OVERLAY_SAFETY_EXEMPT_IDS,
  CONFIDE_COPY_TEMPLATE_KEYS,
  isConfideCopyOverlaySafetyExemptId,
  overlayConfideCorpusTextForId,
  parseConfideCopyOverlay,
  resetTasteLayerOverlayForTests,
  setTasteConfideCopyOverlay
} from '../tasteLayerOverlay.js';
import en from '../../locales/en.json' with { type: 'json' };
import zh from '../../locales/zh.json' with { type: 'json' };
import ja from '../../locales/ja.json' with { type: 'json' };

const TEMPLATES = { en, zh, ja };

/** Old (pre-2026-12-07) long safety sentences the live Worker used to return. */
const STALE_SAFETY = {
  en: 'Heard. If this feels too heavy to hold alone, please call your local crisis helpline. Yin is here — not a substitute for professional help.',
  zh: '听见了。若此刻很难独自撑住，请联系信任的人或当地专业援助热线。寅陪着，却不能代替专业帮助。',
  ja: '聴いた。一人で抱えきれない時は、信頼できる人や地域の相談窓口へ。寅はここにいる——専門援助の代わりにはなれない。'
};

const LOCAL_SAFETY = {
  en: 'Please call your local crisis helpline.',
  zh: '请您拨打本地求助热线。',
  ja: 'お近くの相談窓口へ電話してください。'
};

afterEach(() => {
  resetTasteLayerOverlayForTests();
});

function staleOverlay(locale) {
  const parsed = parseConfideCopyOverlay(
    {
      schemaVersion: 1,
      locale,
      templates: CONFIDE_COPY_TEMPLATE_KEYS.map((key) => ({
        key,
        text: TEMPLATES[locale][key]
      })),
      corpus: CONFIDE_CORPUS.filter((line) =>
        CONFIDE_COPY_CORPUS_IDS.includes(line.id)
      ).map((line) => ({
        id: line.id,
        text:
          line.id === 'safety-01'
            ? STALE_SAFETY[locale]
            : line.id === 'tired-01'
              ? 'overlay tired ' + locale
              : line[locale]
      }))
    },
    locale
  );
  assert.ok(parsed, 'overlay for ' + locale + ' should parse');
  return parsed;
}

test('every safety-route corpus line is registered as overlay-exempt', () => {
  const safetyIds = CONFIDE_CORPUS.filter(
    (line) => line.route === CONFIDE_ROUTE.SAFETY_REDIRECT
  ).map((line) => line.id);
  assert.ok(safetyIds.includes('safety-01'));
  for (const id of safetyIds) {
    assert.ok(CONFIDE_COPY_OVERLAY_SAFETY_EXEMPT_IDS.includes(id), id);
    assert.equal(isConfideCopyOverlaySafetyExemptId(id), true, id);
  }
  assert.equal(isConfideCopyOverlaySafetyExemptId('tired-01'), false);
});

for (const locale of ['en', 'zh', 'ja']) {
  test('stale cloud safety-01 (' + locale + ') never replaces the local safety line', () => {
    setTasteConfideCopyOverlay(staleOverlay(locale));
    const line = CONFIDE_CORPUS.find((l) => l.id === 'safety-01');
    assert.equal(line[locale], LOCAL_SAFETY[locale]);
    assert.equal(confideLineText(line, locale), LOCAL_SAFETY[locale]);
    assert.equal(overlayConfideCorpusTextForId('safety-01', locale), null);
  });

  test('non-safety corpus overlay still applies (' + locale + ')', () => {
    setTasteConfideCopyOverlay(staleOverlay(locale));
    const tired = CONFIDE_CORPUS.find((l) => l.id === 'tired-01');
    assert.equal(confideLineText(tired, locale), 'overlay tired ' + locale);
  });
}
