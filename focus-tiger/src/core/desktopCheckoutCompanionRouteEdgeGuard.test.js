/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for desktop checkout confirm / pending / return body and
 * Local AI companion gate / L2 route / idle unload scheduling.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  checkoutKindFromSearch,
  paymentThanksKindFromDesktopPending,
  resumePendingDesktopCheckout
} from './desktopCheckoutConfirm.js';
import {
  DESKTOP_CHECKOUT_KINDS,
  DESKTOP_CHECKOUT_PENDING_STORAGE_KEY,
  clearDesktopCheckoutPending,
  isDesktopCheckoutKind,
  markDesktopCheckoutPending,
  noteDesktopCheckoutOpened,
  readDesktopCheckoutPending,
  stripeCheckoutSessionIdFromValue
} from './desktopCheckoutPending.js';
import { buildCheckoutSessionBody } from './desktopCheckoutReturn.js';
import {
  DESKTOP_COMPANION_WIDE_MIN_PX,
  canRegisterDesktopCompanionGeneration,
  desktopCompanionDownloadPercent,
  desktopCompanionModelLabel,
  desktopCompanionStatusCopyKey,
  getDesktopCompanionBridge,
  hasDesktopCompanionBridge,
  isDesktopCompanionViewportAllowed,
  shouldCloseDesktopCompanionGenerateLayer
} from './desktopCompanionGate.js';
import {
  companionGenerateEnabled,
  shouldUseDesktopCompanionGenerate
} from './desktopCompanionL2Route.js';
import {
  COMPANION_UNLOAD_GRACE_MS,
  bindDesktopCompanionShellUnload,
  createCompanionUnloadScheduler
} from './desktopCompanionUnloadSchedule.js';
import { CONFIDE_EMOTION_BUCKETS, CONFIDE_ROUTE } from './confide/confideRoutes.js';

const PENDING_KEY = DESKTOP_CHECKOUT_PENDING_STORAGE_KEY;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const PROTO_KEYS = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'];

const savedGlobals = new Map();
function setGlobal(name, value) {
  if (!savedGlobals.has(name)) {
    savedGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    enumerable: true,
    value
  });
}
function defineGlobalGetter(name, getter) {
  if (!savedGlobals.has(name)) {
    savedGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, { configurable: true, get: getter });
}

afterEach(() => {
  for (const [name, desc] of savedGlobals) {
    if (desc) Object.defineProperty(globalThis, name, desc);
    else delete globalThis[name];
  }
  savedGlobals.clear();
});

function memoryStorage() {
  const data = new Map();
  return {
    data,
    setItem(k, v) {
      data.set(String(k), String(v));
    },
    getItem(k) {
      return data.has(String(k)) ? data.get(String(k)) : null;
    },
    removeItem(k) {
      data.delete(String(k));
    }
  };
}

function desktopEnv() {
  const storage = memoryStorage();
  setGlobal('localStorage', storage);
  setGlobal('sessionStorage', storage);
  setGlobal('desktopShell', { isDesktop: true });
  return storage;
}

