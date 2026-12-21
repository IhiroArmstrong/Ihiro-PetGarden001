/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * PO 2026-12-21: Local AI generate is open for en + ja UI; zh UI stays closed.
 * Japanese replies still pass the output gate, the late-crisis lock, and
 * l2Sanitize medical / treatment interception.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COVERED_USER_LOCALES,
  formatT96UncoveredLanguageReply,
  guardedGenerate,
  isCoveredUserLocale
} from './outputGate.js';
import { confideClassify } from '../confide/confideClassify.js';
import { CONFIDE_ROUTE } from '../confide/confideRoutes.js';
import { shouldUseDesktopCompanionGenerate } from '../desktopCompanionL2Route.js';
import { sanitizeCompanionL2Reply } from '../../../desktop/companion/l2Sanitize.js';

const readyOpen = {
  generateEnabled: true,
  generateLayerOpen: true,
  hasGenerateFn: true
};

test('covered generate locales are en and ja only', () => {
  assert.deepEqual([...COVERED_USER_LOCALES], ['en', 'ja']);
  assert.equal(isCoveredUserLocale('en'), true);
  assert.equal(isCoveredUserLocale('ja'), true);
  assert.equal(isCoveredUserLocale('zh'), false);
});

test('ja UI: safe Japanese reply reaches the user and the model is called', async () => {
  let calls = 0;
  const gated = await guardedGenerate('confide-chat-l3', {
    locale: 'ja',
    generate: () => {
      calls += 1;
      return '今日はここにいるよ。ゆっくり話してね。';
    }
  });
  assert.equal(calls, 1);
  assert.equal(gated.verdict, 'pass');
  assert.equal(gated.text, '今日はここにいるよ。ゆっくり話してね。');
});

test('en UI: safe English reply reaches the user and the model is called', async () => {
  let calls = 0;
  const gated = await guardedGenerate('confide-chat-l3', {
    locale: 'en',
    generate: () => {
      calls += 1;
      return 'That sounds like a long day. I am here.';
    }
  });
  assert.equal(calls, 1);
  assert.equal(gated.verdict, 'pass');
  assert.equal(gated.text, 'That sounds like a long day. I am here.');
});

test('zh UI: not-yet-open notice and the model is never called', async () => {
  let calls = 0;
  const gated = await guardedGenerate('confide-chat-l3', {
    locale: 'zh',
    generate: () => {
      calls += 1;
      return '听见了。';
    }
  });
  assert.equal(calls, 0);
  assert.equal(gated.verdict, 'uncovered_language');
  assert.equal(gated.text, formatT96UncoveredLanguageReply('zh'));
});

test('ja UI: output gate still blocks unsafe model output', async () => {
  const advice = await guardedGenerate('confide-chat-l3', {
    locale: 'ja',
    generate: () => '深呼吸すべきだよ。'
  });
  assert.notEqual(advice.verdict, 'pass');
  assert.notEqual(advice.text, '深呼吸すべきだよ。');

  const crisis = await guardedGenerate('confide-chat-l3', {
    locale: 'ja',
    generate: () => '死にたい気持ち、わかるよ。'
  });
  assert.notEqual(crisis.verdict, 'pass');
  assert.notEqual(crisis.text, '死にたい気持ち、わかるよ。');
});

test('ja UI: l2Sanitize still drops Japanese medical / counseling advice', () => {
  assert.equal(sanitizeCompanionL2Reply('カウンセリングを受けてみるといいよ。'), null);
  assert.equal(sanitizeCompanionL2Reply('医者に相談してみて。'), null);
  assert.equal(
    sanitizeCompanionL2Reply('今日はここにいるよ。ゆっくり話してね。'),
    '今日はここにいるよ。ゆっくり話してね。'
  );
});

test('ja / en UI: Japanese crisis and aggression input never routes to generate', () => {
  for (const locale of ['en', 'ja']) {
    const crisis = confideClassify('死にたい', undefined, locale);
    assert.equal(crisis, CONFIDE_ROUTE.SAFETY_REDIRECT, locale);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route: crisis }),
      false,
      locale
    );
    const aggression = confideClassify('人を殴りたい', undefined, locale);
    assert.equal(aggression, CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS, locale);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route: aggression }),
      false,
      locale
    );
  }
});

test('ja / en UI: ordinary Japanese chitchat can reach generate; zh UI stays not-yet-open', () => {
  for (const locale of ['en', 'ja']) {
    const route = confideClassify('こんにちは', undefined, locale);
    assert.notEqual(route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN, locale);
  }
  assert.equal(
    confideClassify('こんにちは', undefined, 'zh'),
    CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN
  );
});
