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
