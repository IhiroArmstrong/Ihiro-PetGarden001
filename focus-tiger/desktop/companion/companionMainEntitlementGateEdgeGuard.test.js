/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for desktop/companion/companionMainEntitlementGate.js (main-process Local AI paid gate).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_MAIN_ENTITLEMENT_DENIED_REASON,
  COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
  companionEntitledFromStorageSnapshot,
  senderHasCompanionEntitlement
} from './companionMainEntitlementGate.js';
import { FOCUS_TIGER_PRO_PLAN_ID } from '../../src/core/companionEntitlement.js';

const DAY = 86400000;
const NOW = new Date('2026-12-21T04:00:00.000Z');
const now = () => NOW;
const ADDON_ID = 'companion.addon.lifetime';
const pro = (sub) => JSON.stringify({ lifetime: { active: false }, subscription: sub });
const iso = (ms) => new Date(ms).toISOString();
const snap = (entitlementCache = null, companionEntitlement = null) => ({ ok: true, entitlementCache, companionEntitlement });
const PAID_ADDON = JSON.stringify({ active: true, itemId: ADDON_ID });
const ACTIVE_PRO = pro({ active: true, periodEndsAt: iso(NOW.getTime() + 10 * DAY), planId: FOCUS_TIGER_PRO_PLAN_ID });

describe('companionMainEntitlementGate edge guard · prototype-shaped payloads cannot bypass', () => {
  test('__proto__ keys inside stored JSON do not grant add-on or Pro', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, '{"__proto__":{"active":true,"itemId":"companion.addon.lifetime"}}'), now), false);
    assert.equal(companionEntitledFromStorageSnapshot(snap('{"subscription":{"__proto__":{"active":true,"periodEndsAt":"2099-01-01T00:00:00Z","planId":"focus-tiger-pro"}}}'), now), false);
    assert.equal({}.active, undefined);
    assert.equal({}.itemId, undefined);
  });

  test('documented: inherited snapshot fields are read, but executeJavaScript results are plain structured-clone objects', () => {
    const inherited = Object.create({ ok: true, companionEntitlement: PAID_ADDON });
    assert.equal(companionEntitledFromStorageSnapshot(inherited, now), true);
    const cloned = structuredClone({ ok: true, entitlementCache: null, companionEntitlement: PAID_ADDON });
    assert.equal(Object.getPrototypeOf(cloned), Object.prototype);
  });

  test('snapshot with null prototype and valid add-on is still entitled', () => {
    const s = Object.assign(Object.create(null), snap(null, PAID_ADDON));
    assert.equal(companionEntitledFromStorageSnapshot(s, now), true);
  });

  test('constructor keys in stored JSON do not break a valid add-on', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, '{"constructor":{"prototype":{"active":true}},"active":true,"itemId":"companion.addon.lifetime"}'), now), true);
  });

  test('read script is read-only (no setItem / removeItem / clear)', () => {
    assert.equal(/setItem|removeItem|\.clear\(/.test(COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT), false);
    assert.equal(COMPANION_MAIN_ENTITLEMENT_DENIED_REASON, 'unavailable');
  });
});

