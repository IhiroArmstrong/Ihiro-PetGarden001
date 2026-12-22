/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: entitlement cache state, persistent ownership marks, Pro checkout
// return and Companion add-on checkout return boundaries.
// Fully offline (in-memory storage, stubbed postJson, no network, no Chromium).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENTITLEMENT_CACHE_STORAGE_KEY,
  clearEntitlementCache,
  mergeEntitlementCache,
  normalizeEntitlementCache,
  readEntitlementCache,
  writeEntitlementCache
} from './entitlement/entitlementState.js';
import {
  getEntitlementState,
  resolveSubscriptionEntitled
} from './entitlement/entitlementGate.js';
import {
  ENTITLEMENT_OWNERSHIP_STORAGE_KEY,
  claimOwned,
  clearOwnershipState,
  hasOwned,
  normalizeOwnershipState,
  readOwnershipState,
  writeOwnershipState
} from './entitlement/entitlementOwnership.js';
import {
  FOCUS_TIGER_PRO_PLAN_ID,
  confirmProReturnQuery,
  isProActiveLocally,
  markProFromPayment
} from './proCheckout.js';
import {
  confirmCompanionAddonReturnQuery,
  isCompanionAddonActiveLocally,
  markCompanionAddonFromPayment
} from './companionAddonCheckout.js';
import { COMPANION_ADDON_LIFETIME_ITEM_ID } from './entitlement/companionAddonSku.js';
import { COMPANION_ENTITLEMENT_STORAGE_KEY } from './companionEntitlement.js';

const NOW = new Date('2026-12-22T00:00:00.000Z');
const now = () => NOW;
const DAY = 24 * 60 * 60 * 1000;

function memoryStorage(seed = {}) {
  const bag = new Map(Object.entries(seed));
  return {
    bag,
    failWrite: false,
    getItem(k) {
      return bag.has(k) ? bag.get(k) : null;
    },
    setItem(k, v) {
      if (this.failWrite) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      bag.set(k, String(v));
    },
    removeItem(k) {
      bag.delete(k);
    }
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  }
};

