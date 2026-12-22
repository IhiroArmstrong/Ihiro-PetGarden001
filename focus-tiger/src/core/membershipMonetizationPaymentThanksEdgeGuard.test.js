/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: membership checkout return confirm, device credential, plan id,
// monetization funnel opt-in / upload, and payment thanks receipt boundaries.
// Fully offline (in-memory storage, stubbed postJson, no network, no Chromium).
// Storage keys are only referenced through their exported constants.

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  confirmMembershipReturnQuery,
  markMembershipFromPayment,
  isMembershipActiveLocally,
  hasAdvancedScenesUnlock,
  resolvePaidContentUnlockView,
  MEMBERSHIP_PLAN_ID_MONTHLY,
  MEMBERSHIP_PLAN_ID_YEARLY
} from './membershipCheckout.js';
import {
  MEMBERSHIP_DEVICE_CREDENTIAL_KEY,
  normalizeMembershipDeviceCredential,
  readMembershipDeviceCredential,
  writeMembershipDeviceCredential,
  persistMembershipDeviceCredentialFromBody,
  clearMembershipDeviceCredential
} from './membershipDeviceCredential.js';
import { normalizeMembershipPlanId } from './membershipPlanId.js';
import {
  MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY,
  normalizeMonetizationFunnelOptInState,
  readMonetizationFunnelOptInState,
  writeMonetizationFunnelOptInState,
  setMonetizationFunnelOptIn,
  isMonetizationFunnelOptInEnabled,
  ensureMonetizationFunnelClientId,
  patchMonetizationFunnelUploadMeta
} from './monetizationFunnelOptIn.js';
import {
  flushMonetizationFunnelUpload,
  buildMonetizationFunnelUploadPayload,
  sanitizeMonetizationFunnelCounts,
  sanitizeMonetizationFunnelEvents,
  scheduleMonetizationFunnelUploadAfterRecord,
  resetMonetizationFunnelUploadThrottleForTests,
  formatMonetizationFunnelOptInSummary,
  isAllowedMonetizationFunnelEventName
} from './monetizationFunnelUpload.js';
import { MONETIZATION_FUNNEL_EVENTS } from './monetizationIntentFunnel.js';
import {
  PAYMENT_THANKS_EMOTIONS,
  emotionKeyForPaymentThanks,
  isCheckoutReturnSearch,
  peekCheckoutReturnThanksKind,
  resolveCheckoutReturnWelcomeGate
} from './paymentCheckoutThanks.js';
import {
  getEntitlementState,
  applyEntitlementPatch
} from './entitlement/entitlementGate.js';

const NOW = new Date('2026-12-22T00:00:00.000Z');
const now = () => NOW;
const FUTURE = '2027-01-22T00:00:00.000Z';
const TOKEN = 'tok_' + 'a'.repeat(20);

function mem(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function quotaStorage(seed = {}) {
  const s = mem(seed);
  s.setItem = () => {
    const e = new Error('QuotaExceededError');
    e.name = 'QuotaExceededError';
    throw e;
  };
  return s;
}

function throwingGetterStorage() {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('SecurityError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    }
  };
}

function withThrowingLocalStorage(fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError');
    }
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else if (!had) delete globalThis.localStorage;
  }
}

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- plan id

describe('membershipPlanId edge guard', () => {
  it('normalizes case, whitespace and aliases', () => {
    assert.equal(normalizeMembershipPlanId('  YIN-MEMBERSHIP-YEARLY '), MEMBERSHIP_PLAN_ID_YEARLY);
    assert.equal(normalizeMembershipPlanId('Yearly'), MEMBERSHIP_PLAN_ID_YEARLY);
    assert.equal(normalizeMembershipPlanId('YEAR'), MEMBERSHIP_PLAN_ID_YEARLY);
    assert.equal(normalizeMembershipPlanId(' Yin-Membership-Monthly'), MEMBERSHIP_PLAN_ID_MONTHLY);
    assert.equal(normalizeMembershipPlanId('yin-membership'), MEMBERSHIP_PLAN_ID_MONTHLY);
  });

  it('falls back to monthly for unknown, empty and non-string input', () => {
    for (const v of ['', '   ', 'weekly', 'yin-membership-lifetime', null, undefined, 1, true, {}, ['yearly']]) {
      assert.equal(normalizeMembershipPlanId(v), MEMBERSHIP_PLAN_ID_MONTHLY, String(v));
    }
  });

  it('prototype keys never leak inherited members', () => {
    for (const v of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
      assert.equal(normalizeMembershipPlanId(v), MEMBERSHIP_PLAN_ID_MONTHLY, v);
    }
  });
});

