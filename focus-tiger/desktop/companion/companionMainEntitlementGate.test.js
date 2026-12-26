/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_MAIN_ENTITLEMENT_DENIED_REASON,
  COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
  companionEntitledFromStorageSnapshot,
  senderHasCompanionEntitlement
} from './companionMainEntitlementGate.js';
import { attachCompanionL1Ipc } from './l1Ipc.js';
import {
  COMPANION_ENTITLEMENT_STORAGE_KEY,
  FOCUS_TIGER_PRO_PLAN_ID,
  isCompanionEntitled
} from '../../src/core/companionEntitlement.js';
import { ENTITLEMENT_CACHE_STORAGE_KEY } from '../../src/core/entitlement/entitlementState.js';

const DAY = 86400000;
const NOW = new Date('2026-12-21T04:00:00.000Z');
const now = () => NOW;

function memStorage(entries = {}) {
  const map = { ...entries };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    }
  };
}

function proCache({ endsInDays = 10, planId = FOCUS_TIGER_PRO_PLAN_ID, lastVerifiedDaysAgo = 0 } = {}) {
  return JSON.stringify({
    lifetime: { active: false },
    subscription: {
      active: true,
      periodEndsAt: new Date(NOW.getTime() + endsInDays * DAY).toISOString(),
      lastVerifiedAt: new Date(NOW.getTime() - lastVerifiedDaysAgo * DAY).toISOString(),
      planId,
      via: 'payment'
    }
  });
}

const ADDON = JSON.stringify({
  active: true,
  itemId: 'companion.addon.lifetime',
  unlockedAt: NOW.toISOString(),
  via: 'payment'
});

function snap(entitlementCache = null, companionEntitlement = null) {
  return { ok: true, entitlementCache, companionEntitlement };
}

/** Evaluate the read script against a fake page localStorage. */
function runReadScript(entries, { throws = false } = {}) {
  const storage = {
    getItem(k) {
      if (throws) throw new Error('SecurityError');
      return Object.prototype.hasOwnProperty.call(entries, k) ? entries[k] : null;
    }
  };
  // eslint-disable-next-line no-new-func
  return new Function('localStorage', `return ${COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT};`)(storage);
}

function fakeSender(entries, { destroyed = false, reject = false, throws = false } = {}) {
  return {
    isDestroyed: () => destroyed,
    executeJavaScript: async (script) => {
      assert.equal(script, COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT);
      if (reject) throw new Error('render frame disposed');
      return runReadScript(entries, { throws });
    }
  };
}

