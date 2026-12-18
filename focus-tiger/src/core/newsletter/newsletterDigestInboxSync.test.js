/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { InAppNotificationStore } from '../inAppNotificationStore.js';
import { InAppNotificationService } from '../inAppNotificationService.js';
import { NEWSLETTER_DIGEST_SEEN_STORAGE_KEY } from './newsletterDigestSeen.js';
import {
  resetNewsletterDigestInboxSyncForTests,
  syncNewsletterDigestInbox
} from './newsletterDigestInboxSync.js';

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

describe('newsletterDigestInboxSync', () => {
  beforeEach(() => {
    resetNewsletterDigestInboxSyncForTests();
  });

  it('enqueues NEWSLETTER-DIGEST when Cloud returns a new id', async () => {
    const storage = new MemoryStorage();
    const store = new InAppNotificationStore({ storage });
    const service = new InAppNotificationService(store);
    const fetchFn = async () => ({
      ok: true,
      json: async () => ({
        schemaVersion: 1,
        digest: {
          id: '2026-12-release',
          subject: 'Quiet update',
          preview: 'Notes when you are curious.'
        }
      })
    });
    const ok = await syncNewsletterDigestInbox(service, {
      storage,
      fetchFn,
      locale: 'en',
      nowMs: 1,
      cloudBaseUrl: 'https://cloud.test'
    });
    assert.equal(ok, true);
    const items = store.listItems();
    assert.equal(items.length, 1);
    assert.equal(items[0].eventId, 'NEWSLETTER-DIGEST');
    assert.equal(items[0].bodyParams?.preview, 'Notes when you are curious.');
    const seen = JSON.parse(storage.getItem(NEWSLETTER_DIGEST_SEEN_STORAGE_KEY));
    assert.equal(seen.lastDigestId, '2026-12-release');
  });

  it('skips when digest id already seen', async () => {
    const storage = new MemoryStorage();
    storage.setItem(
      NEWSLETTER_DIGEST_SEEN_STORAGE_KEY,
      JSON.stringify({ lastDigestId: 'same-id' })
    );
    const store = new InAppNotificationStore({ storage });
    const service = new InAppNotificationService(store);
    const fetchFn = async () => ({
      ok: true,
      json: async () => ({
        digest: { id: 'same-id', subject: 'A', preview: 'B' }
      })
    });
    const ok = await syncNewsletterDigestInbox(service, {
      storage,
      fetchFn,
      nowMs: 100,
      cloudBaseUrl: 'https://cloud.test'
    });
    assert.equal(ok, false);
    assert.equal(store.listItems().length, 0);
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
      const ok = await syncNewsletterDigestInbox(service, {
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