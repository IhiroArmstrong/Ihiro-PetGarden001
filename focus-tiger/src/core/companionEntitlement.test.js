/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_ENTITLEMENT_STORAGE_KEY,
  FOCUS_TIGER_PRO_PLAN_ID,
  isCompanionEntitled,
  isCompanionEntitledHarness,
  resolveCompanionLocalAiAccess,
  isProSubscriptionActive,
  writeCompanionEntitlementCache
} from './companionEntitlement.js';
import { markCompanionAddonFromPayment } from './companionAddonCheckout.js';
import { markSanctuaryFromPayment } from './sanctuaryEntitlementGate.js';
import { applyEntitlementPatch } from './entitlement/entitlementGate.js';
import { ENTITLEMENT_CACHE_STORAGE_KEY } from './entitlement/entitlementState.js';

function memStorage() {
  /** @type {Record<string, string>} */
  const map = {};
  return /** @type {Storage} */ ({
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null;
    },
    setItem(k, v) {
      map[k] = String(v);
    },
    removeItem(k) {
      delete map[k];
    },
    clear() {
      for (const k of Object.keys(map)) delete map[k];
    },
    key() {
      return null;
    },
    get length() {
      return Object.keys(map).length;
    }
  });
}

describe('companionEntitlement', () => {
  test('harness ?companionEntitled=1 grants access only when QA build gate is on', () => {
    assert.equal(isCompanionEntitledHarness('?product=1&companionEntitled=1'), true);
    assert.equal(
      isCompanionEntitled({
        storage: memStorage(),
        search: '?companionEntitled=1',
        qaHarnessAllowed: true
      }),
      true
    );
    assert.equal(
      isCompanionEntitled({
        storage: memStorage(),
        search: '?companionEntitled=1',
        qaHarnessAllowed: false
      }),
      false
    );
  });

  test('Pro subscription plan unlocks companion', () => {
    const storage = memStorage();
    const ends = new Date(Date.now() + 86400000).toISOString();
    applyEntitlementPatch(
      {
        subscription: {
          active: true,
          periodEndsAt: ends,
          planId: FOCUS_TIGER_PRO_PLAN_ID,
          via: 'payment'
        }
      },
      { storage, markVerified: true }
    );
    assert.equal(isProSubscriptionActive({ storage }), true);
    assert.equal(isCompanionEntitled({ storage }), true);
    assert.ok(storage.getItem(ENTITLEMENT_CACHE_STORAGE_KEY));
  });

  test('Lifetime add-on cache unlocks companion without FEATURE_CATALOG', () => {
    const storage = memStorage();
    markCompanionAddonFromPayment(storage);
    assert.equal(isCompanionEntitled({ storage }), true);
    assert.ok(storage.getItem(COMPANION_ENTITLEMENT_STORAGE_KEY));
  });

  test('Base membership alone does not unlock companion', () => {
    const storage = memStorage();
    const ends = new Date(Date.now() + 86400000).toISOString();
    applyEntitlementPatch(
      {
        subscription: {
          active: true,
          periodEndsAt: ends,
          planId: 'yin-membership',
          via: 'payment'
        }
      },
      { storage, markVerified: true }
    );
    assert.equal(isCompanionEntitled({ storage }), false);
  });

  test('writeCompanionEntitlementCache round-trip', () => {
    const storage = memStorage();
    writeCompanionEntitlementCache(storage, {
      active: true,
      itemId: 'companion.addon.lifetime',
      via: 'payment'
    });
    assert.equal(isCompanionEntitled({ storage }), true);
  });
});

describe('companionEntitlement · Sanctuary Lifetime includes Local AI', () => {
  test('Sanctuary Lifetime unlock entitles companion without Pro or add-on', () => {
    const storage = memStorage();
    assert.equal(isCompanionEntitled({ storage, search: '', qaHarnessAllowed: false }), false);
    markSanctuaryFromPayment(storage);
    assert.equal(isProSubscriptionActive({ storage, search: '', qaHarnessAllowed: false }), false);
    assert.equal(isCompanionEntitled({ storage, search: '', qaHarnessAllowed: false }), true);
  });

  test('entitlement-cache lifetime.active alone entitles companion', () => {
    const storage = memStorage();
    applyEntitlementPatch({ lifetime: { active: true, via: 'payment' } }, { storage });
    assert.equal(isCompanionEntitled({ storage, search: '', qaHarnessAllowed: false }), true);
  });

  test('Sanctuary Lifetime owner is paid in local AI access and never burns a free trial', () => {
    const storage = memStorage();
    markSanctuaryFromPayment(storage);
    const access = resolveCompanionLocalAiAccess({
      storage,
      search: '',
      qaHarnessAllowed: false,
      modelReady: true
    });
    assert.equal(access.allowed, true);
    assert.equal(access.via, 'paid');
    assert.equal(access.consumeTrialOnSuccess, false);
  });

  test('Yin Membership alone still does not unlock companion', () => {
    const storage = memStorage();
    const ends = new Date(Date.now() + 86400000).toISOString();
    applyEntitlementPatch(
      {
        subscription: {
          active: true,
          periodEndsAt: ends,
          planId: 'yin-membership',
          via: 'payment'
        }
      },
      { storage, markVerified: true }
    );
    assert.equal(isCompanionEntitled({ storage, search: '', qaHarnessAllowed: false }), false);
  });
});
