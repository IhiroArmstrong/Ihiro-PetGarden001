/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage Wave 12 · seasonal/halloweenCorpus.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  HALLOWEEN_CORPUS,
  isHalloweenCorpusOk,
  pickHalloweenLineForDay
} from './halloweenCorpus.js';
import { seasonalLineText } from './christmasCorpus.js';

const octDays = (year) =>
  Array.from({ length: 31 }, (_, i) => year + '-10-' + String(i + 1).padStart(2, '0'));

describe('HALLOWEEN_CORPUS content', () => {
  it('is frozen with frozen lines', () => {
    assert.ok(Object.isFrozen(HALLOWEEN_CORPUS));
    for (const line of HALLOWEEN_CORPUS) assert.ok(Object.isFrozen(line), line.id);
  });

  it('has six lines with unique halloween-NN ids', () => {
    assert.equal(HALLOWEEN_CORPUS.length, 6);
    const ids = HALLOWEEN_CORPUS.map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^halloween-0[1-6]$/);
  });

  it('every line has non-empty trimmed en and ja text; ja contains kana/kanji', () => {
    for (const line of HALLOWEEN_CORPUS) {
      assert.ok(line.en.trim().length > 0, line.id);
      assert.ok(line.ja.trim().length > 0, line.id);
      assert.equal(line.en, line.en.trim());
      assert.equal(line.ja, line.ja.trim());
      assert.notEqual(line.ja, line.en);
      assert.match(line.ja, /[\u3040-\u30ff\u4e00-\u9fff]/, line.id);
    }
  });

  it('every line is review=ok so the corpus gate passes', () => {
    for (const line of HALLOWEEN_CORPUS) assert.equal(line.review, 'ok', line.id);
    assert.equal(isHalloweenCorpusOk(), true);
  });

  it('resolves each line through the shared seasonalLineText in en and ja', () => {
    for (const line of HALLOWEEN_CORPUS) {
      assert.equal(seasonalLineText(line, 'en'), line.en);
      assert.equal(seasonalLineText(line, 'ja-JP'), line.ja);
    }
  });
});

describe('pickHalloweenLineForDay', () => {
  it('is deterministic for the same day', () => {
    for (const d of octDays(2026)) {
      assert.equal(pickHalloweenLineForDay(d), pickHalloweenLineForDay(d));
    }
  });

  it('always returns an ok line from the default corpus', () => {
    for (const d of [...octDays(2026), ...octDays(2027)]) {
      const line = pickHalloweenLineForDay(d);
      assert.ok(HALLOWEEN_CORPUS.includes(line), d);
    }
  });

  it('rotates across all six lines over October', () => {
    const seen = new Set(octDays(2026).map((d) => pickHalloweenLineForDay(d).id));
    assert.equal(seen.size, 6);
  });

  it('nullish / empty dayIso behaves like empty string', () => {
    const base = pickHalloweenLineForDay('');
    assert.ok(base);
    assert.equal(pickHalloweenLineForDay(null), base);
    assert.equal(pickHalloweenLineForDay(undefined), base);
  });

  it('skips draft / pending lines in a custom pool', () => {
    const pool = [
      { id: 'a', en: 'a', ja: 'あ', review: 'pending-reconfirm' },
      { id: 'b', en: 'b', ja: 'い', review: 'ok' },
      { id: 'c', en: 'c', ja: 'う', review: 'draft' }
    ];
    for (const d of octDays(2026)) assert.equal(pickHalloweenLineForDay(d, pool).id, 'b');
  });

  it('returns null when no ok lines exist', () => {
    assert.equal(pickHalloweenLineForDay('2026-10-31', []), null);
    assert.equal(
      pickHalloweenLineForDay('2026-10-31', [{ id: 'a', en: 'a', ja: 'あ', review: 'draft' }]),
      null
    );
  });

  it('distributes over multiple ok lines in a custom pool', () => {
    const pool = [
      { id: 'a', en: 'a', ja: 'あ', review: 'ok' },
      { id: 'b', en: 'b', ja: 'い', review: 'ok' }
    ];
    const seen = new Set(octDays(2026).map((d) => pickHalloweenLineForDay(d, pool).id));
    assert.deepEqual([...seen].sort(), ['a', 'b']);
  });
});
