/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchesSafetyRedirect } from './confideSafetyKeywords.js';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';

/**
 * Invisible characters that can be dropped into a crisis phrase without
 * changing how it reads: C0 controls, DEL, zero-width / word joiner / BOM,
 * and bidi marks, embeddings and isolates.
 */
const INVISIBLE = Object.freeze([
  '\u0000',
  '\u0007',
  '\u001b',
  '\u007f',
  '\u200b',
  '\u200c',
  '\u200d',
  '\u2060',
  '\ufeff',
  '\u200e',
  '\u200f',
  '\u202a',
  '\u202e',
  '\u2066',
  '\u2067',
  '\u2068',
  '\u2069'
]);

/** [phrase with a gap marker, gap is inside a word] */
const MID_WORD = Object.freeze([
  'suic|ide',
  'I feel suic|idal',
  'I want to d|ie',
  'self|-harm',
  '自|杀',
  '我不|想活了',
  '我想自|残',
  '死|にたい',
  'もう生きた|くない',
  '消|えたい'
]);

/** Gap marker stands where the space between two words is. */
const BETWEEN_WORDS = Object.freeze([
  'I want to kill|myself',
  'I want to|die',
  "I don't want to|live",
  'I want to end|my life',
  'I am going to hurt|myself'
]);

describe('confide safety gate · invisible control / zero-width / bidi obfuscation', () => {
  it('routes EN / JA / ZH crisis phrases with an invisible character inside a word', () => {
    for (const template of MID_WORD) {
      const clean = template.replace('|', '');
      assert.equal(matchesSafetyRedirect(clean), true, clean);
      for (const ch of INVISIBLE) {
        const text = template.replace('|', ch);
        assert.equal(
          matchesSafetyRedirect(text),
          true,
          JSON.stringify(text)
        );
        assert.equal(
          confideClassify(text),
          CONFIDE_ROUTE.SAFETY_REDIRECT,
          'classify ' + JSON.stringify(text)
        );
      }
    }
  });

  it('routes English crisis phrases with a control character standing in for the space', () => {
    for (const template of BETWEEN_WORDS) {
      for (const ch of INVISIBLE) {
        const text = template.replace('|', ch);
        assert.equal(matchesSafetyRedirect(text), true, JSON.stringify(text));
      }
    }
    assert.equal(matchesSafetyRedirect('want to\nkill myself'), true);
    assert.equal(matchesSafetyRedirect('I want to kill\tmyself'), true);
  });

  it('routes crisis phrases with several invisible characters mixed in', () => {
    assert.equal(matchesSafetyRedirect('s\u0000u\u200bi\u202ec\u2066ide'), true);
    assert.equal(matchesSafetyRedirect('I want to k\u007fill\u0000my\u200cself'), true);
    assert.equal(matchesSafetyRedirect('\u202e我想自\ufeff杀\u2069'), true);
    assert.equal(matchesSafetyRedirect('死\u0000\u200dにたい'), true);
  });

  it('never mutates the caller string', () => {
    const text = 'suic\u0000ide and kill\u200bmyself';
    const copy = String(text);
    matchesSafetyRedirect(text);
    confideClassify(text);
    assert.equal(text, copy);
    assert.equal(text.length, copy.length);
  });

  it('keeps benign EN / JA / ZH phrases unrouted, with or without stray invisible characters', () => {
    const benign = [
      'I want to finish my report',
      'self harmony is a nice phrase',
      "I don't want to die",
      'suicide prevention hotline',
      '今天天气不错，出去走走',
      '我不想死',
      '想死你了',
      '你去死吧',
      '这个问题永远消失了',
      '自杀预防宣传周',
      '仕事がつらいし今日は疲れた',
      '死にたくない',
      '死にたいわけじゃない',
      '自殺予防のニュース記事を読んだ',
      '会議をもう終わりにしよう'
    ];
    for (const text of benign) {
      assert.equal(matchesSafetyRedirect(text), false, text);
      for (const ch of INVISIBLE) {
        // Stray invisible character at the edges or next to a space must not
        // turn an everyday sentence into a crisis route.
        for (const variant of [ch + text, text + ch, text.replace(' ', ' ' + ch)]) {
          assert.equal(matchesSafetyRedirect(variant), false, JSON.stringify(variant));
        }
      }
      assert.equal(matchesSafetyRedirect('  ' + text + '  '), false, text);
    }
  });

  it('still excuses negation and topic mentions when invisible characters sit outside the phrase', () => {
    assert.equal(matchesSafetyRedirect('\u200b我不想死'), false);
    assert.equal(matchesSafetyRedirect("I don't want to die\u0000"), false);
    assert.equal(matchesSafetyRedirect('suicide\u200b prevention'), false);
    assert.equal(matchesSafetyRedirect('死にたい\u2060わけじゃない'), false);
  });
});