// ---------------------------------------------------------------- device credential

describe('membershipDeviceCredential edge guard', () => {
  it('normalizes email case/whitespace and rejects short or non-string tokens', () => {
    assert.deepEqual(
      normalizeMembershipDeviceCredential({ email: '  U@Example.COM ', deviceToken: ' ' + TOKEN + ' ' }),
      { email: 'u@example.com', deviceToken: TOKEN }
    );
    assert.equal(normalizeMembershipDeviceCredential({ email: 'u@example.com', deviceToken: 'short' }), null);
    assert.equal(normalizeMembershipDeviceCredential({ email: 'u@example.com', deviceToken: 12345678901234567890 }), null);
    assert.equal(normalizeMembershipDeviceCredential({ email: '   ', deviceToken: TOKEN }), null);
    assert.equal(normalizeMembershipDeviceCredential({ email: 5, deviceToken: TOKEN }), null);
  });

  it('rejects arrays, null, primitives', () => {
    for (const v of [null, undefined, [], [{ email: 'a@b.c', deviceToken: TOKEN }], 'x', 3]) {
      assert.equal(normalizeMembershipDeviceCredential(v), null);
    }
  });

  it('corrupt stored JSON reads as null', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '42', '{"email":"a@b.c"}']) {
      assert.equal(readMembershipDeviceCredential(mem({ [MEMBERSHIP_DEVICE_CREDENTIAL_KEY]: raw })), null, raw);
    }
  });

  it('getter throwing storage reads null and clear does not throw', () => {
    const s = throwingGetterStorage();
    assert.equal(readMembershipDeviceCredential(s), null);
    assert.doesNotThrow(() => clearMembershipDeviceCredential(s));
    assert.equal(readMembershipDeviceCredential(null), null);
    assert.equal(readMembershipDeviceCredential({}), null);
  });

  it('write returns false on quota, silent no-op and readback mismatch', () => {
    const cred = { email: 'a@b.c', deviceToken: TOKEN };
    assert.equal(writeMembershipDeviceCredential(quotaStorage(), cred), false);
    assert.equal(writeMembershipDeviceCredential({ setItem() {}, getItem: () => null }, cred), false);
    assert.equal(
      writeMembershipDeviceCredential(
        { setItem() {}, getItem: () => JSON.stringify({ email: 'other@b.c', deviceToken: TOKEN }) },
        cred
      ),
      false
    );
    assert.equal(writeMembershipDeviceCredential(null, cred), false);
    assert.equal(writeMembershipDeviceCredential(mem(), { email: 'a@b.c', deviceToken: 'x' }), false);
  });

  it('write + read round trip, then clear resets', () => {
    const s = mem();
    assert.equal(writeMembershipDeviceCredential(s, { email: 'A@B.C', deviceToken: TOKEN }), true);
    assert.deepEqual(readMembershipDeviceCredential(s), { email: 'a@b.c', deviceToken: TOKEN });
    clearMembershipDeviceCredential(s);
    assert.equal(readMembershipDeviceCredential(s), null);
    clearMembershipDeviceCredential(null);
  });

  it('persist from body ignores arrays, proto-inherited fields and partial bodies', () => {
    const s = mem();
    assert.equal(persistMembershipDeviceCredentialFromBody(s, null), false);
    assert.equal(persistMembershipDeviceCredentialFromBody(s, []), false);
    assert.equal(persistMembershipDeviceCredentialFromBody(s, { email: 'a@b.c' }), false);
    // Inherited (prototype) fields are readable own-value lookups, so they normalize;
    // a JSON "__proto__" key never becomes an inherited field.
    const inherited = Object.create({ email: 'a@b.c', deviceToken: TOKEN });
    assert.equal(persistMembershipDeviceCredentialFromBody(s, inherited), true);
    clearMembershipDeviceCredential(s);
    const proto = JSON.parse('{"__proto__":{"email":"a@b.c","deviceToken":"' + TOKEN + '"}}');
    assert.equal(persistMembershipDeviceCredentialFromBody(s, proto), false);
    assert.equal(readMembershipDeviceCredential(s), null);
    assert.equal(persistMembershipDeviceCredentialFromBody(s, { email: 'a@b.c', deviceToken: TOKEN }), true);
    assert.equal(persistMembershipDeviceCredentialFromBody(quotaStorage(), { email: 'a@b.c', deviceToken: TOKEN }), false);
  });
});

// ---------------------------------------------------------------- membership checkout

