/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM_RITUAL_LIBRARY_SORT_MODES,
  normalizeCustomRitualSortMode,
  recordCustomRitualLibraryUse,
  sortCustomRitualLibraryItems
} from './customRitualSort.js';
import {
  CUSTOM_RITUAL_STORAGE_KEY,
  createCustomRitual,
  readCustomRitualLibrary,
  updateCustomRitual
} from './customRitual/customRitualStore.js';

const ids = (list) => list.map((x) => (x && typeof x === 'object' ? x.id ?? null : null));

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

const silence = (durationSec) => [{ kind: 'silence', durationSec }];

test('modes and normalization', () => {
  assert.deepEqual([...CUSTOM_RITUAL_LIBRARY_SORT_MODES], ['recent', 'most_used', 'name']);
  assert.equal(normalizeCustomRitualSortMode('recent'), 'recent');
  assert.equal(normalizeCustomRitualSortMode('most_used'), 'most_used');
  assert.equal(normalizeCustomRitualSortMode('Most used'), 'most_used');
  assert.equal(normalizeCustomRitualSortMode('name'), 'name');
  assert.equal(normalizeCustomRitualSortMode('title'), 'name');
  assert.equal(normalizeCustomRitualSortMode('manual'), 'recent');
  assert.equal(normalizeCustomRitualSortMode(undefined), 'recent');
  assert.equal(normalizeCustomRitualSortMode(42), 'recent');
  assert.equal(normalizeCustomRitualSortMode('bogus'), 'recent');
});

const LIB = [
  { id: 'z', title: 'Zebra Calm', updatedAt: '2026-12-20T00:00:00.000Z', useCount: 1 },
  { id: 'a', title: 'Amber Breath', updatedAt: '2026-12-10T00:00:00.000Z', useCount: 5 },
  { id: 'l', title: 'Lotus Pause', lastUsedAt: '2026-12-25T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', useCount: 3 }
];

test('recent: newest activity first, lastUsedAt preferred, undated last', () => {
  assert.deepEqual(ids(sortCustomRitualLibraryItems(LIB)), ['l', 'z', 'a']);
  assert.deepEqual(ids(sortCustomRitualLibraryItems(LIB, 'recent')), ['l', 'z', 'a']);
  const list = [
    { id: 'n', title: 'none' },
    { id: 'c', title: 'created', createdAt: '2026-12-02T00:00:00.000Z' },
    { id: 'bad', title: 'bad', updatedAt: 'not-a-date', createdAt: '2026-12-03T00:00:00.000Z' },
    { id: 'ms', title: 'millis', lastUsedAt: Date.parse('2026-12-09T00:00:00.000Z') }
  ];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(list, 'recent')), ['ms', 'bad', 'c', 'n']);
});

test('recent: ties keep original order', () => {
  const list = [
    { id: 'x', updatedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'y', updatedAt: '2026-12-01T00:00:00.000Z' }
  ];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(list, 'recent')), ['x', 'y']);
});

test('most_used: count descending, item fields and usageCountsById', () => {
  assert.deepEqual(ids(sortCustomRitualLibraryItems(LIB, 'most_used')), ['a', 'l', 'z']);
  const alt = [
    { id: 'p', title: 'P', completedCount: 2 },
    { id: 'q', title: 'Q', runCount: 7 },
    { id: 'r', title: 'R', sessionsCompleted: 4 },
    { id: 's', title: 'S', useCount: -3 },
    { id: 't', title: 'T', useCount: 'x' }
  ];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(alt, 'most_used')), ['q', 'r', 'p', 's', 't']);
  const byMap = new Map([['z', 10], ['l', 0]]);
  assert.deepEqual(ids(sortCustomRitualLibraryItems(LIB, 'most_used', { usageCountsById: byMap })), ['z', 'a', 'l']);
  assert.deepEqual(
    ids(sortCustomRitualLibraryItems(LIB, 'most_used', { usageCountsById: { a: 0, l: 1, z: 2 } })),
    ['z', 'l', 'a']
  );
  assert.deepEqual(
    ids(sortCustomRitualLibraryItems(LIB, 'most_used', { usageCountsById: (id) => (id === 'l' ? 99 : 0) })),
    ['l', 'z', 'a']
  );
});

