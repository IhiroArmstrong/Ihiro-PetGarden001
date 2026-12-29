/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 5 — direct unit tests for
 * `confide/confideEmotionKeywords.js` (UJ-22 私密倾诉 Thought Drop).
 *
 * Rule-only emotion keyword tables + phrase matcher used by
 * `confideClassify.js` to route a confide message into
 * anxious / tired / stuck / sad / scattered.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  EMOTION_PHRASES,
  textMatchesAnyPhrase
} from './confideEmotionKeywords.js';
import { CONFIDE_ROUTE, CONFIDE_EMOTION_PRIORITY } from './confideRoutes.js';

const EMOTION_ROUTES = [
  CONFIDE_ROUTE.ANXIOUS,
  CONFIDE_ROUTE.TIRED,
  CONFIDE_ROUTE.STUCK,
  CONFIDE_ROUTE.LONELY,
  CONFIDE_ROUTE.SAD,
  CONFIDE_ROUTE.SCATTERED
];

describe('EMOTION_PHRASES · table shape', () => {
  it('has exactly the six emotion routes as keys', () => {
    assert.deepEqual(Object.keys(EMOTION_PHRASES).sort(), [...EMOTION_ROUTES].sort());
  });

  it('covers every route in the classifier priority list', () => {
    for (const route of CONFIDE_EMOTION_PRIORITY) {
      assert.ok(Array.isArray(EMOTION_PHRASES[route]), `missing bucket ${route}`);
    }
  });

  it('is frozen, and every bucket is frozen, non-empty and duplicate-free', () => {
    assert.ok(Object.isFrozen(EMOTION_PHRASES));
    for (const route of EMOTION_ROUTES) {
      const bucket = EMOTION_PHRASES[route];
      assert.ok(Object.isFrozen(bucket), `${route} not frozen`);
      assert.ok(bucket.length > 0, `${route} empty`);
      assert.equal(new Set(bucket).size, bucket.length, `${route} has duplicates`);
      for (const phrase of bucket) {
        assert.equal(typeof phrase, 'string');
        assert.ok(phrase.length > 0);
        assert.equal(phrase, phrase.trim(), `${route}: "${phrase}" has padding`);
      }
    }
  });

  it('each bucket carries English phrases and CJK (Chinese / Japanese) phrases', () => {
    for (const route of EMOTION_ROUTES) {
      const bucket = EMOTION_PHRASES[route];
      assert.ok(bucket.some((p) => /^[a-z ]+$/.test(p)), `${route} lacks English`);
      assert.ok(bucket.some((p) => /\p{Script=Han}/u.test(p)), `${route} lacks Han`);
    }
  });

  it('no phrase is shared between two buckets', () => {
    const seen = new Map();
    for (const route of EMOTION_ROUTES) {
      for (const phrase of EMOTION_PHRASES[route]) {
        const key = phrase.toLowerCase();
        assert.equal(seen.has(key), false, `"${phrase}" in ${seen.get(key)} and ${route}`);
        seen.set(key, route);
      }
    }
  });

  it('table cannot be mutated by callers', () => {
    assert.throws(() => {
      EMOTION_PHRASES[CONFIDE_ROUTE.SAD].push('x');
    }, TypeError);
  });
});

describe('textMatchesAnyPhrase · English', () => {
  const anxious = EMOTION_PHRASES[CONFIDE_ROUTE.ANXIOUS];

  it('matches a plain English phrase', () => {
    assert.equal(textMatchesAnyPhrase('I feel anxious today', anxious), true);
  });

  it('is case-insensitive for Latin phrases', () => {
    assert.equal(textMatchesAnyPhrase('ANXIOUS', anxious), true);
    assert.equal(textMatchesAnyPhrase('So WoRrIeD', anxious), true);
  });

  it('ignores surrounding whitespace', () => {
    assert.equal(textMatchesAnyPhrase('   panic   ', anxious), true);
  });

  it('matches multi-word phrases', () => {
    const tired = EMOTION_PHRASES[CONFIDE_ROUTE.TIRED];
    assert.equal(textMatchesAnyPhrase('I am Burned Out', tired), true);
    assert.equal(textMatchesAnyPhrase('totally burnt out', tired), true);
    assert.equal(textMatchesAnyPhrase('racing thoughts again', EMOTION_PHRASES[CONFIDE_ROUTE.SCATTERED]), true);
  });

  it('matches as a substring (documented rule-only behaviour, no word boundary)', () => {
    assert.equal(textMatchesAnyPhrase('unsureness', ['sure']), true);
  });

  it('returns false when no phrase is present', () => {
    assert.equal(textMatchesAnyPhrase('I made soup for lunch.', anxious), false);
  });
});

