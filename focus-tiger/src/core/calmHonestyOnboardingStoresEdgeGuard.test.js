/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards for CalmActionArriveStore, CalmActionRecoverStore,
// CalmActionReflectStore, CalmActionTransitionStore, HonestyBridgeStore,
// OnboardingHintsStore. Fully offline, in-memory storage only.

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { CalmActionArriveStore } from './CalmActionArriveStore.js';
import { CalmActionRecoverStore } from './CalmActionRecoverStore.js';
import { CalmActionReflectStore } from './CalmActionReflectStore.js';
import { CalmActionTransitionStore } from './CalmActionTransitionStore.js';
import {
  HonestyBridgeStore,
  HONESTY_BRIDGE_STORAGE_KEY
} from './HonestyBridgeStore.js';
import {
  HINT_IDS,
  HINTS_SEEN_STORAGE_KEY,
  TOUCH_FIRST_TOAST_PREFIX,
  consumeTouchFirstToast,
  createHintsSeenStore,
  normalizeHintsSeen,
  normalizeTouchFirstToasts
} from './OnboardingHintsStore.js';

const RealDate = Date;

/** Freeze the global clock at a local wall-clock time. */
function freezeClock(y, m, d, hh = 12, mm = 0) {
  let current = new RealDate(y, m - 1, d, hh, mm).getTime();
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(current);
    }
    static now() {
      return current;
    }
  };
  return (ny, nm, nd, nhh = 12, nmm = 0) => {
    current = new RealDate(ny, nm - 1, nd, nhh, nmm).getTime();
  };
}

const originalLocalStorage = Object.getOwnPropertyDescriptor(
  globalThis,
  'localStorage'
);

afterEach(() => {
  globalThis.Date = RealDate;
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
  } else {
    delete globalThis.localStorage;
  }
});

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    }
  };
}

function quotaStorage() {
  const s = memoryStorage();
  return {
    ...s,
    setItem: () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    }
  };
}

function throwingStorage() {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('SecurityError');
    }
  };
}

function isQuote(entry, prefix) {
  return Boolean(
    entry &&
      typeof entry.id === 'string' &&
      entry.id.startsWith(prefix) &&
      typeof entry.text === 'string' &&
      entry.text.length > 0
  );
}

function localKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// ---------------------------------------------------------------------------
describe('CalmActionArriveStore edges (in-memory, no persistence)', () => {
  it('stays null before arm, after disarm, and after markShown until re-armed', () => {
    const s = new CalmActionArriveStore();
    assert.equal(s.resolveQuote('en'), null);
    s.markShown();
    assert.equal(s.resolveQuote('en'), null);
    s.arm();
    const q = s.resolveQuote('en');
    assert.ok(isQuote(q, 'CAW-A'));
    s.disarm();
    assert.equal(s.resolveQuote('en'), null);
    s.arm();
    assert.equal(s.resolveQuote('en')?.id, q.id);
  });

  it('repeated arm / resolve is idempotent within the same day', () => {
    const s = new CalmActionArriveStore();
    s.arm();
    const first = s.resolveQuote('en');
    for (let i = 0; i < 5; i += 1) {
      s.arm();
      assert.equal(s.resolveQuote('en')?.id, first.id);
      assert.equal(s.resolveQuote('ja')?.id, first.id);
    }
  });

  it('falls back to en text for unknown / non-string locales without throwing', () => {
    const s = new CalmActionArriveStore();
    s.arm();
    const en = s.resolveQuote('en');
    for (const locale of ['xx', undefined, null, 5, {}, '__proto__', 'constructor']) {
      const q = s.resolveQuote(locale);
      assert.equal(q?.id, en.id);
      assert.equal(q?.text, en.text);
    }
    assert.equal(s.resolveQuote('ja')?.id, en.id);
  });

  it('re-locks on local day rollover and pads single-digit month/day', () => {
    const setClock = freezeClock(2026, 1, 5, 23, 59);
    const s = new CalmActionArriveStore();
    s.arm();
    assert.ok(isQuote(s.resolveQuote('en'), 'CAW-A'));
    assert.equal(s._lockedDay, '2026-01-05');
    setClock(2026, 1, 6, 0, 1);
    s.arm();
    assert.ok(isQuote(s.resolveQuote('en'), 'CAW-A'));
    assert.equal(s._lockedDay, '2026-01-06');
  });

  it('markShown blocks only the current flow; disarm resets the shown flag', () => {
    const s = new CalmActionArriveStore();
    s.arm();
    s.resolveQuote('en');
    s.markShown();
    s.markShown();
    assert.equal(s.resolveQuote('en'), null);
    s.disarm();
    s.disarm();
    s.arm();
    assert.ok(s.resolveQuote('en'));
  });
});