test('most_used: ties break by recent then name', () => {
  const list = [
    { id: 'old', title: 'B', useCount: 2, updatedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'new', title: 'C', useCount: 2, updatedAt: '2026-12-05T00:00:00.000Z' },
    { id: 'tieB', title: 'beta', useCount: 2, updatedAt: '2026-12-03T00:00:00.000Z' },
    { id: 'tieA', title: 'Alpha', useCount: 2, updatedAt: '2026-12-03T00:00:00.000Z' }
  ];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(list, 'most_used')), ['new', 'tieA', 'tieB', 'old']);
});

test('name: locale-aware, case-insensitive, numeric, ties by recent', () => {
  assert.deepEqual(ids(sortCustomRitualLibraryItems(LIB, 'name')), ['a', 'l', 'z']);
  const list = [
    { id: 'b', title: 'beta' },
    { id: 'A', title: 'Alpha' },
    { id: 'i10', title: 'Sit 10' },
    { id: 'i2', title: 'sit 2' },
    { id: 'acc', title: 'éclair' }
  ];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(list, 'name', { locale: 'en' })), ['A', 'b', 'acc', 'i2', 'i10']);
  const ties = [
    { id: 'old', title: 'Same', updatedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'new', title: 'same ', updatedAt: '2026-12-06T00:00:00.000Z' }
  ];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(ties, 'name')), ['new', 'old']);
  const untitled = [{ id: 'u' }, { id: 'n', title: 'Named' }, null];
  assert.deepEqual(ids(sortCustomRitualLibraryItems(untitled, 'name')), ['n', 'u', null]);
});

test('never mutates input; tolerates malformed input', () => {
  const snapshot = JSON.stringify(LIB);
  const frozen = Object.freeze(LIB.map((x) => Object.freeze({ ...x })));
  for (const mode of CUSTOM_RITUAL_LIBRARY_SORT_MODES) {
    const out = sortCustomRitualLibraryItems(frozen, mode);
    assert.notEqual(out, frozen);
    assert.equal(out.length, frozen.length);
  }
  assert.equal(JSON.stringify(LIB), snapshot);
  assert.deepEqual(sortCustomRitualLibraryItems(null, 'name'), []);
  assert.deepEqual(sortCustomRitualLibraryItems('nope'), []);
  assert.doesNotThrow(() =>
    sortCustomRitualLibraryItems([null, 3, 'x', { id: 'o', lastUsedAt: {}, useCount: {} }], 'most_used', {
      usageCountsById: () => {
        throw new Error('boom');
      },
      locale: 'not a locale!'
    })
  );
});

test('usage recorder persists useCount / lastUsedAt inside the library and survives edits', () => {
  const storage = memoryStorage();
  const a = createCustomRitual({ title: 'Amber Breath', locale: 'en', steps: silence(60) }, storage).ritual;
  assert.equal(recordCustomRitualLibraryUse(a.id, storage, new Date('2026-12-20T08:00:00.000Z')), true);
  assert.equal(recordCustomRitualLibraryUse(a.id, storage, new Date('2026-12-21T08:00:00.000Z')), true);
  let stored = readCustomRitualLibrary(storage).rituals.find((r) => r.id === a.id);
  assert.equal(stored.useCount, 2);
  assert.equal(stored.lastUsedAt, '2026-12-21T08:00:00.000Z');
  updateCustomRitual(a.id, { title: 'Amber Breath II' }, storage);
  stored = readCustomRitualLibrary(storage).rituals.find((r) => r.id === a.id);
  assert.equal(stored.useCount, 2, 'editing keeps the usage count');
  assert.equal(stored.lastUsedAt, '2026-12-21T08:00:00.000Z');
  assert.equal(recordCustomRitualLibraryUse('missing', storage), false);
  assert.equal(recordCustomRitualLibraryUse(null, storage), false);
  assert.equal(recordCustomRitualLibraryUse(a.id, { getItem() { throw new Error('blocked'); }, setItem() {} }), false);
  assert.ok(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY).includes('useCount'));
});
