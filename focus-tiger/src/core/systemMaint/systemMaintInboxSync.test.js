/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { InAppNotificationStore } from '../inAppNotificationStore.js';
import { InAppNotificationService } from '../inAppNotificationService.js';
import { SYSTEM_MAINT_SEEN_STORAGE_KEY } from './systemMaintSeen.js';
import {
  resetSystemMaintInboxSyncForTests,
  syncSystemMaintInbox
} from './systemMaintInboxSync.js';

class MemoryStorage {
  /** @type {Map<string, string>} */
  map = new Map();
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, v);
  }
}

describe('systemMaintInboxSync', () => {
  beforeEach(() => {
    resetSystemMaintInboxSyncForTests();
  });

  it('enqueues SYSTEM-MAINT when Cloud returns a new id', async () => {
    const storage = new MemoryStorage();
    const store = new InAppNotificationStore({ storage });
    const service = new InAppNotificationService(store);
    const fetchFn = async () => ({
      ok: true,
      json: async () => ({
        schemaVersion: 1,
        note: {
          id: 'quiet-hour-1',
          subject: 'Quiet hour',
          text: 'A short note about an upcoming quiet hour.',
          important: true
        }
      })
    });
    const ok = await syncSystemMaintInbox(service, {
      storage,
      fetchFn,
      locale: 'en',
      nowMs: 1,
      cloudBaseUrl: 'https://cloud.test'
    });
    assert.equal(ok, true);
    const items = store.listItems();
    assert.equal(items.length, 1);
    assert.equal(items[0].eventId, 'SYSTEM-MAINT');
    assert.equal(items[0].important, true);
    assert.equal(items[0].bodyParams?.text, 'A short note about an upcoming quiet hour.');
    const seen = JSON.parse(storage.getItem(SYSTEM_MAINT_SEEN_STORAGE_KEY));
    assert.equal(seen.lastNoteId, 'quiet-hour-1');
  });

  it('sorts important notes before newer non-important', () => {
    const store = new InAppNotificationStore({ storage: new MemoryStorage() });
    store.appendItem(
      {
        id: 'a',
        eventId: 'PRODUCT-RELEASE',
        dedupeKey: 'v1',
        bodyKey: 'IN_APP_NOTIF_BODY_PRODUCT_RELEASE',
        createdAt: '2026-12-09T12:00:00.000Z',
        readAt: null,
        important: false
      },
      {
        dayKey: '2026-12-09',
        dedupeComposite: 'PRODUCT-RELEASE:v1',
        dedupeIso: '2026-12-09T11:00:00.000Z',
        dailyCountAfter: 1
      }
    );
    store.appendItem(
      {
        id: 'b',
        eventId: 'SYSTEM-MAINT',
        dedupeKey: 'maint:x',
        bodyKey: 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
        bodyParams: { text: 'Earlier important note.' },
        createdAt: '2026-12-09T10:00:00.000Z',
        readAt: null,
        important: true
      },
      {
        dayKey: '2026-12-09',
        dedupeComposite: 'SYSTEM-MAINT:maint:x',
        dedupeIso: '2026-12-09T10:00:00.000Z',
        dailyCountAfter: 2
      }
    );
    const items = store.listItems();
    assert.equal(items[0].id, 'b');
    assert.equal(items[1].id, 'a');
  });

  it('survives localStorage SecurityError and nullish fetch responses', async () => {
    const store = new InAppNotificationStore({ storage: new MemoryStorage() });
    const service = new InAppNotificationService(store);
    const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    try {
      const ok = await syncSystemMaintInbox(service, {
        fetchFn: async () => null,
        nowMs: 200,
        cloudBaseUrl: 'https://cloud.test'
      });
      assert.equal(ok, false);
    } finally {
      if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
      else delete globalThis.localStorage;
    }
  });
});