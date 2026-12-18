/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 10-S — 偏好 / 会话意图本地存储的配额失败回读覆写与抛错边界回归。

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  readContemplativeInquiryMemory,
  markContemplativeInquiryFirewallSeen,
  incrementContemplativeInquiryVisit,
  disableContemplativeInquiryMenu,
  isContemplativeInquiryMenuVisible
} from './contemplativeInquiryMemory.js';
import {
  createCustomRitual,
  readCustomRitualLibrary,
  writeCustomRitualLibrary,
  deleteCustomRitual
} from './customRitual/customRitualStore.js';
import {
  readRitualRecipe,
  writeRitualRecipe
} from './ritualRecipe/ritualRecipeStore.js';

function quotaStorage(init = {}) {
  const map = new Map(Object.entries(init));
  const storage = {
    fail: false,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (storage.fail) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
  return storage;
}

function withThrowingLocalStorage(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('denied');
      err.name = 'SecurityError';
      throw err;
    }
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

test('contemplativeInquiryMemory: quota failure does not throw into callers', () => {
  const storage = quotaStorage();
  storage.fail = true;
  assert.doesNotThrow(() => markContemplativeInquiryFirewallSeen(storage));
  assert.equal(
    markContemplativeInquiryFirewallSeen(storage).firewallSeen,
    true
  );
  assert.doesNotThrow(() => incrementContemplativeInquiryVisit(storage));
  assert.doesNotThrow(() => disableContemplativeInquiryMenu(storage));
});

test('contemplativeInquiryMemory: disabled localStorage getter falls back safely', () => {
  withThrowingLocalStorage(() => {
    assert.doesNotThrow(() => readContemplativeInquiryMemory());
    assert.equal(isContemplativeInquiryMenuVisible(), true);
    assert.doesNotThrow(() => markContemplativeInquiryFirewallSeen());
    assert.doesNotThrow(() => incrementContemplativeInquiryVisit());
  });
});

test('customRitualStore: failed write is not overwritten by the next read', () => {
  const storage = quotaStorage();
  storage.fail = true;
  const created = createCustomRitual({ title: 'Mine', steps: [] }, storage);
  assert.equal(created.ok, true);
  const after = readCustomRitualLibrary(storage);
  assert.equal(after.rituals.length, 1);
  assert.equal(after.rituals[0].title, 'Mine');

  // A second create builds on the unsaved library instead of the stale copy.
  const second = createCustomRitual({ title: 'Second', steps: [] }, storage);
  assert.equal(second.ok, true);
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 2);

  // Reads hand out copies; mutating them does not corrupt the unsaved library.
  const copy = readCustomRitualLibrary(storage);
  copy.rituals.length = 0;
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 2);

  // Once storage accepts writes again, the library persists and reads storage.
  storage.fail = false;
  writeCustomRitualLibrary(readCustomRitualLibrary(storage), storage);
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 2);
  const del = deleteCustomRitual(second.ritual.id, storage);
  assert.equal(del.ok, true);
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 1);
});

test('ritualRecipeStore: failed write is kept for the next read', () => {
  const storage = quotaStorage();
  const base = readRitualRecipe(storage);
  storage.fail = true;
  writeRitualRecipe({ ...base, title: 'My sitting', authorType: 'user' }, storage);
  assert.equal(readRitualRecipe(storage).title, 'My sitting');

  storage.fail = false;
  const current = readRitualRecipe(storage);
  writeRitualRecipe({ ...current, title: 'Saved sitting' }, storage);
  assert.equal(readRitualRecipe(storage).title, 'Saved sitting');
});
