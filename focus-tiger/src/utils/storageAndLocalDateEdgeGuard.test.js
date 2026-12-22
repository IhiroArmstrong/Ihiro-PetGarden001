/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for src/utils/Storage.js and src/utils/localDate.js.
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { getStorage, setStorage } from './Storage.js';
import { getLocalDateKey } from './localDate.js';

const hadLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installStorage(impl) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: impl });
}

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); }
  };
}

afterEach(() => {
  if (hadLocalStorage) Object.defineProperty(globalThis, 'localStorage', hadLocalStorage);
  else delete globalThis.localStorage;
});

describe('Storage edge guards', () => {
  it('round-trips JSON values including falsy ones', () => {
    installStorage(memoryStorage());
    for (const v of [0, false, '', [], {}, { a: [1, 'b'] }, 'text', 3.5]) {
      assert.equal(setStorage('k', v), true);
      assert.deepEqual(getStorage('k', 'fb'), v);
    }
    setStorage('n', null);
    assert.equal(getStorage('n', 'fb'), null, 'stored null is returned as null, not fallback');
  });

  it('returns fallback for missing keys and null/undefined keys read', () => {
    installStorage(memoryStorage());
    assert.equal(getStorage('missing', 'fb'), 'fb');
    assert.equal(getStorage(null, 'fb'), 'fb');
    assert.equal(getStorage(undefined, 'fb'), 'fb');
  });

  it('returns fallback for corrupt, truncated, or non-JSON stored strings', () => {
    const mem = memoryStorage();
    installStorage(mem);
    for (const raw of ['{oops', '{"a":', '[1,2', 'undefined', 'NaN', '', '   ', '"unterminated']) {
      mem.map.set('bad', raw);
      assert.equal(getStorage('bad', 'fb'), 'fb', JSON.stringify(raw));
    }
  });

  it('reports false instead of throwing when the value cannot be serialized', () => {
    installStorage(memoryStorage());
    const cyc = {};
    cyc.self = cyc;
    assert.equal(setStorage('c', cyc), false);
    assert.equal(setStorage('b', 1n), false);
    assert.equal(getStorage('c', 'fb'), 'fb');
  });

  it('writing undefined reports success but reads back as fallback (documented JSON behavior)', () => {
    const mem = memoryStorage();
    installStorage(mem);
    assert.equal(setStorage('u', undefined), true);
    assert.equal(mem.map.get('u'), 'undefined');
    assert.equal(getStorage('u', 'fb'), 'fb');
  });

  it('does not pollute Object.prototype via __proto__ keys', () => {
    installStorage(memoryStorage());
    assert.equal(setStorage('p', JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}')), true);
    const read = getStorage('p', null);
    assert.equal(typeof read, 'object');
    assert.equal({}.polluted, undefined);
    assert.equal({}.x, undefined);
  });

  it('survives getItem/setItem throwing QuotaExceededError or SecurityError', () => {
    installStorage({
      getItem() { throw new DOMException('denied', 'SecurityError'); },
      setItem() { throw new DOMException('full', 'QuotaExceededError'); }
    });
    assert.equal(getStorage('k', 'fb'), 'fb');
    assert.equal(setStorage('k', { a: 1 }), false);
  });

  it('survives a localStorage getter that itself throws SecurityError', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('denied', 'SecurityError'); }
    });
    assert.equal(getStorage('k', 'fb'), 'fb');
    assert.equal(setStorage('k', 1), false);
  });

  it('falls back silently when localStorage is absent or lacks methods', () => {
    delete globalThis.localStorage;
    assert.equal(getStorage('k', 'fb'), 'fb');
    assert.equal(setStorage('k', 1), false);
    installStorage(undefined);
    assert.equal(getStorage('k', 'fb'), 'fb');
    assert.equal(setStorage('k', 1), false);
    installStorage({});
    assert.equal(getStorage('k', 'fb'), 'fb');
    assert.equal(setStorage('k', 1), false);
  });

  it('coerces non-string keys the same way localStorage does', () => {
    const mem = memoryStorage();
    installStorage(mem);
    assert.equal(setStorage(42, 'v'), true);
    assert.equal(getStorage('42', 'fb'), 'v');
  });
});