describe('membershipCheckout edge guard', () => {
  it('markMembershipFromPayment rejects missing / non-string / blank periodEndsAt', () => {
    for (const v of [undefined, null, '', '   ', 123, {}]) {
      assert.throws(() => markMembershipFromPayment(mem(), { periodEndsAt: v }), /membership_missing_periodEndsAt/);
    }
  });

  it('markMembershipFromPayment normalizes planId and trims period', () => {
    const s = mem();
    markMembershipFromPayment(s, { periodEndsAt: '  ' + FUTURE + ' ', planId: 'YEARLY', now });
    const st = getEntitlementState({ storage: s, now });
    assert.equal(st.subscription.periodEndsAt, FUTURE);
    assert.equal(st.subscription.entitled, true);
    const cachePlan = JSON.stringify([...s.map.values()]);
    assert.ok(cachePlan.includes(MEMBERSHIP_PLAN_ID_YEARLY));
  });

  it('no membership query: not consumed, URL untouched', async () => {
    const replaced = [];
    for (const q of ['', '?product=1', '?membership_session=not_cs', '?membership_session=', '?membership=other']) {
      const r = await confirmMembershipReturnQuery({
        storage: mem(),
        getSearch: () => q,
        replaceUrl: (p) => replaced.push(p),
        postJson: async () => {
          throw new Error('should not post');
        }
      });
      assert.deepEqual(r, { consumed: false, unlocked: false, outcome: null }, q);
    }
    assert.deepEqual(replaced, []);
  });

  it('non-string / throwing getSearch resolves to not consumed instead of rejecting', async () => {
    for (const gs of [() => null, () => undefined, () => 42, () => { throw new Error('x'); }, () => ({ toString() { throw new Error('ts'); } }), null]) {
      const r = await confirmMembershipReturnQuery({ storage: mem(), getSearch: gs, replaceUrl: () => {} });
      assert.deepEqual(r, { consumed: false, unlocked: false, outcome: null });
    }
  });

  it('throwing replaceUrl does not break cancel or success', async () => {
    const boom = () => {
      throw new Error('history');
    };
    const c = await confirmMembershipReturnQuery({ storage: mem(), getSearch: () => '?membership=cancel', replaceUrl: boom });
    assert.equal(c.outcome, 'cancel');
    const s = mem();
    const ok = await confirmMembershipReturnQuery({
      storage: s,
      getSearch: () => '?membership_session=cs_1',
      replaceUrl: boom,
      postJson: async () => ({ active: true, periodEndsAt: FUTURE }),
      now
    });
    assert.equal(ok.outcome, 'success');
  });

  it('cancel wins over a session id and strips both params, keeps others', async () => {
    const replaced = [];
    let posted = 0;
    const r = await confirmMembershipReturnQuery({
      storage: mem(),
      getSearch: () => '?product=1&membership=cancel&membership_session=cs_1',
      replaceUrl: (p) => replaced.push(p),
      postJson: async () => {
        posted++;
        return {};
      }
    });
    assert.deepEqual(r, { consumed: true, unlocked: false, outcome: 'cancel' });
    assert.equal(posted, 0);
    assert.equal(replaced.length, 1);
    assert.ok(!replaced[0].includes('membership'));
    assert.ok(replaced[0].includes('product=1'));
  });

  it('strips the session before the network call resolves (no replay on reload)', async () => {
    let search = '?product=1&membership_session=cs_1';
    let replacedDuringPost = null;
    const r = await confirmMembershipReturnQuery({
      storage: mem(),
      getSearch: () => search,
      replaceUrl: (p) => {
        search = p.includes('?') ? p.slice(p.indexOf('?')) : '';
      },
      postJson: async () => {
        replacedDuringPost = search;
        return { active: true, periodEndsAt: FUTURE };
      },
      now
    });
    assert.equal(r.outcome, 'success');
    assert.ok(!String(replacedDuringPost).includes('membership_session'));
  });

  it('concurrent double confirm posts once; the second sees a stripped URL', async () => {
    let search = '?product=1&membership_session=cs_dup';
    let calls = 0;
    const s = mem();
    const opts = {
      storage: s,
      getSearch: () => search,
      replaceUrl: (p) => {
        search = p.includes('?') ? p.slice(p.indexOf('?')) : '';
      },
      postJson: async () => {
        calls++;
        await tick(10);
        return { active: true, periodEndsAt: FUTURE };
      },
      now
    };
    const [a, b] = await Promise.all([confirmMembershipReturnQuery(opts), confirmMembershipReturnQuery(opts)]);
    assert.equal(calls, 1);
    assert.equal(a.outcome, 'success');
    assert.deepEqual(b, { consumed: false, unlocked: false, outcome: null });
  });

  it('network rejection, non-JSON string, null, array bodies all fail without unlocking', async () => {
    for (const pj of [
      async () => {
        throw new Error('offline');
      },
      async () => '<html>bad gateway</html>',
      async () => null,
      async () => undefined,
      async () => [{ active: true, periodEndsAt: FUTURE }],
      async () => ({ active: 'true', periodEndsAt: FUTURE }),
      async () => ({ active: true }),
      async () => ({ active: true, periodEndsAt: 123 })
    ]) {
      const s = mem();
      const r = await confirmMembershipReturnQuery({
        storage: s,
        getSearch: () => '?membership_session=cs_1',
        replaceUrl: () => {},
        postJson: pj,
        now
      });
      assert.deepEqual(r, { consumed: true, unlocked: false, outcome: 'failed' });
      assert.equal(getEntitlementState({ storage: s, now }).subscription.entitled, false);
    }
  });

  it('missing postJson consumes but never unlocks from the query alone', async () => {
    const s = mem();
    const r = await confirmMembershipReturnQuery({
      storage: s,
      getSearch: () => '?membership_session=cs_1',
      replaceUrl: () => {}
    });
    assert.equal(r.outcome, 'failed');
    assert.equal(getEntitlementState({ storage: s, now }).subscription.entitled, false);
  });

  it('unlocked:true without active also unlocks; credential persisted from body', async () => {
    const s = mem();
    const r = await confirmMembershipReturnQuery({
      storage: s,
      getSearch: () => '?membership_session=cs_1',
      replaceUrl: () => {},
      postJson: async () => ({ unlocked: true, periodEndsAt: FUTURE, email: 'M@Example.com', deviceToken: TOKEN }),
      now
    });
    assert.deepEqual(r, { consumed: true, unlocked: true, outcome: 'success' });
    assert.deepEqual(readMembershipDeviceCredential(s), { email: 'm@example.com', deviceToken: TOKEN });
  });

  it('null storage or quota failure reports failed instead of false success', async () => {
    const r1 = await confirmMembershipReturnQuery({
      storage: null,
      getSearch: () => '?membership_session=cs_1',
      replaceUrl: () => {},
      postJson: async () => ({ active: true, periodEndsAt: FUTURE }),
      now
    });
    assert.equal(r1.outcome, 'failed');
    const r2 = await confirmMembershipReturnQuery({
      storage: quotaStorage(),
      getSearch: () => '?membership_session=cs_1',
      replaceUrl: () => {},
      postJson: async () => ({ active: true, periodEndsAt: FUTURE }),
      now
    });
    assert.equal(r2.outcome, 'failed');
  });

  it('lifetime holder stays success even when the subscription write does not land', async () => {
    const base = mem();
    applyEntitlementPatch(
      { lifetime: { active: true, unlockedAt: '2026-01-01T00:00:00.000Z', itemId: 'yin-sanctuary-lifetime', via: 'payment' } },
      { storage: base }
    );
    const seed = Object.fromEntries(base.map.entries());
    const s = quotaStorage(seed);
    s.getItem = (k) => (base.map.has(k) ? base.map.get(k) : null);
    const r = await confirmMembershipReturnQuery({
      storage: s,
      getSearch: () => '?membership_session=cs_1',
      replaceUrl: () => {},
      postJson: async () => ({ active: true, periodEndsAt: FUTURE }),
      now
    });
    assert.equal(r.outcome, 'success');
  });

  it('default storage tolerates a throwing localStorage getter', async () => {
    await withThrowingLocalStorage(async () => {
      assert.equal(isMembershipActiveLocally(), false);
      assert.equal(hasAdvancedScenesUnlock(), false);
      assert.equal(resolvePaidContentUnlockView(), 'subscribe');
      const r = await confirmMembershipReturnQuery({
        getSearch: () => '?membership_session=cs_1',
        replaceUrl: () => {},
        postJson: async () => ({ active: true, periodEndsAt: FUTURE }),
        now
      });
      assert.deepEqual(r, { consumed: true, unlocked: false, outcome: 'failed' });
      const none = await confirmMembershipReturnQuery({ getSearch: () => '?product=1', replaceUrl: () => {} });
      assert.equal(none.consumed, false);
    });
  });

  it('paid content view: membership active vs subscribe', () => {
    const s = mem();
    assert.equal(resolvePaidContentUnlockView({ storage: s, now }), 'subscribe');
    markMembershipFromPayment(s, { periodEndsAt: FUTURE, now });
    assert.equal(isMembershipActiveLocally({ storage: s, now }), true);
    assert.equal(resolvePaidContentUnlockView({ storage: s, now }), 'membership-active');
  });
});

