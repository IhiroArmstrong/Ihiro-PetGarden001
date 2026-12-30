/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  CONFIDE_YIN_IDENTITY_REPLY_KEY,
  formatConfideYinIdentityReply,
  isConfideYinIdentityAsk,
  shouldHandleConfideYinIdentity
} from './confideYinIdentity.js';

const FALLBACK = CONFIDE_ROUTE.FALLBACK;

describe('confideYinIdentity', () => {
  it('matches English and Chinese who/name asks', () => {
    const positives = [
      'who is Yin',
      'Who are you?',
      'your name',
      'what is your name',
      "what's your name",
      '阿寅是谁',
      '你是谁',
      '你叫什么',
      '你的名字'
    ];
    for (const text of positives) {
      assert.equal(isConfideYinIdentityAsk(text), true, text);
      assert.equal(
        shouldHandleConfideYinIdentity({ route: FALLBACK, text }),
        true,
        text
      );
    }
  });

  it('rejects unrelated confide lines', () => {
    for (const text of ['I feel tired', 'menu', 'Good morning.']) {
      assert.equal(isConfideYinIdentityAsk(text), false, text);
    }
  });

  it('formats locale key only', () => {
    assert.equal(
      formatConfideYinIdentityReply((key) => key),
      CONFIDE_YIN_IDENTITY_REPLY_KEY
    );
  });
});

describe('confideYinIdentity · JA residual (5173 #29)', () => {
  it('matches common Japanese identity / name questions', () => {
    const positives = [
      '阿寅って誰？',
      '阿寅は誰',
      '阿寅って何',
      '寅って誰',
      'インって誰？',
      'インは誰ですか',
      'あなたは誰',
      '君は誰',
      '誰ですか',
      '誰？',
      'あなたの名前は？',
      'お名前は？',
      '名前を教えて',
      '自己紹介して'
    ];
    for (const text of positives) {
      assert.equal(isConfideYinIdentityAsk(text), true, text);
      assert.equal(
        shouldHandleConfideYinIdentity({ route: FALLBACK, text }),
        true,
        text
      );
    }
  });

  it('does not hijack Japanese confiding sentences that only mention 阿寅 / 名前 / 誰', () => {
    for (const text of [
      '阿寅という名前を思い出した',
      '名前を呼ばれて嬉しかった',
      '今日は誰にも会いたくない',
      '寅年生まれです',
      '誰かに話を聞いてほしい'
    ]) {
      assert.equal(isConfideYinIdentityAsk(text), false, text);
    }
  });

  it('only answers on the fallback route', () => {
    assert.equal(
      shouldHandleConfideYinIdentity({
        route: CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN,
        text: '阿寅って誰？'
      }),
      false
    );
  });
});