describe('companionMainEntitlementGate · snapshot decision matches renderer isCompanionEntitled', () => {
  const cases = [
    ['free (nothing stored)', snap(), false],
    ['Pro active', snap(proCache()), true],
    ['Pro expired 3 days ago (within 7d grace)', snap(proCache({ endsInDays: -3 })), true],
    ['Pro expired 8 days ago (grace over)', snap(proCache({ endsInDays: -8 })), false],
    ['Base membership only', snap(proCache({ planId: 'yin-membership' })), false],
    ['Lifetime companion add-on', snap(null, ADDON), true],
    ['Add-on inactive', snap(null, JSON.stringify({ active: false, itemId: 'companion.addon.lifetime' })), false],
    ['Corrupt entitlement JSON', snap('{not json'), false],
    ['Corrupt add-on JSON but Pro active', snap(proCache(), '{bad'), true],
    ['Corrupt entitlement JSON but add-on active', snap('{bad', ADDON), true],
    ['Read failed in page', { ok: false }, false],
    ['Unexpected shape', 'string', false],
    ['Null snapshot', null, false]
  ];
  for (const [name, s, expected] of cases) {
    test(name, () => {
      const got = companionEntitledFromStorageSnapshot(s, now);
      assert.equal(got, expected);
      if (s && typeof s === 'object' && s.ok === true) {
        const storage = memStorage({
          ...(typeof s.entitlementCache === 'string'
            ? { [ENTITLEMENT_CACHE_STORAGE_KEY]: s.entitlementCache }
            : {}),
          ...(typeof s.companionEntitlement === 'string'
            ? { [COMPANION_ENTITLEMENT_STORAGE_KEY]: s.companionEntitlement }
            : {})
        });
        assert.equal(
          got,
          isCompanionEntitled({ storage, now, search: '', qaHarnessAllowed: false }),
          'must equal renderer rule'
        );
      }
    });
  }

  test('offline grace: no periodEndsAt, active, verified 2 days ago', () => {
    const raw = JSON.stringify({
      subscription: {
        active: true,
        lastVerifiedAt: new Date(NOW.getTime() - 2 * DAY).toISOString(),
        planId: FOCUS_TIGER_PRO_PLAN_ID
      }
    });
    assert.equal(companionEntitledFromStorageSnapshot(snap(raw), now), true);
  });

  test('read script only reads the entitlement, trial and Sanctuary keys and returns raw strings', () => {
    const r = runReadScript({
      [ENTITLEMENT_CACHE_STORAGE_KEY]: proCache(),
      [COMPANION_ENTITLEMENT_STORAGE_KEY]: ADDON,
      other: 'x'
    });
    assert.deepEqual(r, { ok: true, entitlementCache: proCache(), companionEntitlement: ADDON, freeLocalAiTrials: null, sanctuaryEntitlement: null });
    assert.deepEqual(runReadScript({}), { ok: true, entitlementCache: null, companionEntitlement: null, freeLocalAiTrials: null, sanctuaryEntitlement: null });
    assert.deepEqual(runReadScript({}, { throws: true }), { ok: false });
    assert.equal(/setItem|removeItem|clear\(/.test(COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT), false);
  });
});

describe('senderHasCompanionEntitlement', () => {
  test('destroyed sender / missing sender / rejected executeJavaScript → false', async () => {
    assert.equal(await senderHasCompanionEntitlement(fakeSender({}, { destroyed: true }), { now }), false);
    assert.equal(await senderHasCompanionEntitlement(null, { now }), false);
    assert.equal(await senderHasCompanionEntitlement({}, { now }), false);
    assert.equal(await senderHasCompanionEntitlement(fakeSender({}, { reject: true }), { now }), false);
    assert.equal(await senderHasCompanionEntitlement(fakeSender({}, { throws: true }), { now }), false);
  });
});

describe('l1Ipc paid gate on desktop:companion-generate / classify-read-tool', () => {
  function setup() {
    const handlers = new Map();
    const runtime = attachCompanionL1Ipc({
      ipcMain: {
        on: () => {},
        handle: (ch, fn) => handlers.set(ch, fn)
      },
      app: { getPath: () => '/tmp/ft-main-entitlement-gate-test', isPackaged: false },
      getMainWindow: () => null
    });
    const calls = [];
    runtime.generate = async (p) => {
      calls.push(['generate', p]);
      return { ok: true, text: 'hi', gateVersion: 'v' };
    };
    runtime.classifyReadTool = async (p) => {
      calls.push(['classify', p]);
      return { ok: true, raw: 'x' };
    };
    return { handlers, calls };
  }

  const channels = ['desktop:companion-generate', 'desktop:companion-classify-read-tool'];

  for (const ch of channels) {
    test(`${ch}: free user refused even if payload claims paid`, async () => {
      const { handlers, calls } = setup();
      const res = await handlers.get(ch)(
        { sender: fakeSender({}) },
        { text: 'hello', entitled: true, isCompanionEntitled: true, paid: true }
      );
      assert.deepEqual(res, { ok: false, reason: COMPANION_MAIN_ENTITLEMENT_DENIED_REASON });
      assert.equal(calls.length, 0);
    });

    test(`${ch}: Pro / grace Pro / lifetime add-on pass payload through unchanged`, async () => {
      for (const entries of [
        { [ENTITLEMENT_CACHE_STORAGE_KEY]: proCache() },
        {
          [ENTITLEMENT_CACHE_STORAGE_KEY]: JSON.stringify({
            subscription: {
              active: true,
              // grace relative to real clock used by handler
              periodEndsAt: new Date(Date.now() - 3 * DAY).toISOString(),
              planId: FOCUS_TIGER_PRO_PLAN_ID
            }
          })
        },
        { [COMPANION_ENTITLEMENT_STORAGE_KEY]: ADDON }
      ]) {
        const { handlers, calls } = setup();
        const payload = { text: 'hello', purpose: 'x' };
        const res = await handlers.get(ch)({ sender: fakeSender(entries) }, payload);
        assert.equal(res.ok, true);
        assert.equal(calls.length, 1);
        assert.equal(calls[0][1], payload);
      }
    });

    test(`${ch}: read failure / destroyed sender refused with { ok: false, reason }`, async () => {
      for (const sender of [
        fakeSender({}, { reject: true }),
        fakeSender({}, { throws: true }),
        fakeSender({ [ENTITLEMENT_CACHE_STORAGE_KEY]: proCache() }, { destroyed: true }),
        undefined
      ]) {
        const { handlers, calls } = setup();
        const res = await handlers.get(ch)({ sender }, { text: 'hi' });
        assert.deepEqual(res, { ok: false, reason: 'unavailable' });
        assert.equal(calls.length, 0);
      }
    });
  }

  test('Reflection Companion purpose still generates for a paid user', async () => {
    const { handlers, calls } = setup();
    const payload = { purpose: 'reflection_companion', reflectionAnswers: {}, locale: 'en' };
    const res = await handlers.get('desktop:companion-generate')(
      { sender: fakeSender({ [COMPANION_ENTITLEMENT_STORAGE_KEY]: ADDON }) },
      payload
    );
    assert.equal(res.ok, true);
    assert.equal(calls[0][1], payload);
  });

  test('other channels are not gated', async () => {
    const { handlers } = setup();
    assert.equal(typeof handlers.get('desktop:companion-status'), 'function');
  });
});