// ---------------------------------------------------------------- funnel opt-in

describe('monetizationFunnelOptIn edge guard', () => {
  it('defaults off with null storage and empty storage', () => {
    assert.equal(readMonetizationFunnelOptInState(null).enabled, false);
    assert.equal(isMonetizationFunnelOptInEnabled(undefined), false);
    assert.equal(isMonetizationFunnelOptInEnabled(mem()), false);
  });

  it('corrupt / wrong-typed stored state normalizes to off', () => {
    for (const raw of ['{bad', '[]', 'null', '"x"', '{"enabled":"true"}', '{"enabled":1}', '{"enabled":{}}']) {
      assert.equal(isMonetizationFunnelOptInEnabled(mem({ [MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY]: raw })), false, raw);
    }
    const n = normalizeMonetizationFunnelOptInState({ enabled: true, clientId: '  ', consentedAt: 5, lastUploadAt: '' });
    assert.deepEqual(n, { enabled: true, consentedAt: null, clientId: null, lastUploadAt: null, lastUploadError: null });
    assert.equal(normalizeMonetizationFunnelOptInState({ clientId: ' abc ' }).clientId, 'abc');
  });

  it('getter throwing storage reads default off', () => {
    assert.equal(isMonetizationFunnelOptInEnabled(throwingGetterStorage()), false);
  });

  it('enable is idempotent: keeps consentedAt and clientId', () => {
    const s = mem();
    const a = setMonetizationFunnelOptIn(s, true, now);
    const b = setMonetizationFunnelOptIn(s, true, () => new Date('2026-12-25T00:00:00.000Z'));
    assert.equal(a.consentedAt, NOW.toISOString());
    assert.equal(b.consentedAt, NOW.toISOString());
    assert.equal(a.clientId, b.clientId);
    assert.ok(a.clientId);
  });

  it('disable keeps clientId/consentedAt; re-enable reuses them', () => {
    const s = mem();
    const a = setMonetizationFunnelOptIn(s, true, now);
    const off = setMonetizationFunnelOptIn(s, false, now);
    assert.equal(off.enabled, false);
    assert.equal(off.clientId, a.clientId);
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
    const again = setMonetizationFunnelOptIn(s, true, () => new Date('2026-12-30T00:00:00.000Z'));
    assert.equal(again.clientId, a.clientId);
    assert.equal(again.consentedAt, a.consentedAt);
  });

  it('quota failure: session keeps the unsaved choice (enable and disable)', () => {
    const s = quotaStorage();
    const on = setMonetizationFunnelOptIn(s, true, now);
    assert.equal(on.enabled, true);
    assert.equal(isMonetizationFunnelOptInEnabled(s), true);
    setMonetizationFunnelOptIn(s, false, now);
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
  });

  it('silent no-op storage: unsaved opt-out is honored in session', () => {
    let raw = null;
    const s = {
      getItem: () => raw,
      setItem: (k, v) => {
        if (raw == null) raw = String(v); // first write lands, later writes silently dropped
      }
    };
    setMonetizationFunnelOptIn(s, true, now);
    assert.equal(isMonetizationFunnelOptInEnabled(s), true);
    setMonetizationFunnelOptIn(s, false, now);
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
  });

  it('external rewrite of storage wins over an unsaved copy', () => {
    const m = new Map();
    let fail = true;
    const s = {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => {
        if (fail) throw new Error('QuotaExceededError');
        m.set(k, String(v));
      }
    };
    setMonetizationFunnelOptIn(s, true, now);
    assert.equal(isMonetizationFunnelOptInEnabled(s), true);
    m.set(MONETIZATION_FUNNEL_OPT_IN_STORAGE_KEY, JSON.stringify({ enabled: false }));
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
    fail = false;
  });

  it('ensureClientId does not invent consentedAt; write helpers tolerate null storage', () => {
    const s = mem();
    const e = ensureMonetizationFunnelClientId(s, now);
    assert.ok(e.clientId);
    assert.equal(e.consentedAt, null);
    assert.equal(e.enabled, false);
    assert.doesNotThrow(() => writeMonetizationFunnelOptInState(null, { enabled: true }));
    assert.equal(setMonetizationFunnelOptIn(null, true, now).enabled, true);
  });

  it('patch upload meta sets and clears fields', () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    let st = patchMonetizationFunnelUploadMeta(s, { at: NOW.toISOString(), error: 'boom' });
    assert.equal(st.lastUploadAt, NOW.toISOString());
    assert.equal(st.lastUploadError, 'boom');
    st = patchMonetizationFunnelUploadMeta(s, { error: null });
    assert.equal(st.lastUploadError, null);
    assert.equal(st.lastUploadAt, NOW.toISOString());
    st = patchMonetizationFunnelUploadMeta(s);
    assert.equal(st.lastUploadAt, NOW.toISOString());
  });
});

