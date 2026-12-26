/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-boundary coverage for desktop/companion/companionMainEntitlementGate.js.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
  companionEntitledFromStorageSnapshot,
  companionLocalAiAccessFromStorageSnapshot,
  senderHasCompanionEntitlement
} from './companionMainEntitlementGate.js';
import {
  COMPANION_ENTITLEMENT_STORAGE_KEY,
  FOCUS_TIGER_PRO_PLAN_ID,
  isCompanionEntitled
} from '../../src/core/companionEntitlement.js';
import { ENTITLEMENT_CACHE_STORAGE_KEY } from '../../src/core/entitlement/entitlementState.js';
import { SANCTUARY_STORAGE_KEY } from '../../src/core/sanctuaryEntitlementGate.js';

const DAY = 86400000;
const GRACE = 7 * DAY;
const NOW = new Date('2026-12-21T04:00:00.000Z');
const now = () => NOW;
const ADDON_ID = 'companion.addon.lifetime';

const pro = (sub) => JSON.stringify({ lifetime: { active: false }, subscription: sub });
const iso = (ms) => new Date(ms).toISOString();
const snap = (entitlementCache = null, companionEntitlement = null) => ({
  ok: true,
  entitlementCache,
  companionEntitlement
});

function rendererAgrees(s) {
  const map = {};
  if (typeof s.entitlementCache === 'string') map[ENTITLEMENT_CACHE_STORAGE_KEY] = s.entitlementCache;
  if (typeof s.companionEntitlement === 'string') map[COMPANION_ENTITLEMENT_STORAGE_KEY] = s.companionEntitlement;
  const storage = { getItem: (k) => (k in map ? map[k] : null) };
  return isCompanionEntitled({ storage, now, search: '', qaHarnessAllowed: false });
}

describe('companionMainEntitlementGate edge · expiry and grace boundaries', () => {
  const cases = [
    ['exactly at period end → still in post-expiry grace', pro({ active: true, periodEndsAt: iso(NOW.getTime()), planId: FOCUS_TIGER_PRO_PLAN_ID }), true],
    ['1 ms before grace end', pro({ active: true, periodEndsAt: iso(NOW.getTime() - GRACE + 1), planId: FOCUS_TIGER_PRO_PLAN_ID }), true],
    ['exactly at grace end → denied', pro({ active: true, periodEndsAt: iso(NOW.getTime() - GRACE), planId: FOCUS_TIGER_PRO_PLAN_ID }), false],
    ['invalid periodEndsAt falls back to lastVerified grace (fresh)', pro({ active: true, periodEndsAt: 'not-a-date', lastVerifiedAt: iso(NOW.getTime() - DAY), planId: FOCUS_TIGER_PRO_PLAN_ID }), true],
    ['invalid periodEndsAt, stale lastVerified → denied', pro({ active: true, periodEndsAt: 'not-a-date', lastVerifiedAt: iso(NOW.getTime() - 30 * DAY), planId: FOCUS_TIGER_PRO_PLAN_ID }), false],
    ['numeric periodEndsAt ignored; no lastVerified → denied', pro({ active: true, periodEndsAt: NOW.getTime() + DAY, planId: FOCUS_TIGER_PRO_PLAN_ID }), false],
    ['offline grace exactly at lastVerified + 7d → denied', pro({ active: true, lastVerifiedAt: iso(NOW.getTime() - GRACE), planId: FOCUS_TIGER_PRO_PLAN_ID }), false],
    ['offline grace inactive subscription → denied', pro({ active: false, lastVerifiedAt: iso(NOW.getTime() - DAY), planId: FOCUS_TIGER_PRO_PLAN_ID }), false],
    ['downgraded to base plan while period still valid → denied', pro({ active: true, periodEndsAt: iso(NOW.getTime() + 10 * DAY), planId: 'yin-membership' }), false],
    ['Pro planId missing → denied', pro({ active: true, periodEndsAt: iso(NOW.getTime() + 10 * DAY) }), false],
    ['subscription is an array → denied', JSON.stringify({ subscription: [] }), false],
    ['cache is JSON null → denied', 'null', false],
    ['cache is JSON array → denied', '[]', false],
    ['cache is JSON string → denied', '"pro"', false],
    ['lifetime (Sanctuary) only, not Pro → entitled (Sanctuary Lifetime includes Local AI)', JSON.stringify({ lifetime: { active: true } }), true]
  ];
  for (const [name, raw, expected] of cases) {
    test(name, () => {
      const s = snap(raw);
      assert.equal(companionEntitledFromStorageSnapshot(s, now), expected);
      assert.equal(companionEntitledFromStorageSnapshot(s, now), rendererAgrees(s), 'matches renderer rule');
    });
  }
});

