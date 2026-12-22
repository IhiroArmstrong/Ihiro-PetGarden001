/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FLOWER_BLOW_WELCOME_COPY_KEYS,
  getFlowerBlowWelcomeLinesMeta,
  pickFlowerBlowWelcomeCopyKey,
  resolveFlowerBlowWelcomeMessage,
  splitFlowerBlowBubbleSentences
} from './flowerBlowWelcomeCopy.js';

const DICT = {
  en: {
    FLOWER_BLOW_WELCOME_1: 'EN1',
    FLOWER_BLOW_WELCOME_2: 'EN2',
    FLOWER_BLOW_WELCOME_3: 'EN3'
  },
  ja: {
    FLOWER_BLOW_WELCOME_1: 'JA1',
    FLOWER_BLOW_WELCOME_2: 'JA2',
    FLOWER_BLOW_WELCOME_3: 'JA3'
  },
  zh: {
    FLOWER_BLOW_WELCOME_1: 'ZH1',
    FLOWER_BLOW_WELCOME_2: 'ZH2',
    FLOWER_BLOW_WELCOME_3: 'ZH3'
  }
};

function tInLocale(locale, key) {
  return DICT[locale]?.[key] || key;
}

describe('flowerBlowWelcomeCopy', () => {
  it('picks within the observer B pool', () => {
    assert.equal(FLOWER_BLOW_WELCOME_COPY_KEYS.length, 3);
    assert.equal(pickFlowerBlowWelcomeCopyKey(() => 0), 'FLOWER_BLOW_WELCOME_1');
    assert.equal(pickFlowerBlowWelcomeCopyKey(() => 0.99), 'FLOWER_BLOW_WELCOME_3');
  });

  it('rotation avoids last copy key when pool has alternatives', () => {
    assert.equal(
      pickFlowerBlowWelcomeCopyKey({
        random: () => 0,
        avoidKey: 'FLOWER_BLOW_WELCOME_1'
      }),
      'FLOWER_BLOW_WELCOME_2'
    );
    assert.notEqual(
      pickFlowerBlowWelcomeCopyKey({
        random: () => 0.99,
        avoidKey: 'FLOWER_BLOW_WELCOME_3'
      }),
      'FLOWER_BLOW_WELCOME_3'
    );
  });

  it('resolveFlowerBlowWelcomeMessage honors avoidCopyKey', () => {
    const msg = resolveFlowerBlowWelcomeMessage({
      bilingual: false,
      locale: 'en',
      avoidCopyKey: 'FLOWER_BLOW_WELCOME_1',
      random: () => 0,
      tInLocale
    });
    assert.equal(msg.copyKey, 'FLOWER_BLOW_WELCOME_2');
  });

  it('first visit (bilingual flag): single line in current locale, no secondary line (en)', () => {
    const msg = resolveFlowerBlowWelcomeMessage({
      bilingual: true,
      locale: 'en',
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      tInLocale
    });
    assert.equal(msg.bilingual, true);
    assert.equal(msg.primaryLocale, 'en');
    assert.deepEqual(msg.lines, [{ text: 'EN1', role: 'primary' }]);
    assert.equal(msg.lines.some((l) => l.role === 'secondary'), false);
    assert.deepEqual(getFlowerBlowWelcomeLinesMeta(msg.lines), {
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      bilingual: true,
      tInLocale
    });
  });

  it('first visit (bilingual flag): single line in current locale, no secondary line (ja)', () => {
    const msg = resolveFlowerBlowWelcomeMessage({
      bilingual: true,
      locale: 'ja',
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      tInLocale
    });
    assert.equal(msg.primaryLocale, 'ja');
    assert.deepEqual(msg.lines, [{ text: 'JA1', role: 'primary' }]);
    assert.equal(msg.lines.length, 1);
  });

  it('first visit (bilingual flag): zh uses zh only, no secondary line', () => {
    const msg = resolveFlowerBlowWelcomeMessage({
      bilingual: true,
      locale: 'zh',
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      tInLocale
    });
    assert.equal(msg.primaryLocale, 'zh');
    assert.deepEqual(msg.lines, [{ text: 'ZH1', role: 'primary' }]);
    assert.equal(msg.lines.length, 1);
  });

  it('follows locale when not bilingual (en / ja / zh)', () => {
    const en = resolveFlowerBlowWelcomeMessage({
      bilingual: false,
      locale: 'en',
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      tInLocale
    });
    assert.deepEqual(en.lines, [{ text: 'EN1', role: 'primary' }]);
    const ja = resolveFlowerBlowWelcomeMessage({
      bilingual: false,
      locale: 'ja',
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      tInLocale
    });
    assert.deepEqual(ja.lines, [{ text: 'JA1', role: 'primary' }]);
    const zh = resolveFlowerBlowWelcomeMessage({
      bilingual: false,
      locale: 'zh',
      copyKey: 'FLOWER_BLOW_WELCOME_1',
      tInLocale
    });
    assert.deepEqual(zh.lines, [{ text: 'ZH1', role: 'primary' }]);
  });

  it('splits bubble copy after each sentence (EN / JA)', () => {
    assert.deepEqual(
      splitFlowerBlowBubbleSentences(
        'Welcome back. Your mind deserves this moment of quiet.'
      ),
      ['Welcome back.', 'Your mind deserves this moment of quiet.']
    );
    assert.deepEqual(
      splitFlowerBlowBubbleSentences(
        '急がなくていい。飾らなくていい。ただ、ここにいるだけで。'
      ),
      ['急がなくていい。', '飾らなくていい。', 'ただ、ここにいるだけで。']
    );
    assert.deepEqual(
      splitFlowerBlowBubbleSentences(
        'Whatever kind of day it is, Yin is right here with you.'
      ),
      ['Whatever kind of day it is, Yin is right here with you.']
    );
  });
});