// ---------------------------------------------------------------------------
describe('CalmActionRecoverStore edges (in-memory, no persistence)', () => {
  it('locks one id per session across locales and repeated resolves', () => {
    const s = new CalmActionRecoverStore();
    const first = s.resolveQuote('en');
    assert.ok(isQuote(first, 'CAW-R'));
    for (let i = 0; i < 5; i += 1) {
      assert.equal(s.resolveQuote('en')?.id, first.id);
    }
    assert.equal(s.resolveQuote('ja')?.id, first.id);
  });

  it('repeated resetSession advances the epoch and keeps returning a valid quote', () => {
    const s = new CalmActionRecoverStore();
    const ids = new Set();
    for (let i = 0; i < 12; i += 1) {
      s.resetSession();
      s.resetSession();
      const q = s.resolveQuote('en');
      assert.ok(isQuote(q, 'CAW-R'));
      ids.add(q.id);
      assert.equal(s.resolveQuote('en')?.id, q.id);
    }
    assert.ok(ids.size >= 2);
  });

  it('tolerates unknown / non-string locales', () => {
    const s = new CalmActionRecoverStore();
    const en = s.resolveQuote('en');
    for (const locale of ['xx', null, 7, {}, '__proto__']) {
      assert.equal(s.resolveQuote(locale)?.text, en.text);
    }
  });
});

// ---------------------------------------------------------------------------
describe('CalmActionReflectStore edges (in-memory, no persistence)', () => {
  it('locks one id per day and re-locks after local midnight / year rollover', () => {
    const setClock = freezeClock(2026, 12, 31, 23, 30);
    const s = new CalmActionReflectStore();
    const first = s.resolveQuote('en');
    assert.ok(isQuote(first, 'CAW-L'));
    assert.equal(s._lockedDay, '2026-12-31');
    assert.equal(s.resolveQuote('ja')?.id, first.id);
    setClock(2027, 1, 1, 0, 5);
    assert.ok(isQuote(s.resolveQuote('en'), 'CAW-L'));
    assert.equal(s._lockedDay, '2027-01-01');
  });

  it('tolerates unknown / non-string locales', () => {
    const s = new CalmActionReflectStore();
    const en = s.resolveQuote('en');
    for (const locale of ['xx', null, 7, {}, 'constructor']) {
      assert.equal(s.resolveQuote(locale)?.text, en.text);
    }
  });
});

// ---------------------------------------------------------------------------
describe('CalmActionTransitionStore edges (in-memory, no persistence)', () => {
  it('never repeats the previous id across many triggers and locales', () => {
    const s = new CalmActionTransitionStore();
    let prev = null;
    for (let i = 0; i < 40; i += 1) {
      const q = s.resolveQuote(i % 2 ? 'ja' : 'en');
      assert.ok(isQuote(q, 'CAW-T'));
      if (prev) assert.notEqual(q.id, prev);
      prev = q.id;
    }
    assert.equal(s._triggerOrdinal, 40);
  });

  it('tolerates unknown / non-string locales', () => {
    const s = new CalmActionTransitionStore();
    for (const locale of ['xx', null, 7, {}, '__proto__', undefined]) {
      assert.ok(isQuote(s.resolveQuote(locale), 'CAW-T'));
    }
  });
});