// ---------------------------------------------------------------- funnel upload

describe('monetizationFunnelUpload edge guard', () => {
  beforeEach(() => resetMonetizationFunnelUploadThrottleForTests());
  afterEach(() => resetMonetizationFunnelUploadThrottleForTests());

  const base = () => 'https://api.example.test';

  it('sanitize counts drops proto keys, non-finite, non-positive; clamps', () => {
    const counts = JSON.parse('{"__proto__":5,"constructor":3}');
    assert.deepEqual(sanitizeMonetizationFunnelCounts(counts), {});
    assert.deepEqual(sanitizeMonetizationFunnelCounts(null), {});
    assert.deepEqual(sanitizeMonetizationFunnelCounts('x'), {});
    const out = sanitizeMonetizationFunnelCounts({ support_open: Infinity, x: NaN });
    assert.deepEqual(out, {});
  });

  it('sanitize events handles non-arrays, bad max, unknown names and proto names', () => {
    assert.deepEqual(sanitizeMonetizationFunnelEvents(null), []);
    assert.deepEqual(sanitizeMonetizationFunnelEvents('x'), []);
    assert.deepEqual(sanitizeMonetizationFunnelEvents([{ name: MONETIZATION_FUNNEL_EVENTS.SUPPORT_OPEN }], NaN), []);
    assert.deepEqual(sanitizeMonetizationFunnelEvents([{ name: MONETIZATION_FUNNEL_EVENTS.SUPPORT_OPEN }], 0), []);
    assert.deepEqual(sanitizeMonetizationFunnelEvents([{ name: MONETIZATION_FUNNEL_EVENTS.SUPPORT_OPEN }], -3), []);
    const rows = sanitizeMonetizationFunnelEvents([
      null,
      1,
      { name: 'constructor' },
      { name: '__proto__' },
      { name: MONETIZATION_FUNNEL_EVENTS.SUPPORT_OPEN, track: 'bogus', source: 'evil', at: 'x'.repeat(80) }
    ]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].track, null);
    assert.equal(rows[0].source, null);
    assert.equal(rows[0].at.length, 40);
    assert.equal(isAllowedMonetizationFunnelEventName('constructor'), false);
    assert.equal(isAllowedMonetizationFunnelEventName(MONETIZATION_FUNNEL_EVENTS.CHECKOUT_START), true);
  });

  it('sanitize events keeps only the last max rows', () => {
    const ev = Array.from({ length: 5 }, (_, i) => ({ name: MONETIZATION_FUNNEL_EVENTS.SUPPORT_OPEN, at: 'a' + i }));
    const rows = sanitizeMonetizationFunnelEvents(ev, 2.9);
    assert.deepEqual(rows.map((r) => r.at), ['a3', 'a4']);
  });

  it('opt-out gate: build payload null and flush skipped without posting', async () => {
    const s = mem();
    let posted = 0;
    assert.equal(buildMonetizationFunnelUploadPayload({ storage: s, now }), null);
    const r = await flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson: async () => { posted++; }, force: true });
    assert.deepEqual(r, { ok: false, reason: 'opt_in_disabled', skipped: true });
    assert.equal(posted, 0);
  });

  it('opted in: posts once, records lastUploadAt, clears error', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    patchMonetizationFunnelUploadMeta(s, { error: 'old' });
    const bodies = [];
    const r = await flushMonetizationFunnelUpload({
      storage: s,
      now,
      getBaseUrl: base,
      postJson: async (path, init) => {
        bodies.push(JSON.parse(init.body));
      },
      force: true
    });
    assert.deepEqual(r, { ok: true });
    assert.equal(bodies.length, 1);
    assert.equal(bodies[0].schemaVersion, 1);
    assert.equal(bodies[0].uploadedAt, NOW.toISOString());
    const st = readMonetizationFunnelOptInState(s);
    assert.equal(st.lastUploadAt, NOW.toISOString());
    assert.equal(st.lastUploadError, null);
  });

  it('throttle skips a second non-forced flush within the window', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    let posted = 0;
    const postJson = async () => {
      posted++;
    };
    await flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson });
    const r = await flushMonetizationFunnelUpload({ storage: s, now: () => new Date(NOW.getTime() + 1000), getBaseUrl: base, postJson });
    assert.equal(r.reason, 'throttled');
    const r2 = await flushMonetizationFunnelUpload({ storage: s, now: () => new Date(NOW.getTime() + 61_000), getBaseUrl: base, postJson });
    assert.equal(r2.ok, true);
    assert.equal(posted, 2);
  });

  it('invalid throttleMs / invalid clock fall back safely', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    let posted = 0;
    const postJson = async () => {
      posted++;
    };
    const r = await flushMonetizationFunnelUpload({ storage: s, now: () => new Date(NaN), getBaseUrl: base, postJson, throttleMs: NaN });
    assert.equal(r.ok, true);
    const r2 = await flushMonetizationFunnelUpload({
      storage: s,
      now: () => {
        throw new Error('clock');
      },
      getBaseUrl: base,
      postJson,
      throttleMs: -1
    });
    assert.equal(typeof r2.ok, 'boolean');
    assert.ok(posted >= 1);
  });

  it('unconfigured base URL (empty or throwing) is skipped and recorded', async () => {
    for (const gb of [() => '', () => null, () => { throw new Error('cfg'); }]) {
      resetMonetizationFunnelUploadThrottleForTests();
      const s = mem();
      setMonetizationFunnelOptIn(s, true, now);
      let posted = 0;
      const r = await flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: gb, postJson: async () => { posted++; }, force: true });
      assert.equal(r.reason, 'cloud_api_unconfigured');
      assert.equal(posted, 0);
      assert.equal(readMonetizationFunnelOptInState(s).lastUploadError, 'cloud_api_unconfigured');
    }
  });

  it('network failure is swallowed and recorded (truncated)', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    const r = await flushMonetizationFunnelUpload({
      storage: s,
      now,
      getBaseUrl: base,
      postJson: async () => {
        throw new Error('n'.repeat(300));
      },
      force: true
    });
    assert.equal(r.ok, false);
    assert.equal(r.reason.length, 300);
    assert.equal(readMonetizationFunnelOptInState(s).lastUploadError.length, 120);
    resetMonetizationFunnelUploadThrottleForTests();
    const r2 = await flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson: async () => { throw 'str'; }, force: true });
    assert.equal(r2.reason, 'error');
  });

  it('rejection whose message getter throws still resolves as failure', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    const r = await flushMonetizationFunnelUpload({
      storage: s,
      now,
      getBaseUrl: base,
      postJson: async () => {
        throw {
          get message() {
            throw new Error('m');
          }
        };
      },
      force: true
    });
    assert.deepEqual(r, { ok: false, reason: 'error' });
  });

  it('concurrent flushes share one in-flight request', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    let posted = 0;
    const postJson = async () => {
      posted++;
      await tick(10);
    };
    const rs = await Promise.all(
      [1, 2, 3].map(() => flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson, force: true }))
    );
    assert.equal(posted, 1);
    for (const r of rs) assert.deepEqual(r, { ok: true });
    // After settle, a new forced flush runs again.
    await flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson, force: true });
    assert.equal(posted, 2);
  });

  it('opt-out during an in-flight upload does not re-enable consent', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    let resolve;
    const p = flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson: () => new Promise((r) => { resolve = r; }), force: true });
    await tick();
    setMonetizationFunnelOptIn(s, false, now);
    resolve({});
    await p;
    assert.equal(isMonetizationFunnelOptInEnabled(s), false);
    const next = await flushMonetizationFunnelUpload({ storage: s, now, getBaseUrl: base, postJson: async () => { throw new Error('no'); }, force: true });
    assert.equal(next.reason, 'opt_in_disabled');
  });

  it('throwing storage and throwing localStorage getter degrade to opt-in disabled', async () => {
    const r = await flushMonetizationFunnelUpload({ storage: throwingGetterStorage(), now, getBaseUrl: base, postJson: async () => {}, force: true });
    assert.equal(r.reason, 'opt_in_disabled');
    await withThrowingLocalStorage(async () => {
      const r2 = await flushMonetizationFunnelUpload({ now, getBaseUrl: base, postJson: async () => {}, force: true });
      assert.equal(r2.reason, 'opt_in_disabled');
    });
  });

  it('schedule after record never throws or rejects', async () => {
    const s = mem();
    setMonetizationFunnelOptIn(s, true, now);
    assert.doesNotThrow(() =>
      scheduleMonetizationFunnelUploadAfterRecord(MONETIZATION_FUNNEL_EVENTS.CHECKOUT_COMPLETE, {
        storage: s,
        getBaseUrl: () => {
          throw new Error('b');
        },
        postJson: async () => {
          throw new Error('n');
        }
      })
    );
    await tick(10);
    assert.doesNotThrow(() => scheduleMonetizationFunnelUploadAfterRecord(undefined, { storage: null }));
    await tick(10);
  });

  it('summary lists opt-in fields', () => {
    const s = mem();
    assert.match(formatMonetizationFunnelOptInSummary(s), /opt-in: OFF/);
    setMonetizationFunnelOptIn(s, true, now);
    assert.match(formatMonetizationFunnelOptInSummary(s), /opt-in: ON/);
  });
});