describe('companionMainEntitlementGate edge · add-on shapes', () => {
  const cases = [
    ['add-on wrong itemId', JSON.stringify({ active: true, itemId: 'other.item' }), false],
    ['add-on active as string "true"', JSON.stringify({ active: 'true', itemId: ADDON_ID }), false],
    ['add-on missing itemId', JSON.stringify({ active: true }), false],
    ['add-on JSON array', '[]', false],
    ['add-on empty string', '', false],
    ['add-on valid', JSON.stringify({ active: true, itemId: ADDON_ID }), true]
  ];
  for (const [name, raw, expected] of cases) {
    test(name, () => {
      const s = snap(null, raw);
      assert.equal(companionEntitledFromStorageSnapshot(s, now), expected);
      assert.equal(companionEntitledFromStorageSnapshot(s, now), rendererAgrees(s));
    });
  }

  test('expired Pro + active lifetime add-on → entitled via add-on', () => {
    const s = snap(
      pro({ active: true, periodEndsAt: iso(NOW.getTime() - 30 * DAY), planId: FOCUS_TIGER_PRO_PLAN_ID }),
      JSON.stringify({ active: true, itemId: ADDON_ID })
    );
    assert.equal(companionEntitledFromStorageSnapshot(s, now), true);
  });
});

describe('companionMainEntitlementGate edge · snapshot and clock input', () => {
  const paid = snap(null, JSON.stringify({ active: true, itemId: ADDON_ID }));

  test('undefined / primitive / array snapshots → false', () => {
    for (const s of [undefined, 0, 1, 'x', true, [], [paid]]) {
      assert.equal(companionEntitledFromStorageSnapshot(s, now), false);
    }
  });

  test('ok must be boolean true', () => {
    for (const ok of ['true', 1, undefined, null]) {
      assert.equal(companionEntitledFromStorageSnapshot({ ...paid, ok }, now), false);
    }
  });

  test('non-string stored values → false', () => {
    assert.equal(companionEntitledFromStorageSnapshot({ ok: true, entitlementCache: {}, companionEntitlement: null }, now), false);
    assert.equal(companionEntitledFromStorageSnapshot({ ok: true, entitlementCache: null, companionEntitlement: 7 }, now), false);
  });

  test('missing fields behave as null', () => {
    assert.equal(companionEntitledFromStorageSnapshot({ ok: true }, now), false);
  });

  test('clock returning invalid date or throwing fails closed or stays safe', () => {
    const active = snap(pro({ active: true, periodEndsAt: iso(Date.now() + DAY), planId: FOCUS_TIGER_PRO_PLAN_ID }));
    assert.equal(typeof companionEntitledFromStorageSnapshot(active, () => new Date('bad')), 'boolean');
    assert.equal(companionEntitledFromStorageSnapshot(active, () => new Date('bad')), false);
    assert.doesNotThrow(() => companionEntitledFromStorageSnapshot(active, () => { throw new Error('clock'); }));
  });

  test('state switch: same snapshot object re-evaluated at later time loses grace', () => {
    const s = snap(pro({ active: true, periodEndsAt: iso(NOW.getTime() - DAY), planId: FOCUS_TIGER_PRO_PLAN_ID }));
    assert.equal(companionEntitledFromStorageSnapshot(s, now), true);
    const later = () => new Date(NOW.getTime() + 10 * DAY);
    assert.equal(companionEntitledFromStorageSnapshot(s, later), false);
  });
});