// ---------------------------------------------------------------------------
describe('HonestyBridgeStore edges', () => {
  const today = () => new RealDate(2026, 11, 22, 10);
  const todayKey = localKey(today());

  it('falls back to memory state on corrupt or non-object JSON', () => {
    for (const raw of ['{bad', '', 'null', '[]', '"x"', '42', 'true']) {
      const storage = memoryStorage({ [HONESTY_BRIDGE_STORAGE_KEY]: raw });
      const s = new HonestyBridgeStore({ storage, now: today });
      assert.equal(s.hasShownToday(), false, raw);
      s.markShown();
      assert.equal(s.hasShownToday(), true, raw);
    }
  });

  it('ignores wrong field types and prototype-key payloads', () => {
    const payloads = [
      '{"dateKey":1,"shown":true}',
      '{"dateKey":"' + todayKey + '","shown":"true"}',
      '{"dateKey":"' + todayKey + '","shown":1}',
      '{"dateKey":null,"shown":true}',
      '{"__proto__":{"dateKey":"x","shown":true}}',
      '{"constructor":{"shown":true}}'
    ];
    for (const raw of payloads) {
      const storage = memoryStorage({ [HONESTY_BRIDGE_STORAGE_KEY]: raw });
      const s = new HonestyBridgeStore({ storage, now: today });
      assert.equal(s.hasShownToday(), false, raw);
    }
    assert.equal(Object.prototype.shown, undefined);
  });

  it('treats malformed / prototype-like date keys as another day and resets', () => {
    for (const key of ['__proto__', 'constructor', '2026-13-40', 'NaN-NaN-NaN', '']) {
      const storage = memoryStorage({
        [HONESTY_BRIDGE_STORAGE_KEY]: JSON.stringify({ dateKey: key, shown: true })
      });
      const s = new HonestyBridgeStore({ storage, now: today });
      assert.equal(s.hasShownToday(), false, key);
      assert.deepEqual(
        JSON.parse(storage.getItem(HONESTY_BRIDGE_STORAGE_KEY)),
        { dateKey: todayKey, shown: false }
      );
    }
  });

  it('survives getItem throwing and keeps runtime state', () => {
    const s = new HonestyBridgeStore({ storage: throwingStorage(), now: today });
    assert.equal(s.hasShownToday(), false);
    s.markShown();
    assert.equal(s.hasShownToday(), true);
  });

  it('quota failure on setItem does not throw and preserves runtime state', () => {
    const s = new HonestyBridgeStore({ storage: quotaStorage(), now: today });
    assert.doesNotThrow(() => s.markShown());
    assert.equal(s.hasShownToday(), true);
    s.markShown();
    assert.equal(s.hasShownToday(), true);
  });

  it('works without storage (null) and resets on the next local day', () => {
    let day = today();
    const s = new HonestyBridgeStore({ storage: null, now: () => day });
    s.markShown();
    assert.equal(s.hasShownToday(), true);
    day = new RealDate(2026, 11, 23, 8);
    assert.equal(s.hasShownToday(), false);
  });

  it('persisted shown flag is read by a fresh instance on the same day', () => {
    const storage = memoryStorage();
    new HonestyBridgeStore({ storage, now: today }).markShown();
    const fresh = new HonestyBridgeStore({ storage, now: today });
    assert.equal(fresh.hasShownToday(), true);
    const nextDay = new HonestyBridgeStore({
      storage,
      now: () => new RealDate(2026, 11, 23, 8)
    });
    assert.equal(nextDay.hasShownToday(), false);
  });

  it('falls back to real clock when now() returns an invalid date', () => {
    const s = new HonestyBridgeStore({
      storage: memoryStorage(),
      now: () => new RealDate(NaN)
    });
    assert.equal(s.hasShownToday(), false);
    s.markShown();
    assert.equal(s.hasShownToday(), true);
  });

  it('default storage: localStorage getter throwing is tolerated', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    const s = new HonestyBridgeStore({ now: today });
    assert.equal(s.hasShownToday(), false);
    s.markShown();
    assert.equal(s.hasShownToday(), true);
  });
});

