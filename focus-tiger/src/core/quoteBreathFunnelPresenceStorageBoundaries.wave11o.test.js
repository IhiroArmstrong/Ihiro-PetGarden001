/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave 11-O — storage / lifecycle boundary regressions for:
 * dailyZenQuote, stableBreathCompanionPrefs, monetizationIntentFunnel,
 * sessionPresenceSummary, presence-field/presenceFieldSession.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveDailyZenQuote,
  noteDailyZenQuoteOpened,
  hasOpenedInsightSparkToday,
  downloadCanvasPng
} from './dailyZenQuote.js';
import {
  resolveHighlightBreathMinutes,
  readStoredCompanionModePreference,
  onBreathSessionBeginStablePrefs,
  onCompanionSessionBeginStablePrefs,
  rejectStableBreathNotQuite
} from './stableBreathCompanionPrefs.js';
import {
  MONETIZATION_FUNNEL_STORAGE_KEY,
  MonetizationFunnelStore,
  normalizeMonetizationFunnelState,
  readMonetizationFunnelState
} from './monetizationIntentFunnel.js';
import {
  SESSION_PRESENCE_RING_STORAGE_KEY,
  SESSION_PRESENCE_RING_MAX,
  SessionPresenceCollector,
  appendSessionPresenceSummary,
  readSessionPresenceRing,
  buildSessionPresenceSummary
} from './sessionPresenceSummary.js';
import { PresenceFieldSession } from '../effects/presence-field/presenceFieldSession.js';
import { STORAGE_KEY as PRESENCE_FIELD_KEY } from '../effects/presence-field/presenceFieldStore.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem(k) {
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      data.set(k, String(v));
    },
    removeItem(k) {
      data.delete(k);
    }
  };
}

function throwingStorage() {
  const boom = (name) => () => {
    const e = new Error(name);
    e.name = name;
    throw e;
  };
  return {
    getItem: boom('SecurityError'),
    setItem: boom('QuotaExceededError'),
    removeItem: boom('SecurityError')
  };
}

function quotaStorage() {
  const inner = memoryStorage();
  return {
    getItem: (k) => inner.getItem(k),
    removeItem: (k) => inner.removeItem(k),
    setItem() {
      const e = new Error('quota');
      e.name = 'QuotaExceededError';
      throw e;
    }
  };
}

function withThrowingLocalStorage(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const e = new Error('The operation is insecure.');
      e.name = 'SecurityError';
      throw e;
    }
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

describe('Wave 11-O dailyZenQuote storage boundaries', () => {
  it('localStorage getter SecurityError degrades without throwing', () => {
    withThrowingLocalStorage(() => {
      const r = resolveDailyZenQuote({ date: new Date(2026, 11, 18) });
      assert.equal(typeof r.key, 'string');
      assert.equal(noteDailyZenQuoteOpened({ date: new Date(2026, 11, 18) }).opened, true);
      assert.equal(hasOpenedInsightSparkToday({ date: new Date(2026, 11, 18) }), false);
    });
  });

  it('throwing / quota storage and corrupt or array JSON do not throw', () => {
    const date = new Date(2026, 11, 18);
    assert.equal(typeof resolveDailyZenQuote({ date, storage: throwingStorage() }).key, 'string');
    assert.equal(typeof resolveDailyZenQuote({ date, storage: quotaStorage() }).key, 'string');
    for (const raw of ['{bad', '[]', 'null', '"str"', '42']) {
      const s = memoryStorage({ 'focus-tiger.daily-zen-quote-pool-v2.v1': raw });
      assert.equal(typeof resolveDailyZenQuote({ date, storage: s }).key, 'string');
    }
  });

  it('downloadCanvasPng revokes the object URL on the normal path', async () => {
    let revoked = 0;
    const ok = await downloadCanvasPng({ toBlob: (cb) => cb({}) }, 'x.png', {
      createElement: () => ({ click() {} }),
      createObjectURL: () => 'blob:x',
      revokeObjectURL: () => {
        revoked += 1;
      }
    });
    assert.equal(ok, true);
    assert.equal(revoked, 1);
  });
});

describe('Wave 11-O stableBreathCompanionPrefs storage boundaries', () => {
  it('localStorage getter SecurityError degrades without throwing', () => {
    withThrowingLocalStorage(() => {
      assert.equal(typeof resolveHighlightBreathMinutes(undefined), 'number');
      assert.equal(typeof readStoredCompanionModePreference(undefined), 'string');
    });
  });

  it('throwing storage degrades on read and write paths', () => {
    const bad = throwingStorage();
    assert.equal(typeof resolveHighlightBreathMinutes(bad), 'number');
    assert.equal(readStoredCompanionModePreference(bad), 'stay');
    assert.doesNotThrow(() => onBreathSessionBeginStablePrefs({ minutes: 3, storage: bad }));
    assert.doesNotThrow(() => onCompanionSessionBeginStablePrefs({ mode: 'stay', storage: bad }));
    assert.doesNotThrow(() => rejectStableBreathNotQuite(bad));
  });
});

