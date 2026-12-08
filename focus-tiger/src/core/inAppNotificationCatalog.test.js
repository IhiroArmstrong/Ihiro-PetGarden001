/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  IN_APP_NOTIFICATION_DEFAULT_ON,
  isInAppNotificationDeliveryEnabled
} from './inAppNotificationCatalog.js';

describe('inAppNotificationCatalog', () => {
  it('default-on matches Brief §5 (excludes PRACTICE-DAY)', () => {
    assert.ok(IN_APP_NOTIFICATION_DEFAULT_ON.has('GROWTH-STAGE'));
    assert.ok(IN_APP_NOTIFICATION_DEFAULT_ON.has('LOTUS-BLOOM'));
    assert.ok(!IN_APP_NOTIFICATION_DEFAULT_ON.has('PRACTICE-DAY'));
    assert.ok(!IN_APP_NOTIFICATION_DEFAULT_ON.has('STREAK'));
  });

  it('rejects delivery when event muted', () => {
    const muted = new Set(['GROWTH-STAGE']);
    assert.equal(
      isInAppNotificationDeliveryEnabled('GROWTH-STAGE', muted),
      false
    );
    assert.equal(
      isInAppNotificationDeliveryEnabled('LOTUS-BLOOM', muted),
      true
    );
  });
});