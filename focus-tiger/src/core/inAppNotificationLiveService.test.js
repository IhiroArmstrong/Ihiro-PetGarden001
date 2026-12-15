/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  notifyProductReleaseIfLive,
  setLiveInAppNotificationService
} from './inAppNotificationLiveService.js';

describe('inAppNotificationLiveService product-release', () => {
  it('enqueues PRODUCT-RELEASE once per version label', () => {
    const ids = [];
    setLiveInAppNotificationService({
      enqueue(eventId, opts = {}) {
        ids.push(`${eventId}:${opts.dedupeKey}`);
        return { eventId };
      }
    });
    notifyProductReleaseIfLive('  1.2.3  ');
    notifyProductReleaseIfLive('');
    assert.deepEqual(ids, ['PRODUCT-RELEASE:version:1.2.3']);
    setLiveInAppNotificationService(null);
  });
});