describe('Wave 11-O monetizationIntentFunnel boundaries', () => {
  it('keeps pro and companion-addon track dimensions on record', () => {
    const s = memoryStorage();
    const store = new MonetizationFunnelStore({ storage: s, track: () => {} });
    store.checkoutComplete('pro');
    store.supportCta('companion-addon');
    store.checkoutStart('tea');
    const state = readMonetizationFunnelState(s);
    assert.equal(state.counts['checkout_complete:pro'], 1);
    assert.equal(state.counts['support_cta:companion-addon'], 1);
    assert.equal(state.counts['checkout_start:tea'], 1);
    assert.deepEqual(
      state.events.map((e) => e.track),
      ['pro', 'companion-addon', 'tea']
    );
  });

  it('normalize keeps pro / companion-addon tracks and drops unknown tracks', () => {
    const n = normalizeMonetizationFunnelState({
      counts: {},
      events: [
        { at: 'a', name: 'checkout_complete', track: 'pro' },
        { at: 'b', name: 'support_cta', track: 'companion-addon' },
        { at: 'c', name: 'support_cta', track: 'membership' },
        { at: 'd', name: 'support_cta', track: 'bogus' },
        { at: 'e', name: 'support_cta', track: '__proto__' }
      ]
    });
    assert.deepEqual(
      n.events.map((e) => e.track),
      ['pro', 'companion-addon', 'membership', null, null]
    );
  });

  it('corrupt JSON, array state and __proto__ counts do not pollute or throw', () => {
    for (const raw of ['{bad', '[]', 'null', '"x"']) {
      const s = memoryStorage({ [MONETIZATION_FUNNEL_STORAGE_KEY]: raw });
      assert.deepEqual(readMonetizationFunnelState(s), { counts: {}, events: [] });
    }
    const s = memoryStorage({
      [MONETIZATION_FUNNEL_STORAGE_KEY]:
        '{"counts":{"__proto__":5,"constructor":2,"support_open":1},"events":{}}'
    });
    const state = readMonetizationFunnelState(s);
    assert.equal(Object.getPrototypeOf(state.counts), Object.prototype);
    assert.equal({}.polluted, undefined);
    assert.equal(state.counts.support_open, 1);
    assert.deepEqual(state.events, []);
  });

  it('throwing storage and localStorage getter SecurityError do not break record', () => {
    const store = new MonetizationFunnelStore({ storage: throwingStorage(), track: () => {} });
    assert.doesNotThrow(() => store.supportOpen());
    const q = new MonetizationFunnelStore({ storage: quotaStorage(), track: () => {} });
    assert.doesNotThrow(() => q.checkoutStart('pro'));
    withThrowingLocalStorage(() => {
      const d = new MonetizationFunnelStore({ track: () => {} });
      assert.doesNotThrow(() => d.supportOpen());
    });
  });
});

describe('Wave 11-O sessionPresenceSummary boundaries', () => {
  it('corrupt ring JSON / non-array ring reads as empty and append recovers', () => {
    for (const raw of ['{bad', '{"a":1}', 'null', '7']) {
      const s = memoryStorage({ [SESSION_PRESENCE_RING_STORAGE_KEY]: raw });
      assert.deepEqual(readSessionPresenceRing(s), []);
      appendSessionPresenceSummary({ x: 1 }, s);
      assert.deepEqual(readSessionPresenceRing(s), [{ x: 1 }]);
    }
  });

  it('ring is capped and throwing / quota storage never throws', () => {
    const s = memoryStorage();
    for (let i = 0; i < SESSION_PRESENCE_RING_MAX + 5; i += 1) {
      appendSessionPresenceSummary({ i }, s);
    }
    const rows = readSessionPresenceRing(s);
    assert.equal(rows.length, SESSION_PRESENCE_RING_MAX);
    assert.equal(rows[rows.length - 1].i, SESSION_PRESENCE_RING_MAX + 4);
    assert.deepEqual(readSessionPresenceRing(throwingStorage()), []);
    assert.doesNotThrow(() => appendSessionPresenceSummary({ a: 1 }, throwingStorage()));
    assert.doesNotThrow(() => appendSessionPresenceSummary({ a: 1 }, quotaStorage()));
    withThrowingLocalStorage(() => {
      const c = new SessionPresenceCollector({ log: () => {} });
      c.begin();
      assert.doesNotThrow(() =>
        c.finalize({ companionMode: 'stay', plannedMinutes: 5, actualSeconds: 90, endedEarly: false, durationMode: 'fixed' })
      );
    });
  });

  it('non-finite inputs are clamped in the summary', () => {
    const sum = buildSessionPresenceSummary({
      companionMode: 'weird',
      plannedMinutes: 5,
      actualSeconds: NaN,
      leaveDurationsSeconds: [NaN, Infinity, -3, 30],
      pauseCount: NaN,
      extended: 0,
      endedEarly: 0,
      durationMode: 'fixed'
    });
    assert.equal(sum.companionMode, 'stay');
    assert.equal(sum.actualSeconds, 0);
    assert.equal(sum.leaveCount, 1);
    assert.equal(sum.pauseCount, 0);
  });
});

describe('Wave 11-O presenceFieldSession boundaries', () => {
  it('constructor survives localStorage getter SecurityError when storage omitted', () => {
    withThrowingLocalStorage(() => {
      let session;
      assert.doesNotThrow(() => {
        session = new PresenceFieldSession({});
      });
      assert.equal(session._storage, null);
      assert.equal(session._enabled, false);
      assert.doesNotThrow(() => session.destroy());
      assert.doesNotThrow(() => session.destroy());
    });
  });

  it('explicit storage null keeps previous fallback semantics; explicit storage is used', () => {
    const s = memoryStorage({ [PRESENCE_FIELD_KEY]: '1' });
    const a = new PresenceFieldSession({ storage: s });
    assert.equal(a._enabled, true);
    a.destroy();
    withThrowingLocalStorage(() => {
      assert.doesNotThrow(() => new PresenceFieldSession({ storage: null }).destroy());
    });
  });
});
