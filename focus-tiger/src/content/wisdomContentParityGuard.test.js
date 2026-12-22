/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALM_ACTION_ARRIVE_EN,
  CALM_ACTION_ARRIVE_JA,
  CALM_ACTION_RECOVER_EN,
  CALM_ACTION_RECOVER_JA,
  CALM_ACTION_REFLECT_EN,
  CALM_ACTION_REFLECT_JA,
  CALM_ACTION_TRANSITION_EN,
  CALM_ACTION_TRANSITION_JA,
  findCalmActionArriveEntry,
  findCalmActionRecoverEntry,
  findCalmActionReflectEntry,
  findCalmActionTransitionEntry,
  getCalmActionArrivePool,
  getCalmActionRecoverPool,
  getCalmActionReflectPool,
  getCalmActionTransitionPool
} from './calm-action-wisdom/index.js';
import {
  DAILY_WISDOM_EN,
  DAILY_WISDOM_JA,
  findDailyWisdomAttribution,
  findDailyWisdomEntry,
  findDailyWisdomText,
  getDailyWisdomPool
} from './daily-wisdom/index.js';
import {
  DailyWisdomStore,
  hashDateKey,
  pickDailyWisdomId,
  selectWisdomId
} from '../core/DailyWisdomStore.js';

const JP = /[\u3040-\u30ff\u3400-\u9fff]/;

const POOLS = [
  ['arrive', CALM_ACTION_ARRIVE_EN, CALM_ACTION_ARRIVE_JA, 14],
  ['recover', CALM_ACTION_RECOVER_EN, CALM_ACTION_RECOVER_JA, 14],
  ['reflect', CALM_ACTION_REFLECT_EN, CALM_ACTION_REFLECT_JA, 20],
  ['transition', CALM_ACTION_TRANSITION_EN, CALM_ACTION_TRANSITION_JA, 10],
  ['daily', DAILY_WISDOM_EN, DAILY_WISDOM_JA, 14]
];

const GETTERS = [
  ['arrive', getCalmActionArrivePool, CALM_ACTION_ARRIVE_EN, CALM_ACTION_ARRIVE_JA],
  ['recover', getCalmActionRecoverPool, CALM_ACTION_RECOVER_EN, CALM_ACTION_RECOVER_JA],
  ['reflect', getCalmActionReflectPool, CALM_ACTION_REFLECT_EN, CALM_ACTION_REFLECT_JA],
  ['transition', getCalmActionTransitionPool, CALM_ACTION_TRANSITION_EN, CALM_ACTION_TRANSITION_JA],
  ['daily', getDailyWisdomPool, DAILY_WISDOM_EN, DAILY_WISDOM_JA]
];

const FINDERS = [
  ['arrive', findCalmActionArriveEntry, CALM_ACTION_ARRIVE_EN, CALM_ACTION_ARRIVE_JA],
  ['recover', findCalmActionRecoverEntry, CALM_ACTION_RECOVER_EN, CALM_ACTION_RECOVER_JA],
  ['reflect', findCalmActionReflectEntry, CALM_ACTION_REFLECT_EN, CALM_ACTION_REFLECT_JA],
  ['transition', findCalmActionTransitionEntry, CALM_ACTION_TRANSITION_EN, CALM_ACTION_TRANSITION_JA],
  ['daily', findDailyWisdomEntry, DAILY_WISDOM_EN, DAILY_WISDOM_JA]
];

test('EN/JA pools keep the frozen sizes and identical id order', () => {
  for (const [name, en, ja, size] of POOLS) {
    assert.equal(en.length, size, name + ' en size');
    assert.equal(ja.length, size, name + ' ja size');
    assert.deepEqual(ja.map((e) => e.id), en.map((e) => e.id), name + ' id order');
    assert.ok(Object.isFrozen(en) && Object.isFrozen(ja), name + ' frozen');
  }
});

test('ids are unique non-empty strings and entries share the same field shape per id', () => {
  for (const [name, en, ja] of POOLS) {
    for (const pool of [en, ja]) {
      const ids = pool.map((e) => e.id);
      assert.equal(new Set(ids).size, ids.length, name + ' duplicate id');
      for (const e of pool) {
        assert.equal(typeof e.id, 'string');
        assert.ok(e.id.trim().length > 0);
      }
    }
    for (const a of en) {
      const b = ja.find((e) => e.id === a.id);
      assert.ok(b, name + ' missing ja ' + a.id);
      assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), name + ' shape ' + a.id);
    }
  }
});

test('no empty or whitespace-only text, and no duplicate texts within a pool', () => {
  for (const [name, en, ja] of POOLS) {
    for (const pool of [en, ja]) {
      for (const e of pool) {
        assert.equal(typeof e.text, 'string', name + ' ' + e.id);
        assert.ok(e.text.trim().length > 0, name + ' empty ' + e.id);
        assert.equal(e.text, e.text.trim(), name + ' untrimmed ' + e.id);
        if ('attribution' in e) {
          assert.equal(typeof e.attribution, 'string');
          assert.ok(e.attribution.trim().length > 0, name + ' empty attribution ' + e.id);
        }
      }
      const texts = pool.map((e) => e.text);
      assert.equal(new Set(texts).size, texts.length, name + ' duplicate text');
    }
  }
});