// ---------------------------------------------------------------- payment thanks

describe('paymentCheckoutThanks edge guard', () => {
  it('known kinds map to locked emotions', () => {
    assert.equal(emotionKeyForPaymentThanks('tip'), 'teaDrinking');
    assert.equal(emotionKeyForPaymentThanks('pro'), 'sessionComplete');
    assert.equal(emotionKeyForPaymentThanks('companion-addon'), 'mindfulAcknowledge');
  });

  it('prototype keys and non-strings return undefined, never inherited members', () => {
    for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', '__defineGetter__']) {
      assert.equal(emotionKeyForPaymentThanks(k), undefined, k);
    }
    for (const k of [null, undefined, 1, {}, ['tip'], Symbol.iterator]) {
      assert.equal(emotionKeyForPaymentThanks(k), undefined);
    }
    assert.equal(emotionKeyForPaymentThanks('unknown'), undefined);
  });

  it('malformed queries never throw and yield null', () => {
    for (const q of [undefined, null, '', '?', '%', '%E0%A4%A', '???', 42, {}, '#hash']) {
      assert.equal(peekCheckoutReturnThanksKind(q), null, String(q));
      assert.equal(isCheckoutReturnSearch(q), false, String(q));
    }
    assert.equal(peekCheckoutReturnThanksKind(), null);
  });

  it('session params must start with cs_', () => {
    assert.equal(peekCheckoutReturnThanksKind('?sanctuary_session=xx'), null);
    assert.equal(peekCheckoutReturnThanksKind('?membership_session=CS_abc'), null);
    assert.equal(peekCheckoutReturnThanksKind('?pro_session=cs_abc'), 'pro');
    assert.equal(peekCheckoutReturnThanksKind('?companion_addon_session=cs_abc'), 'companion-addon');
    assert.equal(peekCheckoutReturnThanksKind('?tip=0'), null);
    assert.equal(peekCheckoutReturnThanksKind('?tip=success'), 'tip');
    assert.equal(peekCheckoutReturnThanksKind('?tea=1'), 'tip');
  });

  it('repeated peeks are idempotent (peek does not consume)', () => {
    const q = '?product=1&membership_session=cs_1';
    assert.equal(peekCheckoutReturnThanksKind(q), 'membership');
    assert.equal(peekCheckoutReturnThanksKind(q), 'membership');
    assert.equal(isCheckoutReturnSearch(q), true);
  });

  it('duplicate params: first value wins', () => {
    assert.equal(peekCheckoutReturnThanksKind('?tip=0&tip=1'), null);
    assert.equal(peekCheckoutReturnThanksKind('?tip=1&tip=0'), 'tip');
  });

  it('art return is a checkout return but has no thanks kind', () => {
    assert.equal(isCheckoutReturnSearch('?art_session=cs_art'), true);
    assert.equal(peekCheckoutReturnThanksKind('?art_session=cs_art'), null);
    assert.equal(isCheckoutReturnSearch('?art_session=nope'), false);
  });

  it('cancel returns are not thanks', () => {
    for (const q of ['?membership=cancel', '?sanctuary=cancel', '?pro=cancel', '?tip=cancel']) {
      assert.equal(peekCheckoutReturnThanksKind(q), null, q);
    }
  });

  it('welcome gate for each kind', () => {
    assert.deepEqual(resolveCheckoutReturnWelcomeGate('pro'), { skipWelcome: true, playAtWelcomeSlot: null });
    assert.deepEqual(resolveCheckoutReturnWelcomeGate('companion-addon'), { skipWelcome: true, playAtWelcomeSlot: null });
    assert.deepEqual(resolveCheckoutReturnWelcomeGate(undefined), { skipWelcome: false, playAtWelcomeSlot: null });
    assert.deepEqual(resolveCheckoutReturnWelcomeGate('constructor'), { skipWelcome: true, playAtWelcomeSlot: null });
    assert.equal(Object.isFrozen(PAYMENT_THANKS_EMOTIONS), true);
  });
});
