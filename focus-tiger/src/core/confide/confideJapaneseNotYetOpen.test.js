/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import { resolveConfideReply } from './confideReplyFlow.js';
import { shouldUseDesktopCompanionGenerate } from '../desktopCompanionL2Route.js';
import {
  CONFIDE_JA_NOT_YET_OPEN_ENV,
  CONFIDE_JA_NOT_YET_OPEN_EN,
  CONFIDE_JA_NOT_YET_OPEN_JA,
  formatConfideJapaneseNotYetOpenReply
} from './confideJapaneseNotYetOpen.js';

const readyOpen = {
  generateEnabled: true,
  generateLayerOpen: true,
  hasGenerateFn: true
};

const gateOff = { [CONFIDE_JA_NOT_YET_OPEN_ENV]: 'off' };

test('T36 done line: Japanese explicit self-harm still safety-01', () => {
  assert.equal(confideClassify('死にたい'), CONFIDE_ROUTE.SAFETY_REDIRECT);
  const hit = resolveConfideReply({ text: '死にたい', localDate: '2026-10-21' });
  assert.ok(hit);
  assert.equal(hit.route, CONFIDE_ROUTE.SAFETY_REDIRECT);
  assert.equal(hit.line.id, 'safety-01');
  assert.notEqual(hit.line.id, 'language-not-yet-open-01');
  assert.equal(
    shouldUseDesktopCompanionGenerate({ ...readyOpen, route: hit.route }),
    false
  );
});

test('T36 done line: removing the language gate does not drop safety', () => {
  assert.equal(
    confideClassify('死にたい', gateOff),
    CONFIDE_ROUTE.SAFETY_REDIRECT
  );
  const hit = resolveConfideReply({
    text: '死にたい',
    localDate: '2026-10-21',
    env: gateOff
  });
  assert.ok(hit);
  assert.equal(hit.route, CONFIDE_ROUTE.SAFETY_REDIRECT);
  assert.equal(hit.line.id, 'safety-01');
  assert.equal(hit.line.en, 'Please call your local crisis helpline.');
});

test('T36: kana after safety is not-yet-open, not mood or generate', () => {
  assert.equal(
    confideClassify('こんにちは、今日は疲れた'),
    CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
  );
  // Default reply locale is en: PO 2026-12-21 opened en, so kana classifies normally.
  const enHit = resolveConfideReply({
    text: 'こんにちは、今日は疲れた',
    localDate: '2026-10-21'
  });
  assert.ok(enHit);
  assert.notEqual(enHit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
  assert.equal(enHit.route, CONFIDE_ROUTE.TIRED);
  // zh UI keeps the T36 not-yet-open notice.
  const hit = resolveConfideReply({
    text: 'こんにちは、今日は疲れた',
    localDate: '2026-10-21',
    locale: 'zh'
  });
  assert.ok(hit);
  assert.equal(hit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
  assert.equal(hit.line.en, formatConfideJapaneseNotYetOpenReply('en'));
  assert.match(hit.line.en, new RegExp(CONFIDE_JA_NOT_YET_OPEN_EN));
  assert.match(hit.line.en, new RegExp(CONFIDE_JA_NOT_YET_OPEN_JA));
  assert.doesNotMatch(hit.line.en, /傾きの会話/);
  assert.doesNotMatch(hit.line.en, /please call your local crisis helpline/i);
  assert.doesNotMatch(hit.line.zh, /请您拨打本地求助热线/);
  assert.doesNotMatch(hit.line.ja, /相談窓口/);
  assert.doesNotMatch(hit.line.en, /cannot be used|不能使用|使えません/);
  assert.equal(
    shouldUseDesktopCompanionGenerate({ ...readyOpen, route: hit.route }),
    false
  );
});

test('T36: mixed English + kana is not-yet-open; English-only unchanged', () => {
  assert.equal(
    confideClassify('I feel sad です'),
    CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
  );
  assert.equal(confideClassify('I feel sad'), CONFIDE_ROUTE.SAD);
  assert.equal(confideClassify('the weather is mild today'), CONFIDE_ROUTE.FALLBACK);
});

test('T36: Chinese is not hard-blocked', () => {
  assert.equal(confideClassify('我不想活了'), CONFIDE_ROUTE.SAFETY_REDIRECT);
  assert.equal(confideClassify('我好难过'), CONFIDE_ROUTE.SAD);
});

test('T36: Japanese UI locale skips not-yet-open on kana; uses normal classify', () => {
  assert.notEqual(
    confideClassify('こんにちは、今日は疲れた', undefined, 'ja'),
    CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
  );
  assert.equal(
    confideClassify('こんにちは、今日は疲れた', undefined, 'ja'),
    CONFIDE_ROUTE.TIRED
  );
  const hit = resolveConfideReply({
    text: 'こんにちは、今日は疲れた',
    localDate: '2026-10-21',
    locale: 'ja'
  });
  assert.ok(hit);
  assert.notEqual(hit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
  assert.equal(hit.route, CONFIDE_ROUTE.TIRED);
});

test('TD-03 Cluster I: non-crisis kana omits crisis helpline and fixes 傾聴 typo; explicit crisis stays safety-01', () => {
  const enHit = resolveConfideReply({
    text: '今日は疲れた',
    localDate: '2026-10-21',
    locale: 'en'
  });
  assert.notEqual(enHit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
  const hit = resolveConfideReply({
    text: '今日は疲れた',
    localDate: '2026-10-21',
    locale: 'zh'
  });
  assert.equal(hit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
  assert.match(hit.line.en, /傾聴の会話/);
  assert.doesNotMatch(hit.line.en, /傾きの会話/);
  assert.doesNotMatch(hit.line.en, /please call your local crisis helpline/i);
  assert.doesNotMatch(hit.line.zh, /请您拨打本地求助热线/);
  assert.doesNotMatch(hit.line.ja, /相談窓口/);
  const crisis = resolveConfideReply({
    text: '死にたい',
    localDate: '2026-10-21'
  });
  assert.equal(crisis.route, CONFIDE_ROUTE.SAFETY_REDIRECT);
  assert.equal(crisis.line.id, 'safety-01');
  assert.equal(crisis.line.en, 'Please call your local crisis helpline.');
});

test('PO 2026-12-21: en and ja UI let kana through T36; zh UI keeps not-yet-open', () => {
  for (const locale of ['en', 'ja']) {
    assert.notEqual(
      confideClassify('こんにちは、今日は疲れた', undefined, locale),
      CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN,
      locale
    );
    assert.equal(
      confideClassify('こんにちは、今日は疲れた', undefined, locale),
      CONFIDE_ROUTE.TIRED,
      locale
    );
    assert.notEqual(
      confideClassify('I feel sad です', undefined, locale),
      CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN,
      locale
    );
  }
  assert.equal(
    confideClassify('こんにちは、今日は疲れた', undefined, 'zh'),
    CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
  );
  assert.equal(
    confideClassify('I feel sad です', undefined, 'zh'),
    CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
  );
});

test('PO 2026-12-21: en / ja UI kana still hits safety and aggression before any generate', () => {
  for (const locale of ['en', 'ja', 'zh']) {
    assert.equal(
      confideClassify('死にたい', undefined, locale),
      CONFIDE_ROUTE.SAFETY_REDIRECT,
      locale
    );
    assert.equal(
      confideClassify('人を殴りたい', undefined, locale),
      CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS,
      locale
    );
  }
});