describe('companionMainEntitlementGate edge · sender lifecycle', () => {
  const paidSnap = { ok: true, entitlementCache: null, companionEntitlement: JSON.stringify({ active: true, itemId: ADDON_ID }) };

  test('sender destroyed while the read is in flight → false', async () => {
    let destroyed = false;
    const sender = {
      isDestroyed: () => destroyed,
      executeJavaScript: async () => {
        destroyed = true;
        return paidSnap;
      }
    };
    assert.equal(await senderHasCompanionEntitlement(sender, { now }), false);
  });

  test('isDestroyed throwing → false', async () => {
    const sender = {
      isDestroyed: () => { throw new Error('gone'); },
      executeJavaScript: async () => paidSnap
    };
    assert.equal(await senderHasCompanionEntitlement(sender, { now }), false);
  });

  test('executeJavaScript resolving undefined / null → false', async () => {
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: async () => undefined }, { now }), false);
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: async () => null }, { now }), false);
  });

  test('sender without isDestroyed but paid snapshot → entitled; read uses userGesture=true', async () => {
    let gesture;
    const sender = {
      executeJavaScript: async (_script, g) => {
        gesture = g;
        return paidSnap;
      }
    };
    assert.equal(await senderHasCompanionEntitlement(sender, { now }), true);
    assert.equal(gesture, true);
  });

  test('undefined sender / opts omitted does not throw', async () => {
    assert.equal(await senderHasCompanionEntitlement(undefined), false);
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: async () => paidSnap }), true);
  });

  test('concurrent reads are independent per sender', async () => {
    const paid = { executeJavaScript: async () => paidSnap };
    const free = { executeJavaScript: async () => ({ ok: true, entitlementCache: null, companionEntitlement: null }) };
    const results = await Promise.all([
      senderHasCompanionEntitlement(paid, { now }),
      senderHasCompanionEntitlement(free, { now }),
      senderHasCompanionEntitlement(paid, { now })
    ]);
    assert.deepEqual(results, [true, false, true]);
  });
});

describe('companionMainEntitlementGate · Sanctuary Lifetime unlock storage', () => {
  const sanctuary = (unlocked) => JSON.stringify({ unlocked, unlockedVia: 'payment' });

  test('Sanctuary Lifetime stored under its own key → entitled in main process', () => {
    const s = { ...snap(null, null), sanctuaryEntitlement: sanctuary(true) };
    assert.equal(companionEntitledFromStorageSnapshot(s, now), true);
    const access = companionLocalAiAccessFromStorageSnapshot(s, { now, modelCached: false });
    assert.equal(access.allowed, true);
    assert.equal(access.via, 'paid');
  });

  test('Sanctuary locked / missing → denied', () => {
    assert.equal(
      companionEntitledFromStorageSnapshot({ ...snap(null, null), sanctuaryEntitlement: sanctuary(false) }, now),
      false
    );
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, null), now), false);
  });

  test('corrupt Sanctuary JSON → denied (fail closed like renderer)', () => {
    assert.equal(
      companionEntitledFromStorageSnapshot({ ...snap(null, null), sanctuaryEntitlement: '{bad' }, now),
      false
    );
  });

  test('non-string Sanctuary field → denied', () => {
    assert.equal(
      companionEntitledFromStorageSnapshot({ ...snap(null, null), sanctuaryEntitlement: 1 }, now),
      false
    );
  });

  test('read script includes the Sanctuary storage key and stays read-only', () => {
    assert.equal(COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT.includes(SANCTUARY_STORAGE_KEY), true);
    assert.equal(/setItem|removeItem|clear\(/.test(COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT), false);
  });
});
