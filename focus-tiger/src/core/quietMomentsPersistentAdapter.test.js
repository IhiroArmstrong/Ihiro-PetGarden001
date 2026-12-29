/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  QUIET_MOMENTS_STORAGE_KEY as KEY,
  createPersistentQuietMomentsAdapter,
  createSafeOffQuietMomentsState
} from './quietMomentsPersistentAdapter.js';
import {
  createDefaultQuietMomentsState,
  createMemoryQuietMomentsStorage,
  createQuietMomentsStore
} from './quietMoments/quietMomentsStore.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); }
  };
}

function throwingStorage() {
  const boom = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

test('uses the registered key and matches the memory adapter interface', () => {
  assert.equal(KEY, 'focus-tiger.quiet-moments.v1');
  const adapter = createPersistentQuietMomentsAdapter({ storage: memoryStorage() });
  const memory = createMemoryQuietMomentsStorage();
  for (const method of ['read', 'write', 'clear']) {
    assert.equal(typeof adapter[method], 'function');
    assert.equal(typeof memory[method], 'function');
  }
});

test('no data reads back the safe default with the master switch off', () => {
  const adapter = createPersistentQuietMomentsAdapter({ storage: memoryStorage() });
  const state = adapter.read();
  assert.equal(state.enabled, false);
  assert.deepEqual({ ...state, enabled: true }, createDefaultQuietMomentsState());
  assert.deepEqual(state, createSafeOffQuietMomentsState());
});

test('store changes survive re-creating the store on the same storage', () => {
  const storage = memoryStorage({ unrelated: 'keep' });
  const store = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage }));
  assert.equal(store.getState().enabled, false);
  assert.equal(store.setEnabled(true).persisted, true);
  assert.equal(store.updateMoment('beforeWork', { enabled: false, time: '07:45', endTime: '08:15' }).persisted, true);
  assert.equal(store.setLongStretchThreshold(90).persisted, true);
  assert.equal(store.setQuietHours({ start: '22:00', end: '07:00' }).persisted, true);

  const reloaded = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage }));
  const state = reloaded.getState();
  assert.equal(state.enabled, true);
  assert.equal(state.moments.beforeWork.enabled, false);
  assert.equal(state.moments.beforeWork.time, '07:45');
  assert.equal(state.longStretchThresholdMinutes, 90);
  assert.deepEqual(state.quietHours, { start: '22:00', end: '07:00' });
  assert.equal(reloaded.getStatus().lastError, null);
  assert.equal(storage.getItem('unrelated'), 'keep');
});

test('corrupt JSON, illegal structures and wrong versions fall back to the safe off state', () => {
  for (const raw of ['{not json', '[]', '"text"', '42', 'null', JSON.stringify({ version: 2, enabled: true }), JSON.stringify([1, 2])]) {
    const storage = memoryStorage({ [KEY]: raw });
    const adapter = createPersistentQuietMomentsAdapter({ storage });
    assert.deepEqual(adapter.read(), createSafeOffQuietMomentsState(), raw);
    const store = createQuietMomentsStore(adapter);
    assert.equal(store.getState().enabled, false, raw);
    assert.equal(store.getStatus().lastError, null, raw);
  }
});

test('unavailable or throwing storage reads back off and never throws', () => {
  for (const storage of [null, throwingStorage(), {}]) {
    const adapter = createPersistentQuietMomentsAdapter({ storage });
    assert.deepEqual(adapter.read(), createSafeOffQuietMomentsState());
    assert.equal(adapter.write(createDefaultQuietMomentsState()), false);
    assert.equal(adapter.clear(), false);
    const store = createQuietMomentsStore(adapter);
    assert.equal(store.getState().enabled, false);
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('SecurityError'); }
  });
  try {
    const adapter = createPersistentQuietMomentsAdapter();
    assert.deepEqual(adapter.read(), createSafeOffQuietMomentsState());
    assert.equal(adapter.write(createDefaultQuietMomentsState()), false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('default storage is globalThis.localStorage when available', () => {
  const storage = memoryStorage();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const adapter = createPersistentQuietMomentsAdapter();
    assert.equal(adapter.write({ ...createDefaultQuietMomentsState(), enabled: true }), true);
    assert.equal(JSON.parse(storage.getItem(KEY)).enabled, true);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('quota errors on write are reported as a failed save without throwing', () => {
  const storage = memoryStorage();
  storage.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  const store = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage }));
  let result;
  assert.doesNotThrow(() => { result = store.setEnabled(true); });
  assert.equal(result.persisted, false);
  assert.equal(store.getStatus().lastError, 'storage_write_failed');
});

test('invalid writes are rejected without touching stored data', () => {
  const storage = memoryStorage();
  const adapter = createPersistentQuietMomentsAdapter({ storage });
  assert.equal(adapter.write({ ...createDefaultQuietMomentsState(), enabled: true }), true);
  const before = storage.getItem(KEY);
  for (const bad of [null, 'x', [], { version: 9 }]) assert.equal(adapter.write(bad), false);
  assert.equal(storage.getItem(KEY), before);
});

test('clear removes only its own key and the next read is the safe off state', () => {
  const storage = memoryStorage({ unrelated: 'keep' });
  const store = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage }));
  store.setEnabled(true);
  assert.equal(store.clear().persisted, true);
  assert.equal(storage.getItem(KEY), null);
  assert.equal(storage.getItem('unrelated'), 'keep');
  const reloaded = createQuietMomentsStore(createPersistentQuietMomentsAdapter({ storage }));
  assert.equal(reloaded.getState().enabled, false);
});
