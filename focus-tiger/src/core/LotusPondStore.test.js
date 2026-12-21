/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICE_DAYS_MAX_ENTRIES } from './PracticeDaysStore.js';
import {
  LOTUS_POND_STORAGE_KEY,
  LotusPondStore,
  normalizeLotusPondState
} from './LotusPondStore.js';
import { DAILY_SCORE_CAP_MINUTES } from './scoreDailyCap.js';
import { mergePracticeBackupCloudStoreValue } from './practiceBackup/practiceBackupCloudMerge.js';

function createStorage(seed) {
  const values = new Map(seed ? Object.entries(seed) : []);
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
    _values: values
  };
}

describe('LotusPondStore', () => {
  it('uses an independent key (not the 90-day practice-days window)', () => {
    assert.equal(LOTUS_POND_STORAGE_KEY, 'focus-tiger.lotus-pond.v1');
    assert.notEqual(LOTUS_POND_STORAGE_KEY, 'focus-tiger.practice-days.v1');
    assert.equal(PRACTICE_DAYS_MAX_ENTRIES, 90);
  });

  it('only-adds minutes and reports newly earned bloom indices', () => {
    const store = new LotusPondStore({ storage: createStorage() });
    const first = store.addMinutes(25);
    assert.equal(first.previousMinutes, 0);
    assert.equal(first.nextMinutes, 25);
    assert.deepEqual(first.newBloomIndices, [0]);
    const none = store.addMinutes(0);
    assert.equal(none.nextMinutes, 25);
    assert.deepEqual(none.newBloomIndices, []);
    const neg = store.addMinutes(-10);
    assert.equal(neg.nextMinutes, 25);
    store.addMinutes(15);
    assert.equal(store.getLifetimeMinutes(), 40);
    assert.equal(store.getVisibleBloomCount(), 1);
  });

  it('earns blooms 13–15 past the old 12 cap, then keeps accruing past 15', () => {
    const store = new LotusPondStore({ storage: createStorage() });
    store.replaceLifetimeMinutes(440);
    assert.equal(store.getVisibleBloomCount(), 12);
    const extra = store.addMinutes(80);
    assert.equal(extra.nextMinutes, 520);
    assert.equal(extra.nextBloomCount, 13);
    assert.deepEqual(extra.newBloomIndices, [12]);
    store.replaceLifetimeMinutes(575);
    assert.equal(store.getVisibleBloomCount(), 15);
    const past = store.addMinutes(80);
    assert.equal(past.nextMinutes, 655);
    assert.equal(past.nextBloomCount, 15);
    assert.deepEqual(past.newBloomIndices, []);
  });

  it('reads a QA-written payload on construct', () => {
    const storage = createStorage({
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify({ lifetimeMinutes: 439 })
    });
    const store = new LotusPondStore({ storage });
    assert.equal(store.getLifetimeMinutes(), 439);
    assert.equal(store.getScoreEligibleLifetimeMinutes(), 439);
    assert.equal(store.getVisibleBloomCount(), 11);
  });

  it('grandfathers scoreEligibleLifetimeMinutes from legacy lifetime-only payload', () => {
    const state = normalizeLotusPondState({ lifetimeMinutes: 250 });
    assert.equal(state.scoreEligibleLifetimeMinutes, 250);
  });

  it('caps score-eligible minutes per calendar day while lifetime stays uncapped', () => {
    const store = new LotusPondStore({
      storage: createStorage(),
      now: () => new Date(2026, 8, 10, 12, 0, 0)
    });
    store.addMinutes(200);
    assert.equal(store.getLifetimeMinutes(), 200);
    assert.equal(store.getScoreEligibleLifetimeMinutes(), DAILY_SCORE_CAP_MINUTES);
    store.addMinutes(50);
    assert.equal(store.getLifetimeMinutes(), 250);
    assert.equal(store.getScoreEligibleLifetimeMinutes(), DAILY_SCORE_CAP_MINUTES);
  });

  it('resets daily score cap on a new calendar day', () => {
    let day = new Date(2026, 8, 10, 12, 0, 0);
    const store = new LotusPondStore({
      storage: createStorage(),
      now: () => day
    });
    store.addMinutes(DAILY_SCORE_CAP_MINUTES);
    day = new Date(2026, 8, 11, 12, 0, 0);
    store.addMinutes(60);
    assert.equal(store.getLifetimeMinutes(), DAILY_SCORE_CAP_MINUTES + 60);
    assert.equal(
      store.getScoreEligibleLifetimeMinutes(),
      DAILY_SCORE_CAP_MINUTES + 60
    );
  });
});

describe('LotusPondStore Slice B crystallized rings (T123, read-only)', () => {
  it('derives ring count and progress from lifetime minutes at the boundaries', () => {
    const store = new LotusPondStore({ storage: createStorage() });
    const expect = [
      [0, 0, false],
      [574, 0, false],
      [575, 0, true],
      [1149, 0, true],
      [1150, 1, true],
      [1725, 2, true]
    ];
    for (const [minutes, rings, unlocked] of expect) {
      store.replaceLifetimeMinutes(minutes);
      assert.equal(store.getCrystallizedRingCount(), rings, String(minutes));
      const snap = store.getCrystalRingsSnapshot();
      assert.equal(snap.crystalRings, rings, String(minutes));
      assert.equal(snap.crystallizedRingCount, rings, String(minutes));
      assert.equal(snap.crystallizedRingProgress.unlocked, unlocked, String(minutes));
      assert.deepEqual(store.getCrystallizedRingProgress(), snap.crystallizedRingProgress);
    }
  });

  it('does not add any persisted field to focus-tiger.lotus-pond.v1', () => {
    const storage = createStorage();
    const store = new LotusPondStore({ storage });
    store.replaceLifetimeMinutes(1725);
    store.getCrystalRingsSnapshot();
    store.addMinutes(10);
    const saved = JSON.parse(storage.getItem(LOTUS_POND_STORAGE_KEY));
    assert.deepEqual(Object.keys(saved).sort(), [
      'lifetimeMinutes',
      'scoreCapDayEligibleMinutes',
      'scoreCapDayKey',
      'scoreEligibleLifetimeMinutes'
    ]);
    assert.equal(saved.lifetimeMinutes, 1735);
  });

  it('re-derives rings after a cloud backup max-merge without storing them', () => {
    const merged = mergePracticeBackupCloudStoreValue(
      LOTUS_POND_STORAGE_KEY,
      { lifetimeMinutes: 600 },
      { lifetimeMinutes: 1725 }
    );
    assert.equal(merged.lifetimeMinutes, 1725);
    assert.equal('crystalRings' in merged, false);
    assert.equal('crystallizedRings' in merged, false);
    const storage = createStorage({
      [LOTUS_POND_STORAGE_KEY]: JSON.stringify(merged)
    });
    const store = new LotusPondStore({ storage });
    assert.equal(store.getCrystallizedRingCount(), 2);
    store.reloadFromStorage();
    assert.equal(store.getCrystallizedRingCount(), 2);
  });
});
