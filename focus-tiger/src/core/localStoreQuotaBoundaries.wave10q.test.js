/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 10-Q: quota / SecurityError write failures and storage access boundaries.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InAppNotificationStore } from './inAppNotificationStore.js';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from './inAppNotificationCatalog.js';
import { FocusCoinsStore, FOCUS_COINS_STORAGE_KEY } from './focusCoinsStore.js';
import {
  queueAdaptiveNextSitMinutes,
  consumeAdaptiveNextSitMinutes,
  readAdaptiveNextPracticeState
} from './adaptiveNextPractice.js';
import {
  toggleMenuFavorite,
  readMenuFavoritesState,
  MENU_FAVORITES_STORAGE_KEY
} from './menuFavoritesStore.js';

function quotaStorage(seed = {}) {
  const bag = new Map(Object.entries(seed));
  return {
    bag,
    failWrite: false,
    getItem(k) {
      return bag.has(k) ? bag.get(k) : null;
    },
    setItem(k, v) {
      if (this.failWrite) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      bag.set(k, String(v));
    },
    removeItem(k) {
      bag.delete(k);
    }
  };
}

describe('Wave 10-Q local store quota boundaries', () => {
  it('InAppNotificationStore keeps appended items and mutes after a failed write', () => {
    const storage = quotaStorage();
    const store = new InAppNotificationStore({
      storage,
      storageKey: IN_APP_NOTIFICATION_STORAGE_KEY
    });
    storage.failWrite = true;
    store.appendItem(
      {
        id: 'a',
        eventId: 'e',
        dedupeKey: 'd',
        bodyKey: 'b',
        createdAt: '2026-01-01T00:00:00Z',
        readAt: null
      },
      {
        dayKey: '2026-01-01',
        dedupeComposite: 'e:u',
        dedupeIso: 'x',
        dailyCountAfter: 1
      }
    );
    assert.equal(store.listItems().length, 1);
    assert.equal(store.hasUnreadDot(), true);
    store.setEventMuted('e', true);
    assert.deepEqual([...store.getMutedEventIds()], ['e']);

    storage.failWrite = false;
    store.markAllRead();
    const reloaded = new InAppNotificationStore({
      storage,
      storageKey: IN_APP_NOTIFICATION_STORAGE_KEY
    });
    assert.equal(reloaded.listItems().length, 1);
    assert.deepEqual([...reloaded.getMutedEventIds()], ['e']);
  });

  it('FocusCoinsStore keeps unsaved balance across a day rollover after a failed write', () => {
    let day = new Date(2026, 5, 10, 12);
    const storage = quotaStorage({
      [FOCUS_COINS_STORAGE_KEY]: JSON.stringify({
        balance: 10,
        ownedIds: [],
        dateKey: '2026-06-10'
      })
    });
    const store = new FocusCoinsStore({ storage, now: () => day });
    assert.equal(store.getBalance(), 10);
    storage.failWrite = true;
    store.commitGrant({ points: 5 });
    assert.equal(store.getBalance(), 15);
    day = new Date(2026, 5, 11, 12);
    assert.equal(store.getBalance(), 15);

    storage.failWrite = false;
    store.commitGrant({ points: 1 });
    const reloaded = new FocusCoinsStore({ storage, now: () => day });
    assert.equal(reloaded.getBalance(), 16);
  });

  it('FocusCoinsStore reloadFromStorage still re-reads persisted state after a failed write', () => {
    const storage = quotaStorage({
      [FOCUS_COINS_STORAGE_KEY]: JSON.stringify({
        balance: 10,
        ownedIds: [],
        dateKey: '2026-06-10'
      })
    });
    const store = new FocusCoinsStore({
      storage,
      now: () => new Date(2026, 5, 10, 12)
    });
    storage.failWrite = true;
    store.commitGrant({ points: 5 });
    assert.equal(store.getBalance(), 15);
    storage.failWrite = false;
    storage.bag.set(
      FOCUS_COINS_STORAGE_KEY,
      JSON.stringify({ balance: 42, ownedIds: [], dateKey: '2026-06-10' })
    );
    store.reloadFromStorage();
    assert.equal(store.getBalance(), 42);
  });

  it('adaptive next sit minutes stay one-shot when clearing them cannot persist', () => {
    const storage = quotaStorage();
    const prev = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: storage
    });
    try {
      queueAdaptiveNextSitMinutes(15);
      storage.failWrite = true;
      assert.equal(consumeAdaptiveNextSitMinutes(), 15);
      assert.equal(readAdaptiveNextPracticeState().pendingSitMinutes, 15);
      assert.equal(consumeAdaptiveNextSitMinutes(), null);
      assert.equal(consumeAdaptiveNextSitMinutes(), null);
    } finally {
      if (prev === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = prev;
    }
  });

  it('menu favorites toggle and default storage access do not throw on storage errors', () => {
    const storage = quotaStorage();
    storage.failWrite = true;
    assert.doesNotThrow(() => toggleMenuFavorite('a', storage));
    assert.equal(storage.bag.has(MENU_FAVORITES_STORAGE_KEY), false);

    const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError');
      }
    });
    try {
      assert.deepEqual(readMenuFavoritesState(), { itemIds: [] });
      assert.doesNotThrow(() => toggleMenuFavorite('a'));
    } finally {
      if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
      else delete globalThis.localStorage;
    }
  });
});
