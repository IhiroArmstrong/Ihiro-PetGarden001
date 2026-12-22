/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// fix/p2-ja-guided-and-help-center-copy: guard Japanese copy in the
// guided-meditation and help-center slices against English leftovers.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hasJapaneseScript } from './jaCopyGuards.js';

const load = (name) =>
  JSON.parse(readFileSync(new URL(`./slices/${name}`, import.meta.url), 'utf8'));

const SLICES = {
  'guided-meditation.json': load('guided-meditation.json'),
  'help-center.json': load('help-center.json')
};

const placeholders = (value) =>
  [...String(value ?? '').matchAll(/\{\{\s*([\w.]+)\s*\}\}|\{\s*([\w.]+)\s*\}/g)]
    .map((m) => m[1] ?? m[2])
    .sort();

/** key → English leftovers that must not come back in ja. */
const FIXED = {
  'guided-meditation.json': {
    GUIDED_MEDITATION_BUSY_HINT: [/\bHonesty\b/]
  },
  'help-center.json': {
    HELP_CENTER_ARTICLE_KB_FUNC_0061_BODY: [/\bPrivacy\b/, /\bJourney\b/],
    HELP_CENTER_ARTICLE_KB_FUNC_0057_BODY: [/\bJourney\b/],
    HELP_CENTER_ARTICLE_KB_EDU_0006_BODY: [/Practice marks/],
    HELP_CENTER_ARTICLE_KB_FUNC_0064_BODY: [/\bReflection\b/, /\bSanctuary\b/],
    HELP_CENTER_ARTICLE_KB_FUNC_0065_BODY: [/\bReflection\b/],
    HELP_CENTER_ARTICLE_KB_FUNC_0056_BODY: [/Morning arrive/, /Emotional reset/, /Work transition/],
    HELP_CENTER_ARTICLE_KB_EDU_0010_BODY: [/Thought Drop/],
    HELP_CENTER_ARTICLE_KB_FUNC_0008_BODY: [/Here & Now/, /Flow State/, /Offline Space/, /\bArrival\b/],
    HELP_CENTER_ARTICLE_KB_FUNC_0053_BODY: [/\bCalm\b/, /\bFocusing\b/, /\bCelebrating\b/, /\bAsleep\b/, /\blive HUD\b/],
    HELP_CENTER_ARTICLE_HELP_BUY_COLLECTIONS_BODY: [/\bCollection\b/],
    HELP_CENTER_ARTICLE_KB_FUNC_0027_BODY: [/\bYin\b/],
    HELP_CENTER_ARTICLE_KB_FUNC_0028_BODY: [/\bYin\b/],
    HINT_APP_PURPOSE_WHY_SAMATIA_LINK_ARIA: [/Why Samatia/],
    HELP_CENTER_ARTICLE_KB_EDU_0003_TITLE: [/Focus sit/],
    HELP_CENTER_ARTICLE_KB_FUNC_0018_BODY: [/Stay with Yin/, /Across tools/, /Step away/]
  }
};

/** key → Japanese product terms the fix uses. */
const EXPECTED_JA = {
  GUIDED_MEDITATION_BUSY_HINT: ['正直チェックイン'],
  HELP_CENTER_ARTICLE_KB_FUNC_0061_BODY: ['「プライバシー」', '「旅の記録」'],
  HELP_CENTER_ARTICLE_KB_EDU_0006_BODY: ['稽古のしるし'],
  HELP_CENTER_ARTICLE_KB_FUNC_0056_BODY: ['朝の到着', 'こころのリセット', '仕事からの切り替え'],
  HELP_CENTER_ARTICLE_KB_EDU_0010_BODY: ['「寅と話す」'],
  HELP_CENTER_ARTICLE_KB_FUNC_0008_BODY: ['いま・ここ', 'フロー', 'オフラインの場', '到着の儀式'],
  HELP_CENTER_ARTICLE_KB_FUNC_0053_BODY: ['穏やか / 集中中 / お祝い / 眠り']
};

describe('ja guided-meditation + help-center copy guard', () => {
  for (const [name, slice] of Object.entries(SLICES)) {
    it(`${name}: en / zh / ja expose the same keys`, () => {
      const en = Object.keys(slice.en).sort();
      assert.deepEqual(Object.keys(slice.ja).sort(), en);
      assert.deepEqual(Object.keys(slice.zh).sort(), en);
    });

    it(`${name}: ja keeps the en placeholders and has Japanese script`, () => {
      for (const [key, en] of Object.entries(slice.en)) {
        const ja = slice.ja[key];
        assert.equal(typeof ja, 'string', `${key} ja missing`);
        assert.ok(ja.trim().length > 0, `${key} ja empty`);
        assert.deepEqual(placeholders(ja), placeholders(en), `${key} placeholder mismatch`);
        assert.ok(hasJapaneseScript(ja), `${key} ja has no Japanese script`);
        assert.notEqual(ja, en, `${key} ja equals en`);
      }
    });

    it(`${name}: fixed keys do not fall back to English leftovers`, () => {
      for (const [key, patterns] of Object.entries(FIXED[name])) {
        const ja = slice.ja[key];
        assert.equal(typeof ja, 'string', `${key} missing`);
        for (const re of patterns) {
          assert.doesNotMatch(ja, re, `${key} ja regressed: ${re}`);
        }
      }
    });
  }

  it('fixed keys use the product Japanese terms', () => {
    const ja = { ...SLICES['guided-meditation.json'].ja, ...SLICES['help-center.json'].ja };
    for (const [key, terms] of Object.entries(EXPECTED_JA)) {
      for (const term of terms) {
        assert.ok(String(ja[key]).includes(term), `${key} should contain ${term}`);
      }
    }
  });

  it('en / zh of the fixed keys are untouched (still English / Chinese originals)', () => {
    const gm = SLICES['guided-meditation.json'];
    assert.match(gm.en.GUIDED_MEDITATION_BUSY_HINT, /Honesty/);
    const hc = SLICES['help-center.json'];
    assert.match(hc.en.HELP_CENTER_ARTICLE_KB_FUNC_0061_BODY, /Privacy/);
    assert.match(hc.zh.HELP_CENTER_ARTICLE_KB_FUNC_0061_BODY, /隐私/);
  });
});
