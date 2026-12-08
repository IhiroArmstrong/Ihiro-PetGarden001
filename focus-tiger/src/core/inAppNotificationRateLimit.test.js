/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyCapDecision,
  dedupeComposite,
  isDedupeWindowOpen
} from './inAppNotificationRateLimit.js';

describe('inAppNotificationRateLimit', () => {
  it('dedupe window is 7 days', () => {
    const now = new Date('2026-12-08T12:00:00.000Z');
    const sixDaysAgo = new Date(now.getTime() - 6 * 86400000).toISOString();
    const eightDaysAgo = new Date(now.getTime() - 8 * 86400000).toISOString();
    assert.equal(isDedupeWindowOpen(sixDaysAgo, now), false);
    assert.equal(isDedupeWindowOpen(eightDaysAgo, now), true);
  });

  it('daily cap at 3', () => {
    assert.equal(dailyCapDecision(2), 'ok');
    assert.equal(dailyCapDecision(3), 'digest');
  });

  it('dedupe composite stable', () => {
    assert.equal(dedupeComposite('A', 'k'), 'A:k');
  });
});