/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM_RITUAL_ACCESS_KEY,
  hasCustomRitualAccess
} from './customRitualAccess.js';
import { FEATURE_CATALOG } from '../entitlement/entitlementRegistry.js';
import { applyEntitlementPatch } from '../entitlement/entitlementGate.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

describe('customRitualAccess', () => {
  it('catalog key is B-track ongoing subscription', () => {
    assert.equal(CUSTOM_RITUAL_ACCESS_KEY, 'ritual.custom.access');
    assert.equal(FEATURE_CATALOG[CUSTOM_RITUAL_ACCESS_KEY].requiredTier, 'subscription');
    assert.equal(FEATURE_CATALOG[CUSTOM_RITUAL_ACCESS_KEY].type, 'ongoing');
  });

  it('denies unpaid and grants lifetime or membership', () => {
    const storage = memoryStorage();
    assert.equal(hasCustomRitualAccess({ storage }), false);
    applyEntitlementPatch(
      {
        lifetime: {
          active: true,
          unlockedAt: '2026-08-01T00:00:00.000Z',
          itemId: 'mock-lifetime',
          via: 'mock'
        }
      },
      { storage, notify: false, markVerified: false }
    );
    assert.equal(hasCustomRitualAccess({ storage }), true);

    const sub = memoryStorage();
    applyEntitlementPatch(
      {
        subscription: {
          active: true,
          periodEndsAt: '2027-01-01T00:00:00.000Z',
          planId: 'mock',
          via: 'mock'
        }
      },
      { storage: sub, notify: false }
    );
    assert.equal(hasCustomRitualAccess({ storage: sub }), true);
  });
});
