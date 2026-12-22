/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: Focus Essence wallet store and persisted growth-state.v1 boundaries.
// Fully offline (in-memory storage only, no network, no Chromium).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FocusEssenceStore,
  FOCUS_ESSENCE_STORAGE_KEY,
  emptyFocusEssenceWallet,
  parseFocusEssenceWallet
} from './FocusEssenceStore.js';
import {
  GROWTH_STATE_STORAGE_KEY,
  GROWTH_AUTHORIZED_GOAL_MAX,
  GROWTH_AUTHORIZED_GOAL_TEXT_MAX,
  addAuthorizedGrowthGoal,
  clearGrowthStateDerivedOnAdaptationReset,
  completeAuthorizedGrowthGoal,
  defaultGrowthStatePersisted,
  grantGrowthGoalsConsent,
  hasGrowthGoalsConsent,
  normalizeGrowthGoalText,
  normalizeGrowthStatePersisted,
  readGrowthStatePersisted,
  removeAuthorizedGrowthGoal,
  writeGrowthStatePersisted
} from './growthState/growthStateStore.js';

const TODAY = new Date(2026, 11, 22, 10, 0, 0);

function memoryStorage(seed = {}) {
  const bag = new Map(Object.entries(seed));
  return {
    bag,
    failWrite: false,
    getItem(k) {
      return bag.has(k) ? bag.get(k) : null;
    },
    setItem(k, v) {
      if (this.failWrite) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      bag.set(k, String(v));
    },
    removeItem(k) {
      bag.delete(k);
    }
  };
}

function essenceStore(seedText, now = () => TODAY) {
  const storage = memoryStorage(
    seedText === undefined ? {} : { [FOCUS_ESSENCE_STORAGE_KEY]: seedText }
  );
  return { storage, store: new FocusEssenceStore({ storage, now }) };
}

