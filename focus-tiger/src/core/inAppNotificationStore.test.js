/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InAppNotificationStore } from './inAppNotificationStore.js';

function memoryStorage() {
  /** @type {Record<string, string>} */
  const bag = {};
  return /** @type {Storage} */ ({
    getItem: (k) => (k in bag ? bag[k] : null),
    setItem: (k, v) => {
      bag[k] = String(v);
    },
    removeItem: (k) => {
      delete bag[k];
    },
    clear: () => {
      for (const k of Object.keys(bag)) delete bag[k];
    },
    key: () => null,
    length: 0
  });
}

describe('InAppNotificationStore', () => {
  it('append, read state, mute, mark read', () => {
    const store = new InAppNotificationStore({ storage: memoryStorage() });
    store.appendItem(
      {
        id: 'a',
        eventId: 'LOTUS-BLOOM',
        dedupeKey: 'x',
        bodyKey: 'IN_APP_NOTIF_BODY_LOTUS_BLOOM',
        createdAt: '2026-12-08T10:00:00.000Z',
        readAt: null
      },
      {
        dayKey: '2026-12-08',
        dedupeComposite: 'LOTUS-BLOOM:x',
        dedupeIso: '2026-12-08T10:00:00.000Z',
        dailyCountAfter: 1
      }
    );
    assert.equal(store.listItems().length, 1);
    assert.equal(store.hasUnreadDot(), true);
    store.markRead('a');
    assert.equal(store.hasUnreadDot(), false);
    store.setEventMuted('LOTUS-BLOOM', true);
    assert.ok(store.getMutedEventIds().has('LOTUS-BLOOM'));
  });
});