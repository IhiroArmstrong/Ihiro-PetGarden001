/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for desktop/companion/l2Persona.js (Yin persona prompt, locale, history).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  L2_PROMPT_HISTORY_MAX_ROWS,
  buildCompanionL2Prompt,
  buildReflectionCompanionPrompt,
  historyForGeneratePrompt,
  isCompanionChatGenerateLine
} from './l2Persona.js';

const replyLang = (prompt) => (prompt.match(/Reply in (\w+)/) || [])[1];
const userLine = (prompt) => prompt.split('\n').find((l) => l.startsWith('User: '));

describe('l2Persona edge guard · locale → reply language', () => {
  const cases = [
    ['en', 'English'],
    ['ja', 'Japanese'],
    ['zh', 'Chinese'],
    ['fr', 'French'],
    ['de', 'German'],
    ['it', 'Italian'],
    ['es', 'Spanish'],
    ['ja-JP', 'English'],
    ['ja_JP', 'English'],
    ['en-US', 'English'],
    ['JA', 'English'],
    ['Ja', 'English'],
    ['', 'English'],
    ['   ', 'English'],
    [null, 'English'],
    [undefined, 'English'],
    [42, 'English'],
    [{}, 'English'],
    [['ja'], 'English'],
    ['toString', 'English'],
    ['constructor', 'English'],
    ['__proto__', 'English']
  ];
  for (const [locale, expected] of cases) {
    test('locale ' + JSON.stringify(locale) + ' → ' + expected, () => {
      assert.equal(replyLang(buildCompanionL2Prompt({ text: 'I could not sleep', locale })), expected);
      assert.equal(replyLang(buildReflectionCompanionPrompt({ answers: { notice: 'rain' }, locale })), expected);
    });
  }

  test('ja reflection uses the shorter Japanese length hint; others use the default hint', () => {
    assert.match(buildReflectionCompanionPrompt({ answers: { notice: '雨' }, locale: 'ja' }), /under 55 Japanese characters/);
    assert.match(buildReflectionCompanionPrompt({ answers: { notice: 'rain' }, locale: 'en' }), /under 130 characters/);
  });

  test('no args builds an English prompt ending with Yin:', () => {
    const p = buildCompanionL2Prompt();
    assert.equal(replyLang(p), 'English');
    assert.ok(p.endsWith('Yin:'));
  });
});

describe('l2Persona edge guard · user text and context bounds', () => {
  test('user text is capped at 280 chars', () => {
    const line = userLine(buildCompanionL2Prompt({ text: 'x'.repeat(5000) }));
    assert.equal(line, 'User: ' + 'x'.repeat(280));
  });

  test('non-string user text is stringified without throwing', () => {
    assert.equal(userLine(buildCompanionL2Prompt({ text: 123 })), 'User: 123');
    assert.equal(userLine(buildCompanionL2Prompt({ text: null })), 'User: ');
  });

  test('explicit null options object throws (callers always pass an object or omit it)', () => {
    assert.throws(() => buildCompanionL2Prompt(null), TypeError);
  });

  test('history rows are capped at 200 chars each and malformed rows are dropped', () => {
    const p = buildCompanionL2Prompt({
      text: 'hi there friend',
      history: [null, { role: 'user' }, { role: 'yin', text: 5, source: 'generate' }, 'str', { role: 'user', text: 'y'.repeat(500) }]
    });
    assert.ok(p.includes('User: ' + 'y'.repeat(200) + '\n'));
    assert.equal(p.includes('y'.repeat(201)), false);
    assert.equal(p.includes('[object'), false);
  });

  test('empty / non-array history produces no Recent turns block', () => {
    for (const history of [[], null, undefined, {}, 'abc', 5]) {
      assert.equal(buildCompanionL2Prompt({ text: 'hello friend', history }).includes('Recent turns:'), false);
    }
  });

  test('unknown roles are rendered as Yin lines (documented)', () => {
    const p = buildCompanionL2Prompt({ text: 'hello friend', history: [{ role: 'bot', text: 'mystery line here' }] });
    assert.ok(p.includes('Yin: mystery line here'));
  });

  test('memory summaries: non-strings dropped, at most 3 kept, non-array ignored', () => {
    const p = buildCompanionL2Prompt({ text: 'hello friend', memorySummaries: [null, 5, '  ', 'likes tea', 'walks', 'reads', 'fourth memory'] });
    assert.ok(p.includes('- likes tea'));
    assert.equal(p.includes('fourth memory'), false);
    assert.equal(buildCompanionL2Prompt({ text: 'hello friend', memorySummaries: 'tea' }).includes('gently recall'), false);
  });

  test('pattern insights: rows missing id or claim are dropped', () => {
    const p = buildCompanionL2Prompt({ text: 'hello friend', patternInsights: [null, {}, { id: 'x' }, { id: 'y', claim: 'c' }] });
    assert.ok(p.includes('- y: c'));
    assert.equal(p.includes('- x'), false);
    assert.doesNotThrow(() => buildCompanionL2Prompt({ text: 'hello friend', patternInsights: 'bad' }));
  });

  test('huge history stays bounded by the history row cap', () => {
    const history = Array.from({ length: 500 }, (_, i) => ({ role: i % 2 ? 'yin' : 'user', text: 'turn number ' + i, source: 'generate' }));
    const p = buildCompanionL2Prompt({ text: 'hello friend', history });
    const recent = p.split('Recent turns:\n')[1].split('\n').filter((l) => /^(User|Yin): turn number /.test(l));
    assert.equal(recent.length, L2_PROMPT_HISTORY_MAX_ROWS);
    assert.ok(recent[recent.length - 1].endsWith('turn number 499'));
  });
});