describe('companionMainEntitlementGate edge guard · revoked / expired / unexpected shapes', () => {
  test('revoked add-on (active:false) → denied', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, JSON.stringify({ active: false, itemId: ADDON_ID })), now), false);
  });

  test('add-on itemId is trimmed; wrong case → denied', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, JSON.stringify({ active: true, itemId: '  ' + ADDON_ID + '  ' })), now), true);
    assert.equal(companionEntitledFromStorageSnapshot(snap(null, JSON.stringify({ active: true, itemId: 'Companion.Addon.Lifetime' })), now), false);
  });

  test('expired Pro beyond grace → denied; expired Pro + add-on → entitled', () => {
    const expired = pro({ active: true, periodEndsAt: iso(NOW.getTime() - 60 * DAY), planId: FOCUS_TIGER_PRO_PLAN_ID });
    assert.equal(companionEntitledFromStorageSnapshot(snap(expired), now), false);
    assert.equal(companionEntitledFromStorageSnapshot(snap(expired, PAID_ADDON), now), true);
  });

  test('one corrupt key does not cancel the other valid key (matches renderer)', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap('{bad json', PAID_ADDON), now), true);
    assert.equal(companionEntitledFromStorageSnapshot(snap(ACTIVE_PRO, '{bad json'), now), true);
    assert.equal(companionEntitledFromStorageSnapshot(snap('{bad json', '{bad'), now), false);
  });

  test('planId with surrounding spaces → denied (no fuzzy match)', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(pro({ active: true, periodEndsAt: iso(NOW.getTime() + DAY), planId: ' focus-tiger-pro ' })), now), false);
  });

  test('extra snapshot fields (payload entitlement claims) are ignored', () => {
    assert.equal(companionEntitledFromStorageSnapshot({ ok: true, entitlementCache: null, companionEntitlement: null, entitled: true, paid: true, companionEntitled: 1 }, now), false);
    assert.equal(companionEntitledFromStorageSnapshot({ ...snap(null, PAID_ADDON), entitled: false }, now), true);
  });

  test('stored values that are objects / arrays / numbers / booleans → denied even if shaped as paid', () => {
    assert.equal(companionEntitledFromStorageSnapshot({ ok: true, companionEntitlement: { active: true, itemId: ADDON_ID } }, now), false);
    assert.equal(companionEntitledFromStorageSnapshot({ ok: true, entitlementCache: JSON.parse(ACTIVE_PRO) }, now), false);
  });

  test('clock that is not a function → denied, no throw', () => {
    for (const clock of [null, 5, 'now', {}]) {
      assert.doesNotThrow(() => companionEntitledFromStorageSnapshot(snap(ACTIVE_PRO), clock));
      assert.equal(companionEntitledFromStorageSnapshot(snap(ACTIVE_PRO), clock), false);
    }
  });

  test('documented: future periodEndsAt entitles even when subscription.active is false (period end wins)', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(pro({ active: false, periodEndsAt: '2099-01-01T00:00:00Z', planId: FOCUS_TIGER_PRO_PLAN_ID })), now), true);
  });

  test('documented: lastVerifiedAt far in the future keeps offline grace (local storage is not tamper-proof)', () => {
    assert.equal(companionEntitledFromStorageSnapshot(snap(pro({ active: true, lastVerifiedAt: '2099-01-01T00:00:00Z', planId: FOCUS_TIGER_PRO_PLAN_ID })), now), true);
  });
});

describe('companionMainEntitlementGate edge guard · sender edge', () => {
  const paidSnap = snap(null, PAID_ADDON);

  test('executeJavaScript throwing synchronously → false', async () => {
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: () => { throw new Error('sync'); } }, { now }), false);
  });

  test('executeJavaScript returning a non-promise paid snapshot is accepted', async () => {
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: () => paidSnap }, { now }), true);
  });

  test('executeJavaScript returning a JSON string → false (unexpected shape)', async () => {
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: async () => JSON.stringify(paidSnap) }, { now }), false);
  });

  test('opts: null does not throw', async () => {
    assert.equal(await senderHasCompanionEntitlement({ executeJavaScript: async () => paidSnap }, null), false);
  });

  test('sender that becomes destroyed after read → false; stays alive → paid', async () => {
    let destroyed = false;
    const dying = { isDestroyed: () => destroyed, executeJavaScript: async () => { destroyed = true; return paidSnap; } };
    assert.equal(await senderHasCompanionEntitlement(dying, { now }), false);
    const alive = { isDestroyed: () => false, executeJavaScript: async () => paidSnap };
    assert.equal(await senderHasCompanionEntitlement(alive, { now }), true);
  });

  test('free sender stays denied across repeated reads', async () => {
    const free = { executeJavaScript: async () => snap() };
    for (let i = 0; i < 3; i += 1) assert.equal(await senderHasCompanionEntitlement(free, { now }), false);
  });
});