describe('textMatchesAnyPhrase · Chinese and Japanese', () => {
  it('matches simplified and traditional Chinese phrases', () => {
    assert.equal(textMatchesAnyPhrase('今天有点焦虑', EMOTION_PHRASES[CONFIDE_ROUTE.ANXIOUS]), true);
    assert.equal(textMatchesAnyPhrase('最近很緊張', EMOTION_PHRASES[CONFIDE_ROUTE.ANXIOUS]), true);
    assert.equal(textMatchesAnyPhrase('心里沉沉的', EMOTION_PHRASES[CONFIDE_ROUTE.SAD]), true);
    assert.equal(textMatchesAnyPhrase('心裡沉沉的', EMOTION_PHRASES[CONFIDE_ROUTE.SAD]), true);
  });

  it('matches Japanese kana phrases', () => {
    assert.equal(textMatchesAnyPhrase('ちょっと心配です', EMOTION_PHRASES[CONFIDE_ROUTE.ANXIOUS]), true);
    assert.equal(textMatchesAnyPhrase('とても疲れた', EMOTION_PHRASES[CONFIDE_ROUTE.TIRED]), true);
    assert.equal(textMatchesAnyPhrase('行き詰まった', EMOTION_PHRASES[CONFIDE_ROUTE.STUCK]), true);
    assert.equal(textMatchesAnyPhrase('寂しい夜', EMOTION_PHRASES[CONFIDE_ROUTE.LONELY]), true);
    assert.equal(textMatchesAnyPhrase('雑念が多い', EMOTION_PHRASES[CONFIDE_ROUTE.SCATTERED]), true);
  });

  it('non-Latin phrase matches against the untrimmed raw text (still found with padding)', () => {
    assert.equal(textMatchesAnyPhrase('  累  ', EMOTION_PHRASES[CONFIDE_ROUTE.TIRED]), true);
  });

  it('every phrase in every bucket matches itself', () => {
    for (const route of EMOTION_ROUTES) {
      for (const phrase of EMOTION_PHRASES[route]) {
        assert.equal(
          textMatchesAnyPhrase(`... ${phrase} ...`, EMOTION_PHRASES[route]),
          true,
          `${route}: ${phrase}`
        );
      }
    }
  });
});

describe('textMatchesAnyPhrase · empty and malformed input', () => {
  const sad = EMOTION_PHRASES[CONFIDE_ROUTE.SAD];

  it('empty or whitespace-only text never matches', () => {
    assert.equal(textMatchesAnyPhrase('', sad), false);
    assert.equal(textMatchesAnyPhrase('   \n\t ', sad), false);
  });

  it('non-string text is treated as empty', () => {
    for (const bad of [null, undefined, 42, {}, [], true]) {
      assert.equal(textMatchesAnyPhrase(bad, sad), false);
    }
  });

  it('empty phrase list never matches', () => {
    assert.equal(textMatchesAnyPhrase('sad', []), false);
  });

  it('blank, null or undefined phrase entries are skipped, later phrases still match', () => {
    assert.equal(textMatchesAnyPhrase('anything', ['', '   ', null, undefined]), false);
    assert.equal(textMatchesAnyPhrase('sad day', ['', null, '  sad  ']), true);
  });

  it('non-string phrase entries are compared as strings', () => {
    assert.equal(textMatchesAnyPhrase('level 3 mood', [3]), true);
  });

  it('is idempotent across repeated calls', () => {
    const a = textMatchesAnyPhrase('难过', sad);
    const b = textMatchesAnyPhrase('难过', sad);
    assert.equal(a, true);
    assert.equal(a, b);
  });
});