describe('entitlementState edge guard', () => {
  it('normalizes null / primitives / arrays to an inactive cache', () => {
    for (const raw of [null, undefined, 1, 'x', [], true]) {
      const n = normalizeEntitlementCache(raw);
      assert.equal(n.lifetime.active, false);
      assert.equal(n.subscription.active, false);
      assert.equal(n.subscription.periodEndsAt, null);
    }
  });

  it('rejects truthy non-boolean active, non-string ids and unknown via', () => {
    const n = normalizeEntitlementCache({
      lifetime: { active: 'true', unlockedAt: 123, itemId: {}, via: 'admin' },
      subscription: { active: 1, periodEndsAt: 99, lastVerifiedAt: [], planId: '', via: 'PAYMENT' }
    });
    assert.equal(n.lifetime.active, false);
    assert.equal(n.lifetime.unlockedAt, null);
    assert.equal(n.lifetime.itemId, null);
    assert.equal(n.lifetime.via, null);
    assert.equal(n.subscription.active, false);
    assert.equal(n.subscription.periodEndsAt, null);
    assert.equal(n.subscription.lastVerifiedAt, null);
    assert.equal(n.subscription.planId, null);
    assert.equal(n.subscription.via, null);
    const nested = normalizeEntitlementCache({ lifetime: [], subscription: 'x' });
    assert.equal(nested.lifetime.active, false);
    assert.equal(nested.subscription.active, false);
  });

  it('corrupt JSON, storage errors and missing storage read as inactive', () => {
    assert.equal(
      readEntitlementCache(memoryStorage({ [ENTITLEMENT_CACHE_STORAGE_KEY]: '{bad' })).subscription
        .active,
      false
    );
    assert.equal(readEntitlementCache(throwingStorage).lifetime.active, false);
    assert.equal(readEntitlementCache(null).lifetime.active, false);
  });

  it('__proto__ keys in persisted cache do not pollute prototypes', () => {
    const s = memoryStorage({
      [ENTITLEMENT_CACHE_STORAGE_KEY]:
        '{"__proto__":{"entPolluted":1},"lifetime":{"__proto__":{"entPolluted":1},"active":true}}'
    });
    const c = readEntitlementCache(s);
    assert.equal(c.lifetime.active, true);
    assert.equal(Object.getPrototypeOf(c), Object.prototype);
    assert.equal(Object.getPrototypeOf(c.lifetime), Object.prototype);
    assert.equal({}.entPolluted, undefined);
  });

  it('write normalizes then read round-trips; quota failure does not throw; clear deactivates', () => {
    const s = memoryStorage();
    writeEntitlementCache(s, {
      lifetime: { active: true, unlockedAt: '2026-01-01T00:00:00Z', itemId: 'life', via: 'payment' },
      subscription: { active: 'yes', periodEndsAt: '2027-01-01T00:00:00Z' }
    });
    const c = readEntitlementCache(s);
    assert.equal(c.lifetime.active, true);
    assert.equal(c.lifetime.via, 'payment');
    assert.equal(c.subscription.active, false);
    assert.equal(c.subscription.periodEndsAt, '2027-01-01T00:00:00Z');
    assert.doesNotThrow(() => writeEntitlementCache(throwingStorage, c));
    assert.doesNotThrow(() => writeEntitlementCache(null, c));
    clearEntitlementCache(s);
    assert.equal(readEntitlementCache(s).lifetime.active, false);
  });

  it('merge ignores non-object patches and non-boolean active; stamps lastVerifiedAt', () => {
    const base = normalizeEntitlementCache({
      subscription: { active: true, periodEndsAt: '2027-01-01T00:00:00Z' }
    });
    assert.deepEqual(mergeEntitlementCache(base, null), base);
    assert.deepEqual(mergeEntitlementCache(base, 'x'), base);
    const m = mergeEntitlementCache(base, { subscription: { active: 'false' } }, { now });
    assert.equal(m.subscription.active, true);
    assert.equal(m.subscription.lastVerifiedAt, NOW.toISOString());
    const revoked = mergeEntitlementCache(base, { subscription: { active: false } }, { now });
    assert.equal(revoked.subscription.active, false);
    const noStamp = mergeEntitlementCache(
      base,
      { subscription: { planId: 'p' } },
      { now, markVerified: false }
    );
    assert.equal(noStamp.subscription.lastVerifiedAt, null);
    const cleared = mergeEntitlementCache(base, { subscription: { periodEndsAt: '' } }, { now });
    assert.equal(cleared.subscription.periodEndsAt, null);
  });

  it('subscription expiry: active before end, grace after end, expired after grace', () => {
    const ends = NOW.getTime();
    const cache = normalizeEntitlementCache({
      subscription: { active: true, periodEndsAt: new Date(ends).toISOString() }
    });
    assert.equal(resolveSubscriptionEntitled(cache, new Date(ends - 1)).entitled, true);
    const inGrace = resolveSubscriptionEntitled(cache, new Date(ends + DAY));
    assert.equal(inGrace.entitled, true);
    assert.equal(inGrace.grace.postExpiry, true);
    assert.equal(resolveSubscriptionEntitled(cache, new Date(ends + 8 * DAY)).entitled, false);
  });

  it('invalid periodEndsAt / invalid now never grant entitlement', () => {
    for (const periodEndsAt of ['not-a-date', '', 'yesterday']) {
      const cache = normalizeEntitlementCache({ subscription: { active: true, periodEndsAt } });
      assert.equal(resolveSubscriptionEntitled(cache, NOW).entitled, false, periodEndsAt);
    }
    const ok = normalizeEntitlementCache({
      subscription: { active: true, periodEndsAt: '2099-01-01T00:00:00Z' }
    });
    assert.equal(resolveSubscriptionEntitled(ok, new Date('invalid')).entitled, false);
    assert.equal(resolveSubscriptionEntitled(ok, NaN).entitled, false);
  });

  it('offline grace trusts active + recent lastVerifiedAt only', () => {
    const recent = normalizeEntitlementCache({
      subscription: { active: true, lastVerifiedAt: new Date(NOW.getTime() - DAY).toISOString() }
    });
    const r = resolveSubscriptionEntitled(recent, NOW);
    assert.equal(r.entitled, true);
    assert.equal(r.grace.offline, true);
    const stale = normalizeEntitlementCache({
      subscription: { active: true, lastVerifiedAt: new Date(NOW.getTime() - 30 * DAY).toISOString() }
    });
    assert.equal(resolveSubscriptionEntitled(stale, NOW).entitled, false);
    const inactive = normalizeEntitlementCache({
      subscription: { active: false, lastVerifiedAt: NOW.toISOString() }
    });
    assert.equal(resolveSubscriptionEntitled(inactive, NOW).entitled, false);
    const badVerified = normalizeEntitlementCache({
      subscription: { active: true, lastVerifiedAt: 'garbage' }
    });
    assert.equal(resolveSubscriptionEntitled(badVerified, NOW).entitled, false);
  });

  it('getEntitlementState reports free for corrupt cache', () => {
    const s = memoryStorage({ [ENTITLEMENT_CACHE_STORAGE_KEY]: 'nope' });
    assert.equal(getEntitlementState({ storage: s, now }).source, 'free');
  });
});