// ---------------------------------------------------------------------------
describe('OnboardingHintsStore edges', () => {
  const hint = HINT_IDS[0];

  function memStore(initial = {}) {
    let saved = initial;
    const store = createHintsSeenStore(
      () => saved,
      (v) => {
        saved = v;
      }
    );
    return { store, saved: () => saved };
  }

  it('normalize helpers return {} for null, primitives and arrays', () => {
    for (const raw of [null, undefined, 5, 'str', true, []]) {
      assert.deepEqual(normalizeHintsSeen(raw), {});
      assert.deepEqual(normalizeTouchFirstToasts(raw), {});
    }
  });

  it('normalizeHintsSeen drops malformed ack values and keeps resting', () => {
    const n = normalizeHintsSeen({
      [hint]: 'DONE',
      [HINT_IDS[1]]: 1,
      [HINT_IDS[2]]: 'resting',
      [HINT_IDS[3]]: null
    });
    assert.equal(n[hint], undefined);
    assert.equal(n[HINT_IDS[1]], undefined);
    assert.equal(n[HINT_IDS[2]], 'resting');
    assert.equal(n[HINT_IDS[3]], undefined);
  });

  it('prototype-like toast control ids are stored as own keys without pollution', () => {
    const raw = JSON.parse(
      '{"touchFirstToast:__proto__": true, "touchFirstToast:constructor": "done", "touchFirstToast:toString": 1, "__proto__": {"polluted": true}}'
    );
    const t = normalizeTouchFirstToasts(raw);
    assert.equal(Object.getPrototypeOf(t), Object.prototype);
    assert.deepEqual(Object.keys(t).sort(), [
      TOUCH_FIRST_TOAST_PREFIX + '__proto__',
      TOUCH_FIRST_TOAST_PREFIX + 'constructor',
      TOUCH_FIRST_TOAST_PREFIX + 'toString'
    ]);
    const { store } = memStore(raw);
    assert.equal(store.hasTouchFirstToast('__proto__'), true);
    assert.equal(store.consumeTouchFirstToast('__proto__'), false);
    assert.equal(store.hasTouchFirstToast('constructor'), true);
    assert.equal(store.consumeTouchFirstToast('toString'), false);
    assert.equal(store.consumeTouchFirstToast('prototype'), true);
    assert.equal(store.hasTouchFirstToast('prototype'), true);
    assert.equal({}.polluted, undefined);
  });

  it('prototype-like hint ids are rejected by marks and read as unseen', () => {
    const { store } = memStore({});
    for (const id of ['__proto__', 'constructor', 'toString', undefined, null, 1]) {
      assert.equal(store.markSeen(id), false);
      assert.equal(store.markPeeked(id), false);
      assert.equal(store.markResting(id), false);
      assert.equal(store.isSeen(id), false);
      assert.equal(store.getAck(id), null);
    }
    assert.deepEqual(store.getAll(), {});
  });

  it('non-object read results start from an empty state', () => {
    for (const v of [null, 5, 'str', [], true]) {
      const store = createHintsSeenStore(
        () => v,
        () => {}
      );
      assert.deepEqual(store.getAll(), {});
      assert.equal(store.markSeen(hint), true);
    }
  });

  it('state transitions: peeked -> resting -> done; done never downgrades', () => {
    const { store, saved } = memStore({});
    assert.equal(store.markPeeked(hint), true);
    assert.equal(store.markPeeked(hint), false);
    assert.equal(store.markResting(hint), true);
    assert.equal(store.markResting(hint), false);
    assert.equal(store.markPeeked(hint), false);
    assert.equal(store.isResting(hint), true);
    assert.equal(store.markSeen(hint), true);
    assert.equal(store.markSeen(hint), false);
    assert.equal(store.markResting(hint), false);
    assert.equal(store.markPeeked(hint), false);
    assert.equal(store.isDone(hint), true);
    assert.equal(saved()[hint], 'done');
  });

  it('touch toast ignores blank control ids', () => {
    const { store } = memStore({});
    for (const id of ['', '   ', null, undefined]) {
      assert.equal(store.consumeTouchFirstToast(id), false);
      assert.equal(store.hasTouchFirstToast(id), false);
    }
  });

  it('clear wipes hints and touch toasts together', () => {
    const { store, saved } = memStore({});
    store.markSeen(hint);
    store.consumeTouchFirstToast('fab');
    store.clear();
    assert.deepEqual(store.getAll(), {});
    assert.equal(store.hasTouchFirstToast('fab'), false);
    assert.deepEqual(saved(), {});
  });

  it('getAll returns a copy', () => {
    const { store } = memStore({});
    store.markSeen(hint);
    const all = store.getAll();
    all[hint] = 'peeked';
    assert.equal(store.isDone(hint), true);
  });

  it('default storage: corrupt JSON falls back to empty and persists later marks', () => {
    const writes = new Map();
    globalThis.localStorage = {
      getItem: (k) => (k === HINTS_SEEN_STORAGE_KEY ? '{bad json' : null),
      setItem: (k, v) => writes.set(k, v)
    };
    const store = createHintsSeenStore();
    assert.deepEqual(store.getAll(), {});
    assert.equal(store.markSeen(hint), true);
    assert.deepEqual(JSON.parse(writes.get(HINTS_SEEN_STORAGE_KEY)), {
      [hint]: 'done'
    });
  });

  it('default storage: quota failure on setItem keeps runtime state and does not throw', () => {
    globalThis.localStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    const store = createHintsSeenStore();
    assert.doesNotThrow(() => store.markSeen(hint));
    assert.equal(store.isSeen(hint), true);
    assert.equal(store.consumeTouchFirstToast('fab'), true);
    assert.equal(store.consumeTouchFirstToast('fab'), false);
    assert.doesNotThrow(() => consumeTouchFirstToast('other'));
  });

  it('default storage: localStorage getter throwing is tolerated on read and write', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    const store = createHintsSeenStore();
    assert.equal(store.markPeeked(hint), true);
    assert.equal(store.isPeeked(hint), true);
    assert.equal(consumeTouchFirstToast('fab'), true);
  });

  it('legacy boolean true migrates to done and is persisted on next write', () => {
    const { store, saved } = memStore({ [hint]: true });
    assert.equal(store.isDone(hint), true);
    store.consumeTouchFirstToast('fab');
    assert.equal(saved()[hint], 'done');
  });
});
