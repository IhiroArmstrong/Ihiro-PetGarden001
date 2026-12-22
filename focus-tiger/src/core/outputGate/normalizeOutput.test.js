/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 11 — direct unit tests for
 * src/core/outputGate/normalizeOutput.js (Confide / companion output gate
 * match-text normalisation, en + ja language detection, visible length;
 * N4 · UJ-22 私密倾诉 Thought Drop).
 *
 * Previously only reached indirectly via outputGate*.test.js
 * (branches 90.63%). Pure node:test, no DOM.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  INVISIBLE_FORMAT_CHARS_RE,
  normalizeForMatch,
  primaryOutputLanguage,
  visibleLength
} from './normalizeOutput.js';

describe('normalizeForMatch', () => {
  it('applies NFKC, lowercases and collapses whitespace', () => {
    assert.equal(normalizeForMatch('  Ｈｅｌｌｏ   ＷＯＲＬＤ '), 'hello world');
    assert.equal(normalizeForMatch('ＡＢＣ\t\n 123'), 'abc 123');
  });

  it('strips zero-width / invisible format characters and turns controls into spaces', () => {
    assert.equal(normalizeForMatch('k\u200bi\u200cl\u200dl\u2060 \ufeffyou\u00ad'), 'kill you');
    assert.equal(normalizeForMatch('a\u0001b\u007fc'), 'a b c');
  });

  it('folds katakana into hiragana (ja)', () => {
    assert.equal(normalizeForMatch('カタカナ'), 'かたかな');
    assert.equal(normalizeForMatch('ヴァイオリン'), 'ゔぁいおりん');
    assert.equal(normalizeForMatch('ン'), 'ん');
    // half-width katakana becomes full-width via NFKC, then hiragana
    assert.equal(normalizeForMatch('ｶﾀｶﾅ'), 'かたかな');
    // the prolonged sound mark ー (U+30FC) is outside the folded range
    assert.equal(normalizeForMatch('コーヒー'), 'こーひー');
  });

  it('joins runs of four or more single latin letters separated by spaces', () => {
    assert.equal(normalizeForMatch('k i l l  y o u'), 'kill y o u');
    assert.equal(normalizeForMatch('s e l f h a r m'), 'selfharm');
    assert.equal(normalizeForMatch('a b c'), 'a b c');
    assert.equal(normalizeForMatch('xa b c dx'), 'xa b c dx');
  });

  it('returns empty string for nullish input and stringifies other types', () => {
    assert.equal(normalizeForMatch(null), '');
    assert.equal(normalizeForMatch(undefined), '');
    assert.equal(normalizeForMatch(''), '');
    assert.equal(normalizeForMatch(12), '12');
    assert.equal(normalizeForMatch(false), 'false');
  });

  it('is idempotent', () => {
    for (const s of ['  Ｈｅｌｌｏ カタカナ k i l l ', 'x\u200by', '日本語 English']) {
      const once = normalizeForMatch(s);
      assert.equal(normalizeForMatch(once), once);
    }
  });
});

describe('primaryOutputLanguage', () => {
  it('detects English', () => {
    assert.equal(primaryOutputLanguage('Take one slow breath.'), 'en');
    assert.equal(primaryOutputLanguage('HELLO'), 'en');
  });

  it('detects Japanese via kana', () => {
    assert.equal(primaryOutputLanguage('こんにちは'), 'ja');
    assert.equal(primaryOutputLanguage('カタカナ'), 'ja');
    assert.equal(primaryOutputLanguage('ｱｲｳ'), 'ja');
    assert.equal(primaryOutputLanguage('今日はゆっくり休みましょう'), 'ja');
  });

  it('classifies Han-only text as zh', () => {
    assert.equal(primaryOutputLanguage('漢字'), 'zh');
    assert.equal(primaryOutputLanguage('中文内容'), 'zh');
  });

  it('classifies kana with more Han and no latin as ja', () => {
    assert.equal(primaryOutputLanguage('漢字漢字あ'), 'ja');
    assert.equal(primaryOutputLanguage('日本語の文章ですけど'), 'ja');
  });

  it('classifies Han-majority text mixed with latin as zh', () => {
    assert.equal(primaryOutputLanguage('漢字漢字漢字 a'), 'zh');
    assert.equal(primaryOutputLanguage('中文内容很多 ok'), 'zh');
  });

  it('uses the majority script for mixed text', () => {
    assert.equal(primaryOutputLanguage('hello 日本'), 'en');
    assert.equal(primaryOutputLanguage('日本 hello world!!'), 'en');
    assert.equal(primaryOutputLanguage('hello あ'), 'en');
    assert.equal(primaryOutputLanguage('中文 and かな あ'), 'ja');
  });

  it('returns other for empty, whitespace, digits or punctuation only', () => {
    for (const v of ['', '   ', '123', '!!!', null, undefined, '\u200b']) {
      assert.equal(primaryOutputLanguage(v), 'other', String(v));
    }
  });

  it('always returns one of the four documented labels', () => {
    for (const v of ['a', 'あ', '漢', '漢a', 'あ漢b', '1', '🙂']) {
      assert.ok(['en', 'zh', 'ja', 'other'].includes(primaryOutputLanguage(v)));
    }
  });
});

describe('visibleLength', () => {
  it('counts visible characters after dropping invisible and control chars', () => {
    assert.equal(visibleLength('a\u200bb'), 2);
    assert.equal(visibleLength('  ab  '), 2);
    assert.equal(visibleLength('a\u0000b'), 2);
  });

  it('counts by code point, not UTF-16 units', () => {
    assert.equal(visibleLength('𠮷野'), 2);
    assert.equal(visibleLength('🙂'), 1);
  });

  it('returns 0 for nullish or blank input', () => {
    assert.equal(visibleLength(null), 0);
    assert.equal(visibleLength(undefined), 0);
    assert.equal(visibleLength('   '), 0);
  });
});

describe('INVISIBLE_FORMAT_CHARS_RE', () => {
  it('is a global regex over the documented invisible characters', () => {
    assert.ok(INVISIBLE_FORMAT_CHARS_RE.global);
    assert.equal('\u200b\u200c\u200d\u2060\ufeff\u00adx'.replace(INVISIBLE_FORMAT_CHARS_RE, ''), 'x');
  });
});