describe('entitlementOwnership edge guard', () => {
  const PERSISTENT = 'ritual.morning.history';

  it('normalize drops unknown, ongoing, prototype and malformed keys', () => {
    const n = normalizeOwnershipState(
      JSON.parse(
        '{"owned":{"__proto__":true,"constructor":true,"prototype":true,"toString":true,"hasOwnProperty":true,"content.daily-wisdom":true,"ritual.morning.access":true,"unknown.key":true,"ritual.morning.history":true,"ritual.work-transition.history":null,"ritual.morning.memento":5}}'
      )
    );
    assert.deepEqual(Object.keys(n.owned), [PERSISTENT]);
    assert.deepEqual(n.owned[PERSISTENT], { at: '', meta: null });
    assert.equal(Object.getPrototypeOf(n.owned), Object.prototype);
    for (const raw of [null, [], 'x', 1, { owned: [] }, { owned: 'a' }]) {
      assert.deepEqual(normalizeOwnershipState(raw), { owned: {} });
    }
  });

  it('meta strips prototype keys and rejects non-object meta', () => {
    const n = normalizeOwnershipState(
      JSON.parse(
        '{"owned":{"ritual.morning.history":{"at":7,"meta":{"__proto__":{"ownPolluted":1},"constructor":1,"src":"pay"}}}}'
      )
    );
    assert.equal(n.owned[PERSISTENT].at, '');
    assert.deepEqual(n.owned[PERSISTENT].meta, { src: 'pay' });
    assert.equal({}.ownPolluted, undefined);
    const arr = normalizeOwnershipState({
      owned: { [PERSISTENT]: { at: 'x', meta: ['a'] } }
    });
    assert.equal(arr.owned[PERSISTENT].meta, null);
  });

  it('hasOwned / claimOwned reject unknown, ongoing, case-changed, empty and non-string keys', () => {
    const s = memoryStorage();
    for (const k of [
      '__proto__',
      'constructor',
      'toString',
      'unknown.key',
      'ritual.morning.access',
      'Ritual.Morning.History',
      'ritual.morning.history ',
      '',
      null,
      undefined,
      42,
      {}
    ]) {
      assert.equal(hasOwned(s, k), false, String(k));
      assert.equal(claimOwned(s, k, { now }), false, String(k));
    }
    assert.equal(s.bag.size, 0);
  });

  it('claim is idempotent and never shrinks; keeps first claim timestamp', () => {
    const s = memoryStorage();
    assert.equal(claimOwned(s, PERSISTENT, { at: '2026-01-01T00:00:00Z' }), true);
    assert.equal(claimOwned(s, 'ritual.morning.memento', { now }), true);
    assert.equal(claimOwned(s, PERSISTENT, { at: '2030-01-01T00:00:00Z' }), true);
    const st = readOwnershipState(s);
    assert.equal(st.owned[PERSISTENT].at, '2026-01-01T00:00:00Z');
    assert.equal(hasOwned(s, 'ritual.morning.memento'), true);
    clearOwnershipState(s);
    assert.equal(hasOwned(s, PERSISTENT), false);
  });

  it('corrupt persisted ownership, storage errors and quota failures are safe', () => {
    const s = memoryStorage({ [ENTITLEMENT_OWNERSHIP_STORAGE_KEY]: '{bad' });
    assert.deepEqual(readOwnershipState(s), { owned: {} });
    assert.deepEqual(readOwnershipState(throwingStorage), { owned: {} });
    assert.deepEqual(readOwnershipState(null), { owned: {} });
    assert.doesNotThrow(() => writeOwnershipState(throwingStorage, { owned: {} }));
    assert.doesNotThrow(() => claimOwned(throwingStorage, PERSISTENT, { now }));
    assert.equal(hasOwned(null, PERSISTENT), false);
  });
});

