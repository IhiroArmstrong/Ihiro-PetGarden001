/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  CIRCADIAN_CHECK_INTERVAL_MS,
  CIRCADIAN_PERIODS,
  resolveCircadianPeriod
} from './circadianDaylight.js';
import { ZEN_SPACE_BACKDROP_STORAGE_KEY } from './zenSpaceBackdropCatalog.js';
import {
  clearCustomBackdrop,
  readFollowDaylightPreference,
  readZenSpaceBackdropSelection,
  restoreDefaultBackdrop,
  selectZenSpaceBackdropPreset,
  subscribeZenSpaceBackdropChange,
  writeFollowDaylightPreference
} from './zenSpaceBackdropStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _map: map
  };
}

function at(h, m) {
  return new Date(2026, 11, 27, h, m, 0, 0);
}

test('circadian periods: four named periods and a 10-minute silent check', () => {
  assert.deepEqual([...CIRCADIAN_PERIODS], ['morning', 'midday', 'evening', 'night']);
  assert.equal(CIRCADIAN_CHECK_INTERVAL_MS, 10 * 60 * 1000);
});

test('circadian boundaries by Date (local clock, minute precision)', () => {
  const cases = [
    [0, 0, 'night'],
    [4, 59, 'night'],
    [5, 0, 'morning'],
    [10, 59, 'morning'],
    [11, 0, 'midday'],
    [16, 59, 'midday'],
    [17, 0, 'evening'],
    [20, 59, 'evening'],
    [21, 0, 'night'],
    [23, 59, 'night']
  ];
  for (const [h, m, expected] of cases) {
    assert.equal(resolveCircadianPeriod(at(h, m)), expected, h + ':' + m);
  }
});

test('circadian boundaries by integer hour 0..23', () => {
  const expected = {
    0: 'night', 1: 'night', 2: 'night', 3: 'night', 4: 'night',
    5: 'morning', 6: 'morning', 7: 'morning', 8: 'morning', 9: 'morning', 10: 'morning',
    11: 'midday', 12: 'midday', 13: 'midday', 14: 'midday', 15: 'midday', 16: 'midday',
    17: 'evening', 18: 'evening', 19: 'evening', 20: 'evening',
    21: 'night', 22: 'night', 23: 'night'
  };
  for (const [h, p] of Object.entries(expected)) {
    assert.equal(resolveCircadianPeriod(Number(h)), p, 'hour ' + h);
  }
});

test('circadian: invalid input falls back to a valid period', () => {
  for (const bad of [NaN, 24, -1, 'noon', null, {}]) {
    assert.ok(CIRCADIAN_PERIODS.includes(resolveCircadianPeriod(bad)));
  }
  assert.ok(CIRCADIAN_PERIODS.includes(resolveCircadianPeriod()));
});

test('follow daylight defaults ON when nothing or a pre-T125 record is stored', () => {
  const storage = memoryStorage();
  assert.equal(readFollowDaylightPreference(storage), true);
  storage.setItem(
    ZEN_SPACE_BACKDROP_STORAGE_KEY,
    JSON.stringify({ mode: 'preset-2', hasCustom: false, updatedAt: 1 })
  );
  assert.equal(readFollowDaylightPreference(storage), true);
  storage.setItem(ZEN_SPACE_BACKDROP_STORAGE_KEY, '{broken');
  assert.equal(readFollowDaylightPreference(storage), true);
  assert.equal(readFollowDaylightPreference(null), true);
});

test('follow daylight OFF persists in the existing record and survives reload', () => {
  const storage = memoryStorage();
  selectZenSpaceBackdropPreset('preset-3', { storage });
  const seen = [];
  const unsub = subscribeZenSpaceBackdropChange((d) => seen.push(d.reason));
  const off = writeFollowDaylightPreference(storage, false);
  assert.equal(off.ok, true);
  assert.equal(off.followDaylight, false);
  unsub();
  assert.deepEqual(seen, ['follow-daylight']);

  const raw = JSON.parse(storage.getItem(ZEN_SPACE_BACKDROP_STORAGE_KEY));
  assert.equal(raw.followDaylight, false);
  assert.equal(raw.mode, 'preset-3');
  // Simulated reload: a fresh read of the same storage.
  assert.equal(readFollowDaylightPreference(storage), false);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-3');
  // Only the existing key is used.
  assert.deepEqual([...storage._map.keys()], [ZEN_SPACE_BACKDROP_STORAGE_KEY]);

  const on = writeFollowDaylightPreference(storage, true);
  assert.equal(on.followDaylight, true);
  assert.equal(readFollowDaylightPreference(storage), true);
});

test('changing or restoring the backdrop keeps the follow-daylight preference', async () => {
  const storage = memoryStorage();
  writeFollowDaylightPreference(storage, false);
  selectZenSpaceBackdropPreset('preset-2', { storage });
  assert.equal(readFollowDaylightPreference(storage), false);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-2');
  await restoreDefaultBackdrop({ storage, indexedDB: null });
  assert.equal(readFollowDaylightPreference(storage), false);
  await clearCustomBackdrop({ storage, indexedDB: null });
  assert.equal(readFollowDaylightPreference(storage), false);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
});

test('follow daylight copy exists in EN / ZH / JA with the approved wording', () => {
  const slice = JSON.parse(
    readFileSync(path.join(here, '..', '..', 'locales', 'slices', 'zen-space-backdrop.json'), 'utf8')
  );
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_FOLLOW_DAYLIGHT, 'Follow daylight');
  assert.equal(slice.zh.ZEN_SPACE_BACKDROP_FOLLOW_DAYLIGHT, '随昼夜流转');
  assert.equal(slice.ja.ZEN_SPACE_BACKDROP_FOLLOW_DAYLIGHT, '光の移ろいに合わせる');
  assert.doesNotMatch(slice.en.ZEN_SPACE_BACKDROP_FOLLOW_DAYLIGHT, /zen|sanctuary|sacred|temple|spirit/i);
});