describe('FocusEssenceStore edge guard', () => {
  it('falls back to an empty wallet for corrupt / non-object persisted JSON', () => {
    for (const text of ['{bad', 'null', '[]', '"str"', '42']) {
      const { store } = essenceStore(text);
      assert.equal(store.getTotal(), 0, text);
      assert.deepEqual(
        { ...store.getSnapshot(), dateKey: 'd' },
        emptyFocusEssenceWallet('d'),
        text
      );
    }
  });

  it('normalizes negative / NaN / Infinity / non-numeric essenceTotal to 0', () => {
    for (const v of [-5, '-3', 'abc', null, true === false ? 1 : {}, []]) {
      const { store } = essenceStore(JSON.stringify({ essenceTotal: v }));
      assert.equal(store.getTotal(), 0, JSON.stringify(v));
    }
    const huge = essenceStore('{"essenceTotal": 1e400}');
    assert.equal(huge.store.getTotal(), 0);
    assert.equal(parseFocusEssenceWallet({ essenceTotal: Infinity }, 'd').essenceTotal, 0);
    assert.equal(parseFocusEssenceWallet({ essenceTotal: NaN }, 'd').essenceTotal, 0);
    assert.equal(parseFocusEssenceWallet({ essenceTotal: '12.9' }, 'd').essenceTotal, 12);
  });

  it('regression: two finite large grants overflowing to Infinity keep the previous total', () => {
    const { storage, store } = essenceStore(JSON.stringify({ essenceTotal: 1e308 }));
    assert.equal(store.getTotal(), 1e308);
    store.commitGrant({ points: 1e308 });
    assert.equal(store.getTotal(), 1e308);
    assert.ok(Number.isFinite(store.getTotal()));
    const persisted = JSON.parse(storage.getItem(FOCUS_ESSENCE_STORAGE_KEY));
    assert.equal(persisted.essenceTotal, 1e308);
    store.reloadFromStorage();
    assert.equal(store.getTotal(), 1e308);
    const fresh = new FocusEssenceStore({ storage, now: () => TODAY });
    assert.equal(fresh.getTotal(), 1e308);
  });

  it('regression: non-finite grant points never poison the total', () => {
    const { storage, store } = essenceStore(JSON.stringify({ essenceTotal: 5 }));
    for (const points of [Infinity, -Infinity, NaN, '1e309', undefined, null, -10]) {
      store.commitGrant({ points });
      assert.equal(store.getTotal(), 5, String(points));
    }
    store.reloadFromStorage();
    assert.equal(store.getTotal(), 5);
    assert.equal(JSON.parse(storage.getItem(FOCUS_ESSENCE_STORAGE_KEY)).essenceTotal, 5);
  });

  it('regression: persisted corrupt huge total reloads as 0 and later grants survive reload', () => {
    const { storage, store } = essenceStore('{"essenceTotal": 1e400}');
    assert.equal(store.getTotal(), 0);
    store.commitGrant({ points: 3 });
    assert.equal(store.getTotal(), 3);
    store.reloadFromStorage();
    assert.equal(store.getTotal(), 3);
    assert.equal(JSON.parse(storage.getItem(FOCUS_ESSENCE_STORAGE_KEY)).essenceTotal, 3);
  });

  it('normal grants accumulate and fractional points are floored', () => {
    const { store } = essenceStore();
    store.commitGrant({ points: 2.9 });
    store.commitGrant({ points: '4' });
    assert.equal(store.getTotal(), 6);
  });

  it('QuotaExceededError keeps the in-memory total; reload re-reads persisted state', () => {
    const { storage, store } = essenceStore(JSON.stringify({ essenceTotal: 10 }));
    assert.equal(store.getTotal(), 10);
    storage.failWrite = true;
    store.commitGrant({ points: 5 });
    assert.equal(store.getTotal(), 15);
    storage.failWrite = false;
    store.reloadFromStorage();
    assert.equal(store.getTotal(), 10);
  });

  it('works without storage (memory only) and when storage getter throws', () => {
    const mem = new FocusEssenceStore({ storage: null, now: () => TODAY });
    mem.commitGrant({ points: 7 });
    assert.equal(mem.getTotal(), 7);
  });

  it('day rollover resets day counters but keeps the total; clock going back does not lose total', () => {
    let t = new Date(2026, 11, 22, 10, 0, 0);
    const storage = memoryStorage();
    const store = new FocusEssenceStore({ storage, now: () => t });
    store.commitGrant({ points: 4, nextDay: { durationGranted: 4 } });
    assert.equal(store.getSnapshot().day.durationGranted, 4);
    t = new Date(2026, 11, 23, 10, 0, 0);
    const next = store.getSnapshot();
    assert.equal(next.essenceTotal, 4);
    assert.equal(next.day.durationGranted, 0);
    t = new Date(2026, 11, 21, 10, 0, 0);
    assert.equal(store.getSnapshot().essenceTotal, 4);
  });

  it('stored __proto__ keys in day/session do not pollute prototypes', () => {
    const key = '2026-12-22';
    const { store } = essenceStore(
      `{"essenceTotal":7,"dateKey":"${key}","day":{"__proto__":{"essencePolluted":1}},"session":{"__proto__":{"essencePolluted2":1}}}`
    );
    const snap = store.getSnapshot();
    assert.equal(Object.getPrototypeOf(snap.day), Object.prototype);
    assert.equal(Object.getPrototypeOf(snap.session), Object.prototype);
    assert.equal({}.essencePolluted, undefined);
    assert.equal({}.essencePolluted2, undefined);
    assert.equal(snap.essenceTotal, 7);
  });

  it('snapshots are copies; mutating them does not change the store', () => {
    const { store } = essenceStore();
    store.commitGrant({ points: 1, nextDay: { durationGranted: 1 } });
    const snap = store.getSnapshot();
    snap.essenceTotal = 999;
    snap.day.durationGranted = 999;
    assert.equal(store.getTotal(), 1);
    assert.equal(store.getSnapshot().day.durationGranted, 1);
  });

  it('resetSession clears session flags without touching the total', () => {
    const { store } = essenceStore();
    store.commitGrant({ points: 2, nextSession: { arriveGranted: true } });
    store.resetSession();
    assert.equal(store.getSnapshot().session.arriveGranted, false);
    assert.equal(store.getTotal(), 2);
  });
});