test('every JA entry is actually Japanese: has kana/kanji, no Latin words, differs from EN', () => {
  for (const [name, en, ja] of POOLS) {
    for (const b of ja) {
      const a = en.find((e) => e.id === b.id);
      assert.ok(JP.test(b.text), name + ' ja text lacks Japanese: ' + b.id);
      assert.equal(b.text.match(/[A-Za-z]{2,}/g), null, name + ' ja text has Latin words: ' + b.id + ' → ' + b.text);
      assert.notEqual(b.text, a.text, name + ' ja text identical to en: ' + b.id);
      if (typeof b.attribution === 'string') {
        assert.ok(JP.test(b.attribution), name + ' ja attribution lacks Japanese: ' + b.id);
        assert.equal(b.attribution.match(/[A-Za-z]{2,}/g), null, name + ' ja attribution Latin: ' + b.id);
      }
    }
  }
});

test('EN entries contain no Japanese characters (no swapped locale files)', () => {
  for (const [name, en] of POOLS) {
    for (const a of en) {
      assert.equal(JP.test(a.text), false, name + ' en has Japanese: ' + a.id);
    }
  }
});

test('pool getters return JA only for exact "ja" and fall back to EN otherwise', () => {
  for (const [name, get, en, ja] of GETTERS) {
    assert.equal(get('ja'), ja, name);
    assert.equal(get('en'), en, name);
    assert.equal(get(), en, name + ' default');
    for (const loc of ['ja-JP', 'JA', 'ja ', ' ja', 'fr', 'zh', 'de', 'es', '', null, undefined, 0, {}]) {
      assert.equal(get(loc), en, name + ' locale ' + JSON.stringify(loc));
    }
  }
});

test('finders resolve ids per locale, fall back to EN, and return null for empty/unknown ids', () => {
  for (const [name, find, en, ja] of FINDERS) {
    for (let i = 0; i < en.length; i += 1) {
      assert.equal(find(en[i].id, 'en'), en[i], name);
      assert.equal(find(ja[i].id, 'ja'), ja[i], name);
      assert.equal(find(en[i].id, 'fr'), en[i], name + ' unknown locale');
    }
    for (const bad of ['', null, undefined, 0, false]) {
      assert.equal(find(bad, 'ja'), null, name + ' empty id ' + String(bad));
    }
    assert.equal(find('__no_such_id__', 'ja'), null, name);
    assert.equal(find('__no_such_id__'), null, name);
  }
});

test('daily wisdom text/attribution helpers return strings and empty for unknown ids', () => {
  for (const e of DAILY_WISDOM_JA) {
    assert.equal(findDailyWisdomText(e.id, 'ja'), e.text);
    assert.equal(findDailyWisdomAttribution(e.id, 'ja'), typeof e.attribution === 'string' ? e.attribution : '');
  }
  assert.equal(findDailyWisdomAttribution('catch-this-moment', 'ja'), '');
  assert.equal(findDailyWisdomText('__nope__', 'ja'), '');
  assert.equal(findDailyWisdomAttribution('__nope__', 'ja'), '');
  assert.equal(findDailyWisdomText(null), '');
});

test('daily wisdom selection is stable for odd date keys and never indexes out of range', () => {
  const ids = DAILY_WISDOM_JA.map((e) => e.id);
  const keys = ['2026-12-22', 'Invalid Date', 'NaN', '0000-01-01', '9999-12-31', '-271821-04-20', '', null, undefined, 'x'.repeat(5000)];
  for (const k of keys) {
    assert.ok(Number.isInteger(hashDateKey(k)) && hashDateKey(k) >= 0);
    const id = selectWisdomId(k, ids);
    assert.ok(ids.includes(id), 'select ' + String(k));
    assert.equal(selectWisdomId(k, ids), id, 'deterministic');
    const picked = pickDailyWisdomId(k, ids, ids.slice(0, 5));
    assert.ok(ids.includes(picked), 'pick ' + String(k));
  }
  assert.equal(selectWisdomId('2026-12-22', []), null);
  assert.equal(selectWisdomId('2026-12-22', null), null);
  assert.equal(pickDailyWisdomId('2026-12-22', []), null);
  assert.ok(ids.includes(pickDailyWisdomId('2026-12-22', ids, ids, -10)));
  assert.ok(ids.includes(pickDailyWisdomId('2026-12-22', ids, ids, 1e9)));
  assert.ok(ids.includes(pickDailyWisdomId('2026-12-22', ids, ids, NaN)));
});

test('DailyWisdomStore resolves a valid pool id for odd date keys and null for empty key/pool', () => {
  const pool = DAILY_WISDOM_EN;
  const ids = pool.map((e) => e.id);
  for (const k of ['Invalid Date', 'NaN', '9999-12-31', '0001-01-01']) {
    const store = new DailyWisdomStore({ storage: null });
    const id = store.resolveQuoteId(k, pool);
    assert.ok(ids.includes(id), String(k));
    assert.equal(store.resolveQuoteId(k, pool), id, 'same day stable');
  }
  const store = new DailyWisdomStore({ storage: null });
  assert.equal(store.resolveQuoteId('', pool), null);
  assert.equal(store.resolveQuoteId(null, pool), null);
  assert.equal(store.resolveQuoteId('2026-12-22', []), null);
  assert.equal(store.resolveQuoteId('2026-12-22', null), null);
});

test('DailyWisdomStore survives corrupted stored JSON', () => {
  const ids = DAILY_WISDOM_JA.map((e) => e.id);
  for (const raw of ['{bad', 'null', '[]', '"str"', '{"dateKey":5,"quoteId":[],"recentIds":"x"}']) {
    const storage = {
      getItem: () => raw,
      setItem: () => {}
    };
    const store = new DailyWisdomStore({ storage });
    const id = store.resolveQuoteId('2026-12-22', DAILY_WISDOM_JA);
    assert.ok(ids.includes(id), raw);
  }
});