describe('localDate edge guards', () => {
  const withTz = (tz, fn) => {
    const prev = process.env.TZ;
    process.env.TZ = tz;
    try { fn(); } finally {
      if (prev === undefined) delete process.env.TZ; else process.env.TZ = prev;
    }
  };

  it('formats local calendar days across midnight, leap day, month and year ends', () => {
    for (const tz of ['Asia/Shanghai', 'Asia/Tokyo', 'America/New_York', 'America/Los_Angeles', 'UTC', 'Pacific/Kiritimati']) {
      withTz(tz, () => {
        assert.equal(getLocalDateKey(new Date(2026, 5, 10, 23, 59, 59, 999)), '2026-06-10', tz);
        assert.equal(getLocalDateKey(new Date(2026, 5, 11, 0, 0, 0, 0)), '2026-06-11', tz);
        assert.equal(getLocalDateKey(new Date(2024, 1, 29, 12)), '2024-02-29', tz);
        assert.equal(getLocalDateKey(new Date(2024, 2, 1, 0)), '2024-03-01', tz);
        assert.equal(getLocalDateKey(new Date(2025, 1, 28, 23, 59)), '2025-02-28', tz);
        assert.equal(getLocalDateKey(new Date(2025, 2, 1, 0, 0)), '2025-03-01', tz);
        assert.equal(getLocalDateKey(new Date(2026, 0, 31, 23)), '2026-01-31', tz);
        assert.equal(getLocalDateKey(new Date(2026, 1, 1, 0)), '2026-02-01', tz);
        assert.equal(getLocalDateKey(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31', tz);
        assert.equal(getLocalDateKey(new Date(2027, 0, 1, 0, 0, 0)), '2027-01-01', tz);
        assert.equal(getLocalDateKey(new Date(2026, 3, 5, 12).getTime()), '2026-04-05', tz);
      });
    }
  });

  it('uses the local day, not the UTC day, near midnight in negative offsets', () => {
    withTz('America/Los_Angeles', () => {
      // 2026-07-02T03:30Z is still 2026-07-01 20:30 in Los Angeles.
      assert.equal(getLocalDateKey(new Date('2026-07-02T03:30:00Z')), '2026-07-01');
    });
    withTz('Asia/Tokyo', () => {
      // 2026-07-01T16:30Z is already 2026-07-02 01:30 in Tokyo.
      assert.equal(getLocalDateKey(new Date('2026-07-01T16:30:00Z')), '2026-07-02');
    });
  });

  it('falls back to the current local day for invalid inputs instead of NaN keys or throwing', () => {
    const today = () => getLocalDateKey(new Date());
    for (const bad of [new Date('bad'), 'garbage', '2026-13-45x', {}, [], NaN, Infinity, '']) {
      const out = getLocalDateKey(bad);
      assert.match(out, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(out, today());
    }
    assert.equal(getLocalDateKey(null), today());
    assert.equal(getLocalDateKey(undefined), today());
    assert.equal(getLocalDateKey(), today());
  });

  it('treats numeric 0 / booleans as epoch milliseconds (1970-01-01 local), callers pass Date', () => {
    withTz('Asia/Shanghai', () => {
      assert.equal(getLocalDateKey(0), '1970-01-01');
    });
  });

  it('parses date-only ISO strings as UTC midnight (JS semantics) — callers pass Date/epoch', () => {
    withTz('America/New_York', () => {
      assert.equal(getLocalDateKey('2024-02-29'), '2024-02-28');
    });
    withTz('Asia/Tokyo', () => {
      assert.equal(getLocalDateKey('2024-02-29'), '2024-02-29');
    });
    withTz('America/New_York', () => {
      assert.equal(getLocalDateKey('2024-02-29T12:00:00'), '2024-02-29');
    });
  });
});