describe('l2Persona edge guard · historyForGeneratePrompt', () => {
  test('non-array history → []', () => {
    for (const h of [null, undefined, {}, 'abc', 5]) assert.deepEqual(historyForGeneratePrompt(h), []);
  });

  test('corpus-backed Yin exchange and its preceding user turn are dropped', () => {
    const rows = [
      { role: 'user', text: 'keep me' },
      { role: 'yin', text: 'generated', source: 'generate' },
      { role: 'user', text: 'drop me' },
      { role: 'yin', text: 'corpus line', source: 'corpus' }
    ];
    assert.deepEqual(historyForGeneratePrompt(rows), rows.slice(0, 2));
  });

  test('invalid maxRows falls back to default; fractional maxRows floors via slice', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ role: 'user', text: 'u' + i }));
    assert.equal(historyForGeneratePrompt(rows, NaN).length, L2_PROMPT_HISTORY_MAX_ROWS);
    assert.equal(historyForGeneratePrompt(rows, -1).length, L2_PROMPT_HISTORY_MAX_ROWS);
    assert.equal(historyForGeneratePrompt(rows, Infinity).length, L2_PROMPT_HISTORY_MAX_ROWS);
    assert.equal(historyForGeneratePrompt(rows, '3').length, L2_PROMPT_HISTORY_MAX_ROWS);
    assert.equal(historyForGeneratePrompt(rows, 2.5).length, 2);
  });

  test('holes and primitives in history are kept as-is without throwing', () => {
    assert.doesNotThrow(() => historyForGeneratePrompt([null, undefined, 5, { role: 'user' }]));
  });

  test('does not mutate the input history', () => {
    const rows = [{ role: 'user', text: 'a' }, { role: 'yin', text: 'b', source: 'corpus' }];
    const copy = JSON.stringify(rows);
    historyForGeneratePrompt(rows);
    assert.equal(JSON.stringify(rows), copy);
  });
});

describe('l2Persona edge guard · reflection answers', () => {
  test('no written answers → explicit empty-answers line', () => {
    for (const answers of [{}, [], { notice: 5, emotion: null }, { notice: '   ' }]) {
      assert.ok(buildReflectionCompanionPrompt({ answers }).includes('left no written answers'));
    }
  });

  test('answers are capped at 280 chars', () => {
    const p = buildReflectionCompanionPrompt({ answers: { notice: 'z'.repeat(1000) } });
    assert.ok(p.includes('What they noticed: ' + 'z'.repeat(280)));
    assert.equal(p.includes('z'.repeat(281)), false);
  });

  test('explicit null answers throws (documented caller contract)', () => {
    assert.throws(() => buildReflectionCompanionPrompt({ answers: null }), TypeError);
  });

  test('no args works', () => {
    assert.ok(buildReflectionCompanionPrompt().includes('left no written answers'));
  });
});

describe('l2Persona edge guard · chat-line detection', () => {
  test('questions and chat openers are chat; mood lines are observe', () => {
    assert.equal(isCompanionChatGenerateLine('What do you eat?'), true);
    assert.equal(isCompanionChatGenerateLine('how are you'), true);
    assert.equal(isCompanionChatGenerateLine('今天做什么'), true);
    assert.equal(isCompanionChatGenerateLine('今日は眠れなかった'), false);
    assert.equal(isCompanionChatGenerateLine('I felt tired today'), false);
  });

  test('nullish / non-string input does not throw', () => {
    for (const v of [null, undefined, {}, [], 5]) assert.equal(typeof isCompanionChatGenerateLine(v), 'boolean');
    assert.equal(isCompanionChatGenerateLine(), false);
  });
});