describe('proCheckout edge guard', () => {
  function run(search, postJson, storage = memoryStorage(), extra = {}) {
    const replaced = [];
    return confirmProReturnQuery({
      storage,
      getSearch: () => search,
      replaceUrl: (p) => replaced.push(p),
      postJson,
      now,
      ...extra
    }).then((res) => ({ res, replaced, storage }));
  }

  it('non cs_ session or empty search is not consumed and makes no request', async () => {
    let calls = 0;
    const post = async () => {
      calls += 1;
      return {};
    };
    for (const q of ['', '?product=1', '?pro_session=', '?pro_session=pi_123', '?pro_session=CS_123']) {
      const { res } = await run(q, post);
      assert.deepEqual(res, { consumed: false, unlocked: false, outcome: null }, q);
    }
    assert.equal(calls, 0);
  });

  it('cancel wins over a session id, strips params, makes no request', async () => {
    let calls = 0;
    const { res } = await run('?product=1&pro=cancel&pro_session=cs_x', async () => {
      calls += 1;
      return {};
    });
    assert.deepEqual(res, { consumed: true, unlocked: false, outcome: 'cancel' });
    assert.equal(calls, 0);
  });

  it('success marks Pro active locally and strips the session param', async () => {
    const { res, storage } = await run('?pro_session=cs_ok', async (path, init) => {
      assert.equal(path, '/api/confirm-pro-session');
      assert.deepEqual(JSON.parse(init.body), { sessionId: 'cs_ok' });
      return { active: true, periodEndsAt: ' 2027-01-01T00:00:00Z ' };
    });
    assert.deepEqual(res, { consumed: true, unlocked: true, outcome: 'success' });
    const cache = readEntitlementCache(storage);
    assert.equal(cache.subscription.planId, FOCUS_TIGER_PRO_PLAN_ID);
    assert.equal(cache.subscription.periodEndsAt, '2027-01-01T00:00:00Z');
    assert.equal(isProActiveLocally({ storage, now, search: '', qaHarnessAllowed: false }), true);
  });

  it('network errors, missing postJson and malformed bodies fail without leaking errors', async () => {
    const secret = 'ECONNRESET https://internal.example stack';
    const cases = [
      async () => {
        throw new Error(secret);
      },
      async () => '<html>502</html>',
      async () => null,
      async () => undefined,
      async () => ({ active: 'true', unlocked: 1, periodEndsAt: '2027-01-01T00:00:00Z' }),
      async () => ({ active: true }),
      async () => ({ active: true, periodEndsAt: '   ' }),
      async () => ({ active: true, periodEndsAt: 2027 }),
      async () => ({ active: false, unlocked: false, periodEndsAt: '2027-01-01T00:00:00Z' }),
      undefined
    ];
    for (const post of cases) {
      const { res, storage } = await run('?pro_session=cs_bad', post);
      assert.deepEqual(res, { consumed: true, unlocked: false, outcome: 'failed' });
      assert.equal(JSON.stringify(res).includes('ECONNRESET'), false);
      assert.equal(readEntitlementCache(storage).subscription.active, false);
    }
  });

  it('throwing getSearch / replaceUrl do not escape', async () => {
    const a = await confirmProReturnQuery({
      storage: memoryStorage(),
      getSearch: () => {
        throw new Error('SecurityError');
      },
      replaceUrl: () => {},
      postJson: async () => ({}),
      now
    });
    assert.deepEqual(a, { consumed: false, unlocked: false, outcome: null });
    const b = await confirmProReturnQuery({
      storage: memoryStorage(),
      getSearch: () => '?pro_session=cs_ok',
      replaceUrl: () => {
        throw new Error('history blocked');
      },
      postJson: async () => ({ unlocked: true, periodEndsAt: '2027-01-01T00:00:00Z' }),
      now
    });
    assert.equal(b.outcome, 'success');
  });

  it('storage quota failure still reports success without throwing', async () => {
    const s = memoryStorage();
    s.failWrite = true;
    const { res } = await run(
      '?pro_session=cs_ok',
      async () => ({ active: true, periodEndsAt: '2027-01-01T00:00:00Z' }),
      s
    );
    assert.equal(res.consumed, true);
  });

  it('repeated confirmation of the same session is idempotent', async () => {
    const s = memoryStorage();
    const post = async () => ({ active: true, periodEndsAt: '2027-01-01T00:00:00Z' });
    const a = await run('?pro_session=cs_same', post, s);
    const first = readEntitlementCache(s);
    const b = await run('?pro_session=cs_same', post, s);
    assert.equal(a.res.outcome, 'success');
    assert.equal(b.res.outcome, 'success');
    assert.deepEqual(readEntitlementCache(s), first);
  });

  it('concurrent confirmations both resolve cleanly to success', async () => {
    const s = memoryStorage();
    let calls = 0;
    const post = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 5));
      return { active: true, periodEndsAt: '2027-01-01T00:00:00Z' };
    };
    const [a, b] = await Promise.all([
      run('?pro_session=cs_c', post, s),
      run('?pro_session=cs_c', post, s)
    ]);
    assert.equal(a.res.outcome, 'success');
    assert.equal(b.res.outcome, 'success');
    assert.ok(calls >= 1);
    assert.equal(readEntitlementCache(s).subscription.active, true);
  });

  it('markProFromPayment rejects missing / blank / non-string periodEndsAt', () => {
    const s = memoryStorage();
    for (const p of [undefined, null, '', '   ', 123, {}]) {
      assert.throws(() => markProFromPayment(s, { periodEndsAt: p, now }), /pro_missing_periodEndsAt/);
    }
    assert.equal(s.bag.size, 0);
  });
});

