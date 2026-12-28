/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocalePack } from '../mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../localeSliceModules.js';

const here = dirname(fileURLToPath(import.meta.url));
const slicePath = join(here, 'co-practice-copy.json');

function loadMerged(locale) {
  const localesDir = join(here, '..');
  const bases = {
    en: JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8')),
    zh: JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8')),
    ja: JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'))
  };
  const { dictionaries, errors } = mergeLocalePack(bases, LOCALE_SLICES);
  assert.equal(errors.length, 0, errors.join('; '));
  return dictionaries[locale];
}

describe('co-practice-copy slice (T64)', () => {
  it('slice file defines both keys for en, zh, ja', () => {
    const slice = JSON.parse(readFileSync(slicePath, 'utf8'));
    for (const locale of ['en', 'zh', 'ja']) {
      assert.equal(typeof slice[locale].HINT_APP_PURPOSE_BODY, 'string');
      assert.equal(typeof slice[locale].HINT_APP_PURPOSE_WELLNESS_BODY, 'string');
    }
  });

  it('en purpose opens on the focused personal-space positioning (T128 Option A)', () => {
    const en = loadMerged('en');
    const body = en.HINT_APP_PURPOSE_BODY;
    assert.ok(
      body.startsWith(
        'A personal space on your Mac for mental clarity and inner growth. Between meetings, after long screen hours, or whenever your mind feels scattered,'
      ),
      'first sentences focus on Mental Reset and the personal space on Mac'
    );
    assert.ok(body.includes('\n\n• Mindful Daily Rituals — breathing, sitting, grounding, and brief rituals.\n'));
    assert.ok(body.includes('\n• Inner Growth — being with emotions, self-awareness, '));
    assert.match(body, /Not a traditional Pomodoro timer\. Not a typical noisy meditation app\./);
    assert.match(body, /no ads/i);
    assert.match(body, /stay on this device/i);
    assert.doesNotMatch(body, /no data mining/i);
    assert.doesNotMatch(body, /Wellness isn't only about the gym/);
    assert.doesNotMatch(body, /quiet digital culture/i);
  });

  it('en wellness adds not a zen master after clinical disclaimer', () => {
    const en = loadMerged('en');
    assert.match(en.HINT_APP_PURPOSE_WELLNESS_BODY, /counselor, therapist, or doctor/i);
    assert.match(en.HINT_APP_PURPOSE_WELLNESS_BODY, /not a zen master/i);
    assert.match(en.HINT_APP_PURPOSE_WELLNESS_BODY, /dharma transmission/i);
    assert.doesNotMatch(en.HINT_APP_PURPOSE_WELLNESS_BODY, /zen master who/i);
  });

  it('zh wellness adds 不是禅师', () => {
    const zh = loadMerged('zh');
    assert.match(zh.HINT_APP_PURPOSE_WELLNESS_BODY, /不是禅师/);
    assert.ok(zh.HINT_APP_PURPOSE_BODY.startsWith('为内心清明与内在成长而设的、Mac 上的个人空间。'));
    assert.match(zh.HINT_APP_PURPOSE_BODY, /• 日常正念仪式——/);
    assert.match(zh.HINT_APP_PURPOSE_BODY, /• 内在成长——/);
    assert.match(zh.HINT_APP_PURPOSE_BODY, /它不是传统的番茄钟，也不是催促人的普通冥想应用。/);
  });

  it('ja wellness names 禅師ではありません without enlightenment guarantee', () => {
    const ja = loadMerged('ja');
    assert.match(ja.HINT_APP_PURPOSE_WELLNESS_BODY, /禅師ではありません/);
    assert.doesNotMatch(ja.HINT_APP_PURPOSE_WELLNESS_BODY, /悟りを保証/);
    assert.ok(ja.HINT_APP_PURPOSE_BODY.startsWith('心の静けさと内面の成長のための、Mac の中のパーソナルスペース。'));
    assert.match(ja.HINT_APP_PURPOSE_BODY, /・毎日のマインドフルな儀式——/);
    assert.match(ja.HINT_APP_PURPOSE_BODY, /・内面の成長——/);
    assert.match(ja.HINT_APP_PURPOSE_BODY, /従来のポモドーロタイマーでも、急かすふつうの瞑想アプリでもありません。/);
  });
});