function withLocalStorage(storage, fn) {
  const previous = globalThis.localStorage;
  globalThis.localStorage = storage;
  try {
    return fn();
  } finally {
    globalThis.localStorage = previous;
  }
}

describe('growthStateStore edge guard', () => {
  it('normalize returns defaults for null / primitives / arrays', () => {
    for (const raw of [null, undefined, 3, 'x', [], true]) {
      assert.deepEqual(normalizeGrowthStatePersisted(raw), defaultGrowthStatePersisted());
    }
  });

  it('normalize drops malformed goals and coerces illegal fields', () => {
    const n = normalizeGrowthStatePersisted({
      v: '1',
      goalsConsentAt: 'Infinity',
      goals: [
        null,
        'str',
        { id: 5, text: 'no id string' },
        { id: 'no-text', text: '   ' },
        { id: 'b', text: '  x   y ', status: 'weird', createdAt: 'NaN', completedAt: -3 },
        { id: 'c', text: 'z'.repeat(500), status: 'done', createdAt: 10, completedAt: '20' }
      ],
      derivedSuppress: { adaptation: 'true' }
    });
    assert.equal(n.goalsConsentAt, null);
    assert.equal(n.goals.length, 2);
    assert.deepEqual(n.goals[0], {
      id: 'b',
      text: 'x y',
      status: 'active',
      createdAt: 0,
      completedAt: undefined
    });
    assert.equal(n.goals[1].text.length, GROWTH_AUTHORIZED_GOAL_TEXT_MAX);
    assert.equal(n.goals[1].status, 'done');
    assert.equal(n.goals[1].completedAt, 20);
    assert.equal(n.derivedSuppress.adaptation, false);
  });

  it('corrupt persisted JSON and array JSON read back as defaults', () => {
    withLocalStorage(
      memoryStorage({ [GROWTH_STATE_STORAGE_KEY]: '{bad json' }),
      () => assert.deepEqual(readGrowthStatePersisted(), defaultGrowthStatePersisted())
    );
    withLocalStorage(
      memoryStorage({ [GROWTH_STATE_STORAGE_KEY]: '[1,2]' }),
      () => assert.deepEqual(readGrowthStatePersisted(), defaultGrowthStatePersisted())
    );
    const injected = memoryStorage({ [GROWTH_STATE_STORAGE_KEY]: '{bad' });
    assert.deepEqual(
      readGrowthStatePersisted(GROWTH_STATE_STORAGE_KEY, injected),
      defaultGrowthStatePersisted()
    );
  });

  it('goal text normalization collapses whitespace and handles nullish input', () => {
    assert.equal(normalizeGrowthGoalText(null), '');
    assert.equal(normalizeGrowthGoalText(undefined), '');
    assert.equal(normalizeGrowthGoalText('  a \n\t b  '), 'a b');
    assert.equal(normalizeGrowthGoalText(12), '12');
  });

  it('add rejects empty text, missing consent and a full active list', () => {
    withLocalStorage(memoryStorage(), () => {
      assert.deepEqual(addAuthorizedGrowthGoal('   '), { ok: false, reason: 'empty' });
      assert.deepEqual(addAuthorizedGrowthGoal('goal'), { ok: false, reason: 'no-consent' });
      assert.equal(grantGrowthGoalsConsent(), true);
      assert.equal(hasGrowthGoalsConsent(), true);
      for (let i = 0; i < GROWTH_AUTHORIZED_GOAL_MAX; i += 1) {
        assert.deepEqual(addAuthorizedGrowthGoal(`g${i}`), { ok: true });
      }
      assert.deepEqual(addAuthorizedGrowthGoal('one more'), { ok: false, reason: 'full' });
      const goals = readGrowthStatePersisted().goals;
      assert.equal(goals.length, GROWTH_AUTHORIZED_GOAL_MAX);
      assert.equal(new Set(goals.map((g) => g.id)).size, goals.length);
      // completing frees an active slot
      assert.equal(completeAuthorizedGrowthGoal(goals[0].id), true);
      assert.deepEqual(addAuthorizedGrowthGoal('after done'), { ok: true });
    });
  });

  it('QuotaExceededError surfaces as persist failure instead of throwing', () => {
    const storage = memoryStorage();
    withLocalStorage(storage, () => {
      storage.failWrite = true;
      assert.equal(grantGrowthGoalsConsent(), false);
      assert.equal(writeGrowthStatePersisted(defaultGrowthStatePersisted()), false);
    });
    const seeded = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({ v: 1, goalsConsentAt: 5, goals: [] })
    });
    withLocalStorage(seeded, () => {
      seeded.failWrite = true;
      assert.deepEqual(addAuthorizedGrowthGoal('z'), { ok: false, reason: 'persist-failed' });
      assert.equal(clearGrowthStateDerivedOnAdaptationReset(), false);
    });
  });

  it('write returns false when localStorage is unavailable', () => {
    withLocalStorage(undefined, () => {
      assert.equal(writeGrowthStatePersisted(defaultGrowthStatePersisted()), false);
    });
  });

  it('remove / complete unknown ids are no-ops returning false', () => {
    const seeded = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({
        v: 1,
        goalsConsentAt: 5,
        goals: [{ id: 'a', text: 'x', status: 'active', createdAt: 1 }]
      })
    });
    withLocalStorage(seeded, () => {
      assert.equal(removeAuthorizedGrowthGoal('missing'), false);
      assert.equal(completeAuthorizedGrowthGoal('missing'), false);
      assert.equal(completeAuthorizedGrowthGoal('a'), true);
      assert.equal(completeAuthorizedGrowthGoal('a'), false);
      const done = readGrowthStatePersisted().goals[0];
      assert.equal(done.status, 'done');
      assert.ok(Number.isFinite(done.completedAt));
      assert.equal(removeAuthorizedGrowthGoal('a'), true);
      assert.equal(readGrowthStatePersisted().goals.length, 0);
    });
  });

  it('adaptation reset is idempotent and keeps goals and consent', () => {
    const seeded = memoryStorage({
      [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({
        v: 1,
        goalsConsentAt: 5,
        goals: [{ id: 'a', text: 'x', status: 'active', createdAt: 1 }]
      })
    });
    withLocalStorage(seeded, () => {
      assert.equal(clearGrowthStateDerivedOnAdaptationReset(), true);
      assert.equal(clearGrowthStateDerivedOnAdaptationReset(), true);
      const s = readGrowthStatePersisted();
      assert.equal(s.derivedSuppress.adaptation, true);
      assert.equal(s.goalsConsentAt, 5);
      assert.equal(s.goals.length, 1);
    });
  });

  it('future consent timestamps are treated as consented; non-positive are not', () => {
    withLocalStorage(
      memoryStorage({
        [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({ v: 1, goalsConsentAt: Date.now() + 1e12 })
      }),
      () => assert.equal(hasGrowthGoalsConsent(), true)
    );
    for (const c of [0, -1, null, 'abc']) {
      withLocalStorage(
        memoryStorage({
          [GROWTH_STATE_STORAGE_KEY]: JSON.stringify({ v: 1, goalsConsentAt: c })
        }),
        () => assert.equal(hasGrowthGoalsConsent(), false, String(c))
      );
    }
  });
});