describe('companionAddonCheckout edge guard', () => {
  function run(search, postJson, storage = memoryStorage(), extra = {}) {
    return confirmCompanionAddonReturnQuery({
      storage,
      getSearch: () => search,
      replaceUrl: () => {},
      postJson,
      now,
      ...extra
    });
  }

  it('non cs_ session is not consumed and makes no request', async () => {
    let calls = 0;
    const post = async () => {
      calls += 1;
      return {};
    };
    for (const q of ['', '?product=1', '?companion_addon_session=abc', null, undefined]) {
      assert.deepEqual(await run(q, post), { consumed: false, unlocked: false, outcome: null });
    }
    assert.equal(calls, 0);
  });

  it('cancel strips params and makes no request', async () => {
    let calls = 0;
    const res = await run('?companion_addon=cancel&companion_addon_session=cs_x', async () => {
      calls += 1;
      return {};
    });
    assert.deepEqual(res, { consumed: true, unlocked: false, outcome: 'cancel' });
    assert.equal(calls, 0);
  });

  it('success with missing itemId falls back to the lifetime add-on id', async () => {
    for (const body of [{ unlocked: true }, { unlocked: true, itemId: '  ' }, { unlocked: true, itemId: 7 }]) {
      const s = memoryStorage();
      const res = await run('?companion_addon_session=cs_ok', async (path) => {
        assert.equal(path, '/api/confirm-companion-addon-session');
        return body;
      }, s);
      assert.deepEqual(res, { consumed: true, unlocked: true, outcome: 'success' });
      const cache = JSON.parse(s.getItem(COMPANION_ENTITLEMENT_STORAGE_KEY));
      assert.equal(cache.itemId, COMPANION_ADDON_LIFETIME_ITEM_ID);
      assert.equal(cache.via, 'payment');
      assert.equal(isCompanionAddonActiveLocally({ storage: s }), true);
    }
  });

  it('network errors, missing postJson and malformed bodies fail without leaking errors', async () => {
    const cases = [
      async () => {
        throw new Error('ECONNRESET secret stack');
      },
      async () => '<html>',
      async () => null,
      async () => ({ unlocked: 'true' }),
      async () => ({ unlocked: 1 }),
      async () => ({ unlocked: false }),
      async () => [],
      undefined
    ];
    for (const post of cases) {
      const s = memoryStorage();
      const res = await run('?companion_addon_session=cs_bad', post, s);
      assert.deepEqual(res, { consumed: true, unlocked: false, outcome: 'failed' });
      assert.equal(JSON.stringify(res).includes('ECONNRESET'), false);
      assert.equal(isCompanionAddonActiveLocally({ storage: s }), false);
    }
  });

  it('throwing replaceUrl does not escape; null storage is tolerated', async () => {
    const res = await confirmCompanionAddonReturnQuery({
      storage: null,
      getSearch: () => '?companion_addon_session=cs_ok',
      replaceUrl: () => {
        throw new Error('history blocked');
      },
      postJson: async () => ({ unlocked: true }),
      now
    });
    assert.equal(res.outcome, 'success');
  });

  it('repeated and concurrent confirmations are idempotent', async () => {
    const s = memoryStorage();
    const post = async () => {
      await new Promise((r) => setTimeout(r, 5));
      return { unlocked: true, itemId: COMPANION_ADDON_LIFETIME_ITEM_ID };
    };
    const [a, b] = await Promise.all([
      run('?companion_addon_session=cs_c', post, s),
      run('?companion_addon_session=cs_c', post, s)
    ]);
    assert.equal(a.outcome, 'success');
    assert.equal(b.outcome, 'success');
    const before = s.getItem(COMPANION_ENTITLEMENT_STORAGE_KEY);
    const c = await run('?companion_addon_session=cs_c', post, s);
    assert.equal(c.outcome, 'success');
    assert.equal(s.getItem(COMPANION_ENTITLEMENT_STORAGE_KEY), before);
    assert.equal(isCompanionAddonActiveLocally({ storage: s }), true);
  });

  it('storage quota failure does not throw', async () => {
    const s = memoryStorage();
    s.failWrite = true;
    const res = await run('?companion_addon_session=cs_ok', async () => ({ unlocked: true }), s);
    assert.equal(res.consumed, true);
    assert.doesNotThrow(() => markCompanionAddonFromPayment(throwingStorage, { now }));
  });
});
