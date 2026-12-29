/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  APPLE_FOCUS_STORAGE_KEY as KEY,
  createPersistentFocusCompanionAdapter,
  createSafeOffFocusCompanionState
} from './focusCompanionPersistentAdapter.js';
import {
  createDefaultFocusCompanionState,
  createFocusCompanionStore,
  createMemoryFocusCompanionAdapter
} from './focusCompanion/focusCompanionState.js';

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
  assert.equal(KEY, 'focus-tiger.apple-focus.v1');
  const adapter = createPersistentFocusCompanionAdapter({ storage: memoryStorage() });
  const memory = createMemoryFocusCompanionAdapter();
  for (const method of ['read', 'write', 'clear']) {
    assert.equal(typeof adapter[method], 'function');
    assert.equal(typeof memory[method], 'function');
  }
});

test('no data reads back off, matching the settings card default', () => {
  const adapter = createPersistentFocusCompanionAdapter({ storage: memoryStorage() });
  assert.equal(adapter.read().enabled, false);
  assert.deepEqual(adapter.read(), createSafeOffFocusCompanionState());
  assert.deepEqual({ ...adapter.read(), enabled: true }, createDefaultFocusCompanionState());
  const store = createFocusCompanionStore({ adapter });
  assert.equal(store.getState().enabled, false);
});

test('mode and switch survive re-creating the store on the same storage', () => {
  const storage = memoryStorage({ unrelated: 'keep' });
  const store = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage }) });
  store.setEnabled(true);
  assert.equal(store.setMode('work').ok, true);
  assert.equal(store.setMode('off').promptRaised, true);

  const reloaded = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage }) });
  const state = reloaded.getState();
  assert.equal(state.enabled, true);
  assert.equal(state.mode, 'off');
  assert.equal(state.previousMode, 'work');
  assert.equal(reloaded.getWorkToOffPrompt().pending, true);
  assert.equal(storage.getItem('unrelated'), 'keep');

  reloaded.setEnabled(false);
  const again = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage }) });
  assert.equal(again.getState().enabled, false);
});

test('corrupt JSON, illegal structures and wrong versions fall back to off', () => {
  for (const raw of ['{not json', '[]', '"text"', '42', 'null', JSON.stringify({ version: 7, enabled: true })]) {
    const storage = memoryStorage({ [KEY]: raw });
    const adapter = createPersistentFocusCompanionAdapter({ storage });
    assert.deepEqual(adapter.read(), createSafeOffFocusCompanionState(), raw);
    assert.equal(createFocusCompanionStore({ adapter }).getState().enabled, false, raw);
  }
});

test('a stored record without a boolean enabled flag is read as off', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify({ version: 1, mode: 'work' }) });
  const state = createPersistentFocusCompanionAdapter({ storage }).read();
  assert.equal(state.enabled, false);
  assert.equal(state.mode, 'work');
});

test('unavailable or throwing storage reads back off and never throws', () => {
  for (const storage of [null, throwingStorage(), {}]) {
    const adapter = createPersistentFocusCompanionAdapter({ storage });
    assert.deepEqual(adapter.read(), createSafeOffFocusCompanionState());
    assert.equal(adapter.write(createDefaultFocusCompanionState()), false);
    assert.equal(adapter.clear(), false);
    assert.equal(createFocusCompanionStore({ adapter }).getState().enabled, false);
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('SecurityError'); }
  });
  try {
    const adapter = createPersistentFocusCompanionAdapter();
    assert.deepEqual(adapter.read(), createSafeOffFocusCompanionState());
    assert.equal(adapter.write(createDefaultFocusCompanionState()), false);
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
    const adapter = createPersistentFocusCompanionAdapter();
    assert.equal(adapter.write({ ...createDefaultFocusCompanionState(), enabled: true, mode: 'dnd' }), true);
    const saved = JSON.parse(storage.getItem(KEY));
    assert.equal(saved.enabled, true);
    assert.equal(saved.mode, 'dnd');
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('quota errors on write are swallowed and reported as false', () => {
  const storage = memoryStorage();
  storage.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  const adapter = createPersistentFocusCompanionAdapter({ storage });
  let ok;
  assert.doesNotThrow(() => { ok = adapter.write({ ...createDefaultFocusCompanionState(), enabled: true }); });
  assert.equal(ok, false);
  const store = createFocusCompanionStore({ adapter });
  assert.doesNotThrow(() => store.setEnabled(true));
});

test('invalid writes are rejected without touching stored data', () => {
  const storage = memoryStorage();
  const adapter = createPersistentFocusCompanionAdapter({ storage });
  assert.equal(adapter.write({ ...createDefaultFocusCompanionState(), enabled: true }), true);
  const before = storage.getItem(KEY);
  for (const bad of [null, 'x', [], { version: 9 }]) assert.equal(adapter.write(bad), false);
  assert.equal(storage.getItem(KEY), before);
});

test('reset clears the key and the next read is off', () => {
  const storage = memoryStorage({ unrelated: 'keep' });
  const store = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage }) });
  store.setEnabled(true);
  store.reset();
  assert.equal(storage.getItem(KEY), null);
  assert.equal(storage.getItem('unrelated'), 'keep');
  const reloaded = createFocusCompanionStore({ adapter: createPersistentFocusCompanionAdapter({ storage }) });
  assert.equal(reloaded.getState().enabled, false);
});
