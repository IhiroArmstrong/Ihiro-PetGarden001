/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage Wave 12 · seasonal/christmasCorpus.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CHRISTMAS_CORPUS,
  isChristmasCorpusOk,
  pickChristmasLineForDay,
  seasonalLineText
} from './christmasCorpus.js';

const decDays = (year) =>
  Array.from({ length: 31 }, (_, i) => year + '-12-' + String(i + 1).padStart(2, '0'));

describe('CHRISTMAS_CORPUS content', () => {
  it('is frozen with frozen lines', () => {
    assert.ok(Object.isFrozen(CHRISTMAS_CORPUS));
    for (const line of CHRISTMAS_CORPUS) assert.ok(Object.isFrozen(line), line.id);
  });

  it('has six lines with unique christmas-NN ids', () => {
    assert.equal(CHRISTMAS_CORPUS.length, 6);
    const ids = CHRISTMAS_CORPUS.map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^christmas-0[1-6]$/);
  });

  it('every line has non-empty trimmed en and ja text, and ja differs from en', () => {
    for (const line of CHRISTMAS_CORPUS) {
      assert.equal(typeof line.en, 'string');
      assert.equal(typeof line.ja, 'string');
      assert.ok(line.en.trim().length > 0, line.id);
      assert.ok(line.ja.trim().length > 0, line.id);
      assert.equal(line.en, line.en.trim());
      assert.equal(line.ja, line.ja.trim());
      assert.notEqual(line.ja, line.en);
      assert.match(line.ja, /[\u3040-\u30ff\u4e00-\u9fff]/, 'ja contains kana/kanji ' + line.id);
    }
  });

  it('every line is review=ok so the corpus gate passes', () => {
    for (const line of CHRISTMAS_CORPUS) assert.equal(line.review, 'ok', line.id);
    assert.equal(isChristmasCorpusOk(), true);
  });
});

describe('pickChristmasLineForDay', () => {
  it('is deterministic: same day → same line across calls', () => {
    for (const d of decDays(2026)) {
      assert.equal(pickChristmasLineForDay(d), pickChristmasLineForDay(d));
    }
  });

  it('always returns an ok line from the default corpus', () => {
    for (const d of [...decDays(2026), ...decDays(2027), '2026-01-01']) {
      const line = pickChristmasLineForDay(d);
      assert.ok(CHRISTMAS_CORPUS.includes(line), d);
      assert.equal(line.review, 'ok');
    }
  });

  it('rotates across all six lines over a month of days', () => {
    const seen = new Set(decDays(2026).map((d) => pickChristmasLineForDay(d).id));
    assert.equal(seen.size, 6);
  });

  it('nullish / empty dayIso is treated as empty string and still returns a line', () => {
    const base = pickChristmasLineForDay('');
    assert.ok(base);
    assert.equal(pickChristmasLineForDay(null), base);
    assert.equal(pickChristmasLineForDay(undefined), base);
  });

  it('non-string dayIso is stringified without throwing', () => {
    assert.equal(pickChristmasLineForDay(20261224), pickChristmasLineForDay('20261224'));
  });

  it('skips non-ok lines in a custom pool', () => {
    const pool = [
      { id: 'a', en: 'a', ja: 'あ', review: 'draft' },
      { id: 'b', en: 'b', ja: 'い', review: 'ok' },
      { id: 'c', en: 'c', ja: 'う', review: 'pending-reconfirm' }
    ];
    for (const d of decDays(2026)) assert.equal(pickChristmasLineForDay(d, pool).id, 'b');
  });

  it('returns null when the pool has no ok lines or is empty', () => {
    assert.equal(pickChristmasLineForDay('2026-12-24', []), null);
    assert.equal(
      pickChristmasLineForDay('2026-12-24', [
        { id: 'a', en: 'a', ja: 'あ', review: 'draft' },
        { id: 'b', en: 'b', ja: 'い', review: 'pending-reconfirm' }
      ]),
      null
    );
  });

  it('does not mutate a custom pool', () => {
    const pool = Object.freeze([
      Object.freeze({ id: 'a', en: 'a', ja: 'あ', review: 'ok' }),
      Object.freeze({ id: 'b', en: 'b', ja: 'い', review: 'draft' })
    ]);
    assert.equal(pickChristmasLineForDay('2026-12-25', pool).id, 'a');
    assert.equal(pool.length, 2);
  });
});

describe('seasonalLineText (shared en/ja resolver)', () => {
  const line = CHRISTMAS_CORPUS[0];

  it('returns en by default and for en locales', () => {
    assert.equal(seasonalLineText(line), line.en);
    assert.equal(seasonalLineText(line, 'en'), line.en);
    assert.equal(seasonalLineText(line, 'en-US'), line.en);
  });

  it('returns ja for ja and ja-* locales, case-insensitive', () => {
    for (const loc of ['ja', 'ja-JP', 'JA', 'Ja-jp']) {
      assert.equal(seasonalLineText(line, loc), line.ja, loc);
    }
  });

  it('falls back to en for other locales (zh) and nullish/empty locale', () => {
    for (const loc of ['zh', 'zh-CN', null, undefined, '']) {
      assert.equal(seasonalLineText(line, loc), line.en, String(loc));
    }
  });

  it('ja locale falls back to en when ja text is missing or empty', () => {
    assert.equal(seasonalLineText({ en: 'x' }, 'ja'), 'x');
    assert.equal(seasonalLineText({ en: 'x', ja: '' }, 'ja'), 'x');
  });

  it('returns empty string when en is missing', () => {
    assert.equal(seasonalLineText({ ja: 'や' }, 'en'), '');
    assert.equal(seasonalLineText({}, 'ja'), '');
  });

  it('returns empty string for nullish / falsy line', () => {
    for (const l of [null, undefined, 0, '']) assert.equal(seasonalLineText(l, 'ja'), '');
  });

  it('resolves every corpus line in both en and ja', () => {
    for (const l of CHRISTMAS_CORPUS) {
      assert.equal(seasonalLineText(l, 'en'), l.en);
      assert.equal(seasonalLineText(l, 'ja'), l.ja);
    }
  });
});