function seedPending(storage, record) {
  storage.setItem(PENDING_KEY, JSON.stringify(record));
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('desktopCheckoutPending edge guards', () => {
  it('corrupt / non-object / prototype-key / bad timestamp markers read as null and are cleared', () => {
    const storage = desktopEnv();
    const now = () => new Date('2026-12-01T00:10:00Z');
    const bad = [
      '{bad json',
      'null',
      '[]',
      '"str"',
      '42',
      JSON.stringify({ kind: 'constructor', startedAt: '2026-12-01T00:00:00Z' }),
      JSON.stringify({ kind: '__proto__', startedAt: '2026-12-01T00:00:00Z' }),
      JSON.stringify({ kind: 'pro', startedAt: 'not a date' }),
      JSON.stringify({ kind: 'pro', startedAt: 12345 }),
      JSON.stringify({ kind: 'pro' })
    ];
    for (const raw of bad) {
      storage.setItem(PENDING_KEY, raw);
      assert.equal(readDesktopCheckoutPending(now), null, raw);
      assert.equal(storage.getItem(PENDING_KEY), null, raw);
    }
  });

  it('expires strictly after the 2h window and keeps the exact boundary', () => {
    const storage = desktopEnv();
    const t0 = Date.parse('2026-12-01T00:00:00Z');
    const startedAt = new Date(t0).toISOString();
    seedPending(storage, { kind: 'membership', startedAt, sessionId: 'cs_test_m' });
    assert.equal(
      readDesktopCheckoutPending(() => new Date(t0 + TWO_HOURS_MS))?.kind,
      'membership'
    );
    assert.equal(readDesktopCheckoutPending(() => new Date(t0 + TWO_HOURS_MS + 1)), null);
    assert.equal(storage.getItem(PENDING_KEY), null);
  });

  it('drops a non-Stripe sessionId but keeps the pending kind', () => {
    const storage = desktopEnv();
    seedPending(storage, {
      kind: 'pro',
      startedAt: new Date().toISOString(),
      sessionId: 'not-a-session'
    });
    const pending = readDesktopCheckoutPending();
    assert.equal(pending?.kind, 'pro');
    assert.equal(pending?.sessionId, null);
  });

  it('blocked sessionStorage access never throws', () => {
    setGlobal('desktopShell', { isDesktop: true });
    defineGlobalGetter('sessionStorage', () => {
      throw new Error('SecurityError');
    });
    assert.doesNotThrow(() => markDesktopCheckoutPending('pro'));
    assert.doesNotThrow(() => noteDesktopCheckoutOpened('pro', { sessionId: 'cs_test_1' }));
    assert.equal(readDesktopCheckoutPending(), null);
    assert.doesNotThrow(() => clearDesktopCheckoutPending());
  });

  it('quota failures keep the in-memory marker, and a failed clear stays cleared', () => {
    const storage = desktopEnv();
    const realSet = storage.setItem.bind(storage);
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    markDesktopCheckoutPending('sanctuary', 'cs_test_s_quota');
    assert.equal(readDesktopCheckoutPending()?.kind, 'sanctuary');
    assert.equal(readDesktopCheckoutPending()?.sessionId, 'cs_test_s_quota');
    storage.setItem = realSet;

    markDesktopCheckoutPending('pro', 'cs_test_p_ok');
    assert.equal(readDesktopCheckoutPending()?.kind, 'pro');
    const realRemove = storage.removeItem.bind(storage);
    storage.removeItem = () => {
      throw new Error('QuotaExceededError');
    };
    clearDesktopCheckoutPending();
    assert.equal(readDesktopCheckoutPending(), null);
    storage.removeItem = realRemove;
  });

  it('silently ignored writes still expose the marker to readers', () => {
    const storage = desktopEnv();
    storage.setItem = () => {};
    markDesktopCheckoutPending('tea');
    assert.equal(readDesktopCheckoutPending()?.kind, 'tea');
  });

  it('does not persist outside the desktop shell; unknown kinds are ignored by note', () => {
    const storage = memoryStorage();
    setGlobal('sessionStorage', storage);
    setGlobal('desktopShell', undefined);
    markDesktopCheckoutPending('pro');
    assert.equal(storage.data.size, 0);
    setGlobal('desktopShell', { isDesktop: true });
    noteDesktopCheckoutOpened('constructor', { sessionId: 'cs_test_x' });
    noteDesktopCheckoutOpened('__proto__', null);
    assert.equal(storage.data.size, 0);
  });

  it('session id extraction and kind checks reject malformed input', () => {
    for (const v of [null, undefined, 5, {}, [], 'cs_other_1', 'Xcs_live_zz']) {
      assert.equal(stripeCheckoutSessionIdFromValue(v), '');
    }
    assert.equal(
      stripeCheckoutSessionIdFromValue('https://checkout.stripe.com/c/pay/cs_live_abc#fid'),
      'cs_live_abc'
    );
    for (const k of [...PROTO_KEYS, null, undefined, 1, 'Pro']) {
      assert.equal(isDesktopCheckoutKind(k), false, String(k));
    }
    for (const k of DESKTOP_CHECKOUT_KINDS) assert.equal(isDesktopCheckoutKind(k), true);
  });

  it('note prefers body sessionId over hosted URL and tolerates odd payloads', () => {
    desktopEnv();
    noteDesktopCheckoutOpened('membership', {
      sessionId: 'cs_test_body',
      url: 'https://checkout.stripe.com/c/pay/cs_test_url'
    });
    assert.equal(readDesktopCheckoutPending()?.sessionId, 'cs_test_body');
    noteDesktopCheckoutOpened('membership', 'https://checkout.stripe.com/c/pay/cs_live_url');
    assert.equal(readDesktopCheckoutPending()?.sessionId, 'cs_live_url');
    for (const payload of [null, undefined, 7, [], { url: 5 }, { sessionId: {} }]) {
      noteDesktopCheckoutOpened('pro', payload);
      assert.equal(readDesktopCheckoutPending()?.kind, 'pro');
      assert.equal(readDesktopCheckoutPending()?.sessionId, null);
    }
  });
});

describe('desktopCheckoutConfirm edge guards', () => {
  it('maps return queries to kinds and ignores prototype / malformed input', () => {
    assert.equal(checkoutKindFromSearch('?art_session=cs_test_a'), 'art-collection');
    assert.equal(checkoutKindFromSearch('tip=1'), 'tea');
    assert.equal(checkoutKindFromSearch('?tea=success'), 'tea');
    assert.equal(checkoutKindFromSearch('?sanctuary_session=cs_live_s'), 'sanctuary');
    assert.equal(checkoutKindFromSearch('?membership_session=cs_test_m'), 'membership');
    assert.equal(checkoutKindFromSearch('?pro_session=cs_test_p'), 'pro');
    assert.equal(checkoutKindFromSearch('?companion_addon_session=cs_test_c'), 'companion-addon');
    for (const q of ['', '?product=1', '?pro_session=nope', '?__proto__=cs_x', '?constructor=cs_x', null, undefined, 5]) {
      assert.equal(checkoutKindFromSearch(q), null, String(q));
    }
  });

  it('maps pending kinds to thanks kinds without prototype leakage', () => {
    assert.equal(paymentThanksKindFromDesktopPending('tea'), 'tip');
    assert.equal(paymentThanksKindFromDesktopPending('pro'), 'pro');
    assert.equal(paymentThanksKindFromDesktopPending('companion-addon'), 'companion-addon');
    assert.equal(paymentThanksKindFromDesktopPending('art-collection'), null);
    for (const k of [...PROTO_KEYS, null, undefined]) {
      assert.equal(paymentThanksKindFromDesktopPending(k), null, String(k));
    }
  });

  it('returns idle without pending or return query and never posts', async () => {
    const storage = desktopEnv();
    let posts = 0;
    const outcome = await resumePendingDesktopCheckout({
      storage,
      search: '?product=1',
      postJson: async () => {
        posts += 1;
        return {};
      }
    });
    assert.equal(outcome, 'idle');
    assert.equal(posts, 0);
  });

  it('network failure / non-JSON body / sync throw keep pending for a later retry', async () => {
    for (const postJson of [
      async () => {
        throw new Error('network down');
      },
      async () => 'not json',
      async () => null,
      () => {
        throw new Error('sync failure');
      }
    ]) {
      const storage = desktopEnv();
      seedPending(storage, {
        kind: 'pro',
        startedAt: new Date().toISOString(),
        sessionId: 'cs_test_retry'
      });
      const outcome = await resumePendingDesktopCheckout({ storage, search: '?product=1', postJson });
      assert.equal(outcome, 'idle');
      assert.equal(readDesktopCheckoutPending()?.sessionId, 'cs_test_retry');
    }
  });

  it('a cancelled return clears the pending marker so later ticks stop re-confirming', async () => {
    const cases = [
      ['pro', '?product=1&pro=cancel'],
      ['membership', '?product=1&membership=cancel'],
      ['sanctuary', '?product=1&sanctuary=cancel'],
      ['companion-addon', '?product=1&companion_addon=cancel'],
      ['art-collection', '?product=1&art=cancel'],
      ['tea', '?product=1&tip=cancel']
    ];
    for (const [kind, search] of cases) {
      const storage = desktopEnv();
      seedPending(storage, {
        kind,
        startedAt: new Date().toISOString(),
        sessionId: kind === 'tea' ? null : 'cs_test_cancel'
      });
      let posts = 0;
      const postJson = async () => {
        posts += 1;
        return {};
      };
      const outcome = await resumePendingDesktopCheckout({ storage, search, postJson });
      assert.equal(outcome, 'cancel', kind);
      assert.equal(readDesktopCheckoutPending(), null, kind);
      const next = await resumePendingDesktopCheckout({ storage, search: '?product=1', postJson });
      assert.equal(next, 'idle', kind);
      assert.equal(posts, 0, kind);
    }
  });

  it('a cancel return never confirms the stored session id, even if the server would say active', async () => {
    for (const [kind, search] of [
      ['pro', '?product=1&pro=cancel'],
      ['sanctuary', '?product=1&sanctuary=cancel']
    ]) {
      const storage = desktopEnv();
      seedPending(storage, {
        kind,
        startedAt: new Date().toISOString(),
        sessionId: 'cs_test_cancel_active'
      });
      let posts = 0;
      const outcome = await resumePendingDesktopCheckout({
        storage,
        search,
        postJson: async () => {
          posts += 1;
          return { active: true, unlocked: true, periodEndsAt: '2027-01-01T00:00:00.000Z' };
        }
      });
      assert.equal(outcome, 'cancel', kind);
      assert.equal(posts, 0, kind);
      assert.equal(readDesktopCheckoutPending(), null, kind);
    }
  });

  it('a cancel flag for another kind does not cancel this pending checkout', async () => {
    const storage = desktopEnv();
    seedPending(storage, {
      kind: 'pro',
      startedAt: new Date().toISOString(),
      sessionId: 'cs_test_other_cancel'
    });
    const outcome = await resumePendingDesktopCheckout({
      storage,
      search: '?product=1&tip=cancel',
      postJson: async () => {
        throw new Error('offline');
      }
    });
    assert.equal(outcome, 'idle');
    assert.equal(readDesktopCheckoutPending()?.kind, 'pro');
  });

  it('success clears pending; a repeated resume afterwards is idle and posts nothing', async () => {
    const storage = desktopEnv();
    seedPending(storage, {
      kind: 'sanctuary',
      startedAt: new Date().toISOString(),
      sessionId: 'cs_test_s_ok'
    });
    let posts = 0;
    const postJson = async () => {
      posts += 1;
      return { unlocked: true };
    };
    assert.equal(
      await resumePendingDesktopCheckout({ storage, search: '?product=1', postJson }),
      'success'
    );
    assert.equal(readDesktopCheckoutPending(), null);
    assert.equal(
      await resumePendingDesktopCheckout({ storage, search: '?product=1', postJson }),
      'idle'
    );
    assert.equal(posts, 1);
  });

  it('tolerates a null storage argument', async () => {
    desktopEnv();
    const outcome = await resumePendingDesktopCheckout({
      storage: null,
      search: '?product=1',
      postJson: async () => ({})
    });
    assert.equal(outcome, 'idle');
  });

  it('tea pending without a tip return stays pending; tip=1 completes it', async () => {
    const storage = desktopEnv();
    seedPending(storage, { kind: 'tea', startedAt: new Date().toISOString(), sessionId: null });
    assert.equal(
      await resumePendingDesktopCheckout({ storage, search: '?product=1', postJson: async () => ({}) }),
      'idle'
    );
    assert.equal(readDesktopCheckoutPending()?.kind, 'tea');
    assert.equal(
      await resumePendingDesktopCheckout({ storage, search: '?product=1&tip=1', postJson: async () => ({}) }),
      'success'
    );
    assert.equal(readDesktopCheckoutPending(), null);
  });

  it('art-collection pending server state stays pending for retry', async () => {
    const storage = desktopEnv();
    seedPending(storage, {
      kind: 'art-collection',
      startedAt: new Date().toISOString(),
      sessionId: 'cs_test_art_pending'
    });
    const outcome = await resumePendingDesktopCheckout({
      storage,
      search: '?product=1',
      postJson: async () => ({ pending: true })
    });
    assert.equal(outcome, 'idle');
    assert.equal(readDesktopCheckoutPending()?.kind, 'art-collection');
  });
});

describe('desktopCheckoutReturn edge guards', () => {
  it('desktop shell marks returnSurface and ignores page origin', () => {
    const body = buildCheckoutSessionBody(
      { planId: 'p' },
      { desktopShell: { isDesktop: true }, location: { origin: 'https://example.test' } }
    );
    assert.deepEqual(body, { planId: 'p', returnSurface: 'desktop' });
  });

  it('web shell copies origin without trailing slashes and does not mutate input', () => {
    const extra = { email: 'a@b.co' };
    const body = buildCheckoutSessionBody(extra, {
      desktopShell: { isDesktop: false },
      location: { origin: 'https://example.test///' }
    });
    assert.deepEqual(body, { email: 'a@b.co', pageOrigin: 'https://example.test' });
    assert.deepEqual(extra, { email: 'a@b.co' });
    assert.notEqual(body, extra);
  });

  it('null / primitive extras and missing globals degrade safely', () => {
    assert.deepEqual(buildCheckoutSessionBody(null, {}), {});
    assert.deepEqual(buildCheckoutSessionBody(undefined, {}), {});
    assert.deepEqual(buildCheckoutSessionBody({}, null), {});
    assert.deepEqual(buildCheckoutSessionBody({}, { location: { origin: '' } }), {});
    const throwingShell = {
      get desktopShell() {
        throw new Error('blocked');
      },
      location: { origin: 'https://example.test' }
    };
    assert.deepEqual(buildCheckoutSessionBody({}, throwingShell), {
      pageOrigin: 'https://example.test'
    });
  });
});

describe('desktopCompanionGate edge guards', () => {
  it('missing / malformed bridge yields null; throwing companion getter degrades to null', () => {
    assert.equal(getDesktopCompanionBridge({}), null);
    assert.equal(getDesktopCompanionBridge(null), null);
    assert.equal(hasDesktopCompanionBridge({ desktopShell: { companion: 5 } }), false);
    assert.equal(hasDesktopCompanionBridge({ desktopShell: { companion: null } }), false);
    assert.equal(hasDesktopCompanionBridge({ desktopShell: {} }), false);
    const bridge = {};
    assert.equal(getDesktopCompanionBridge({ desktopShell: { companion: bridge } }), bridge);
    assert.equal(
      hasDesktopCompanionBridge({
        get desktopShell() {
          throw new Error('blocked');
        }
      }),
      false
    );
    assert.equal(
      hasDesktopCompanionBridge({
        desktopShell: {
          get companion() {
            throw new Error('companion blocked');
          }
        }
      }),
      false
    );
  });

  it('viewport gate rejects non-finite widths and respects the wide minimum', () => {
    for (const w of [NaN, Infinity, -Infinity, 'abc', null, undefined, {}, -1, DESKTOP_COMPANION_WIDE_MIN_PX - 0.5]) {
      assert.equal(isDesktopCompanionViewportAllowed(w), false, String(w));
    }
    assert.equal(isDesktopCompanionViewportAllowed(DESKTOP_COMPANION_WIDE_MIN_PX), true);
    assert.equal(isDesktopCompanionViewportAllowed(String(DESKTOP_COMPANION_WIDE_MIN_PX)), true);
    assert.equal(canRegisterDesktopCompanionGeneration(), false);
    assert.equal(canRegisterDesktopCompanionGeneration({ hasBridge: true, widthPx: 300 }), false);
    assert.equal(canRegisterDesktopCompanionGeneration({ hasBridge: true, widthPx: 800 }), true);
    assert.equal(shouldCloseDesktopCompanionGenerateLayer(), false);
    assert.equal(shouldCloseDesktopCompanionGenerateLayer({ generateLayerOpen: true, widthPx: NaN }), true);
    assert.equal(shouldCloseDesktopCompanionGenerateLayer({ generateLayerOpen: true, widthPx: 800 }), false);
  });

  it('status copy keys fall back for unknown / prototype phases', () => {
    assert.equal(desktopCompanionStatusCopyKey(null), 'CONFIDE_DESKTOP_STATUS_PREPARING');
    assert.equal(desktopCompanionStatusCopyKey(undefined), 'CONFIDE_DESKTOP_STATUS_PREPARING');
    for (const phase of [...PROTO_KEYS, 'unknown']) {
      assert.equal(desktopCompanionStatusCopyKey({ phase }), 'CONFIDE_DESKTOP_STATUS_PREPARING', phase);
    }
    assert.equal(desktopCompanionStatusCopyKey({ phase: 'ready' }), 'CONFIDE_DESKTOP_STATUS_READY');
    assert.equal(
      desktopCompanionStatusCopyKey({ phase: 'ready' }, { sending: true }),
      'CONFIDE_DESKTOP_STATUS_GENERATING'
    );
    assert.equal(
      desktopCompanionStatusCopyKey({ phase: 'ready', focusing: true }),
      'CONFIDE_DESKTOP_STATUS_UNLOADED_FOCUSING'
    );
  });

  it('model label only returns own known display names', () => {
    assert.equal(desktopCompanionModelLabel({ modelId: 'Gemma-4-E4B-it-Q4_K_M' }), 'Model4E4');
    assert.equal(desktopCompanionModelLabel({ modelId: '  Qwen3-1.7B-Q4_K_M ' }), 'Model317');
    for (const id of PROTO_KEYS) {
      const label = desktopCompanionModelLabel({ modelId: id });
      assert.equal(typeof label, 'string', id);
      assert.equal(label, '', id);
    }
    for (const status of [null, undefined, {}, { modelId: 5 }, { modelId: 'unknown-model' }]) {
      assert.equal(desktopCompanionModelLabel(status), '');
    }
  });

  it('download percent clamps and rejects non-finite / zero totals', () => {
    assert.equal(desktopCompanionDownloadPercent(null), null);
    assert.equal(desktopCompanionDownloadPercent({ received: 5, total: 0 }), null);
    assert.equal(desktopCompanionDownloadPercent({ received: NaN, total: 10 }), null);
    assert.equal(desktopCompanionDownloadPercent({ received: 5, total: Infinity }), null);
    assert.equal(desktopCompanionDownloadPercent({ received: null, total: null }), null);
    assert.equal(desktopCompanionDownloadPercent({ received: -3, total: 10 }), 0);
    assert.equal(desktopCompanionDownloadPercent({ received: 20, total: 10 }), 100);
    assert.equal(desktopCompanionDownloadPercent({ received: '3', total: '4' }), 75);
  });
});

describe('desktopCompanionL2Route edge guards', () => {
  const open = { generateEnabled: true, generateLayerOpen: true, hasGenerateFn: true };

  it('only the fallback route with every gate open may generate', () => {
    assert.equal(shouldUseDesktopCompanionGenerate({ ...open, route: CONFIDE_ROUTE.FALLBACK }), true);
    assert.equal(shouldUseDesktopCompanionGenerate(), false);
    for (const route of [
      null,
      undefined,
      '',
      ...PROTO_KEYS,
      CONFIDE_ROUTE.SAFETY_REDIRECT,
      CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS,
      CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN,
      ...CONFIDE_EMOTION_BUCKETS
    ]) {
      assert.equal(shouldUseDesktopCompanionGenerate({ ...open, route }), false, String(route));
    }
    for (const gate of ['generateEnabled', 'generateLayerOpen', 'hasGenerateFn']) {
      assert.equal(
        shouldUseDesktopCompanionGenerate({ ...open, route: CONFIDE_ROUTE.FALLBACK, [gate]: false }),
        false,
        gate
      );
    }
  });

  it('generate is enabled only when ready, not focusing and allowed', () => {
    assert.equal(companionGenerateEnabled({ phase: 'ready' }, true), true);
    assert.equal(companionGenerateEnabled({ phase: 'ready' }, false), false);
    assert.equal(companionGenerateEnabled({ phase: 'ready', focusing: true }, true), false);
    assert.equal(companionGenerateEnabled({ phase: 'ready', focusing: 'false' }, true), false);
    for (const status of [null, undefined, {}, { phase: 'loading' }, { phase: 'constructor' }]) {
      assert.equal(companionGenerateEnabled(status, true), false, JSON.stringify(status));
    }
  });
});

describe('desktopCompanionUnloadSchedule edge guards', () => {
  function fakeTimers() {
    const timers = [];
    const cleared = [];
    return {
      timers,
      cleared,
      setTimer(fn, ms) {
        const id = { fn, ms };
        timers.push(id);
        return id;
      },
      clearTimer(id) {
        cleared.push(id);
      }
    };
  }

  it('non-finite or negative grace falls back to the product grace', () => {
    for (const graceMs of [NaN, Infinity, -Infinity, -1, 'abc', {}]) {
      const ft = fakeTimers();
      const s = createCompanionUnloadScheduler({ graceMs, setTimer: ft.setTimer, clearTimer: ft.clearTimer });
      s.schedule();
      assert.equal(ft.timers[0].ms, COMPANION_UNLOAD_GRACE_MS, String(graceMs));
    }
    const ft = fakeTimers();
    createCompanionUnloadScheduler({ graceMs: 0, setTimer: ft.setTimer }).schedule();
    assert.equal(ft.timers[0].ms, 0);
  });

  it('a synchronously firing timer does not leave the scheduler stuck as scheduled', () => {
    let unloads = 0;
    const s = createCompanionUnloadScheduler({
      graceMs: 0,
      unload: () => {
        unloads += 1;
      },
      setTimer: (fn) => {
        fn();
        return 1;
      }
    });
    s.schedule();
    assert.equal(unloads, 1);
    assert.equal(s.isScheduled(), false);
    s.schedule();
    assert.equal(unloads, 2);
  });

  it('synchronous throws and async rejections from unload are isolated', async () => {
    const ft = fakeTimers();
    const s = createCompanionUnloadScheduler({
      unload: () => {
        throw new Error('sync unload');
      },
      setTimer: ft.setTimer,
      clearTimer: ft.clearTimer
    });
    s.schedule();
    assert.doesNotThrow(() => ft.timers[0].fn());
    assert.equal(s.isScheduled(), false);
    await flush();

    const ft2 = fakeTimers();
    const s2 = createCompanionUnloadScheduler({
      unload: () => Promise.reject(new Error('async unload')),
      setTimer: ft2.setTimer
    });
    s2.schedule();
    ft2.timers[0].fn();
    await flush();
    assert.equal(s2.isScheduled(), false);
  });

  it('duplicate schedule is a no-op, cancel is idempotent, reschedule works after cancel', () => {
    const ft = fakeTimers();
    let unloads = 0;
    const s = createCompanionUnloadScheduler({
      unload: () => {
        unloads += 1;
      },
      setTimer: ft.setTimer,
      clearTimer: ft.clearTimer
    });
    s.cancel();
    assert.equal(ft.cleared.length, 0);
    s.schedule();
    s.schedule();
    s.schedule();
    assert.equal(ft.timers.length, 1);
    s.cancel();
    s.cancel();
    assert.equal(ft.cleared.length, 1);
    assert.equal(s.isScheduled(), false);
    s.schedule();
    assert.equal(ft.timers.length, 2);
    ft.timers[1].fn();
    assert.equal(unloads, 1);
  });

  it('binding without scheduler or visibility bridge returns a no-op disposer', () => {
    assert.equal(typeof bindDesktopCompanionShellUnload(null, null), 'function');
    assert.doesNotThrow(() => bindDesktopCompanionShellUnload({}, {})());
    assert.doesNotThrow(() => bindDesktopCompanionShellUnload(null, { onShellVisibility: 'nope' })());
  });

  it('live visibility events win over a stale async snapshot; dispose ignores later events', async () => {
    const events = [];
    const listeners = [];
    let resolveSnap;
    const shell = {
      onShellVisibility: (cb) => {
        listeners.push(cb);
        return () => events.push('unsub');
      },
      getShellVisibility: () => new Promise((resolve) => {
        resolveSnap = resolve;
      })
    };
    const scheduler = {
      schedule: () => events.push('schedule'),
      cancel: () => events.push('cancel')
    };
    const dispose = bindDesktopCompanionShellUnload(scheduler, shell);
    listeners[0]({ hidden: false });
    resolveSnap({ hidden: true });
    await flush();
    assert.deepEqual(events, ['cancel']);
    listeners[0](null);
    listeners[0]({ hidden: 'yes' });
    assert.deepEqual(events, ['cancel']);
    dispose();
    listeners[0]({ hidden: true });
    assert.deepEqual(events, ['cancel', 'unsub']);
  });

  it('a rejected visibility snapshot is swallowed', async () => {
    const events = [];
    const shell = {
      onShellVisibility: () => () => {},
      getShellVisibility: () => Promise.reject(new Error('ipc down'))
    };
    bindDesktopCompanionShellUnload(
      { schedule: () => events.push('schedule'), cancel: () => events.push('cancel') },
      shell
    );
    await flush();
    assert.deepEqual(events, []);
  });

  it('dispose before the snapshot resolves prevents the snapshot from acting', async () => {
    const events = [];
    let resolveSnap;
    const shell = {
      onShellVisibility: () => () => {},
      getShellVisibility: () => new Promise((resolve) => {
        resolveSnap = resolve;
      })
    };
    const dispose = bindDesktopCompanionShellUnload(
      { schedule: () => events.push('schedule'), cancel: () => events.push('cancel') },
      shell
    );
    dispose();
    resolveSnap({ hidden: true });
    await flush();
    assert.deepEqual(events, []);
  });
});
