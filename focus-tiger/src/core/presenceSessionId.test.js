/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 10 — direct unit tests for
 * presenceSessionId.js (UJ-29 练习记录：Practice log / Journey log、在场信号、
 * Practice marks；N5).
 *
 * createPresenceSessionId / normalizePresenceSessionId link reflections.v1
 * bundles to presence-signals rows. Previously only reached indirectly via
 * the presence bridges and gates. Pure node:test, no DOM.
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  createPresenceSessionId,
  normalizePresenceSessionId
} from './presenceSessionId.js';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const FALLBACK_RE = /^psess-\d+-[0-9a-z]{1,9}$/;

const cryptoDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

function setCrypto(value) {
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true, writable: true });
}

afterEach(() => {
  if (cryptoDesc) Object.defineProperty(globalThis, 'crypto', cryptoDesc);
});

describe('createPresenceSessionId · crypto.randomUUID path', () => {
  it('returns a v4 UUID when crypto.randomUUID is available', () => {
    const id = createPresenceSessionId();
    assert.match(id, UUID_V4_RE);
  });

  it('returns distinct ids across calls', () => {
    const ids = new Set(Array.from({ length: 200 }, () => createPresenceSessionId()));
    assert.equal(ids.size, 200);
  });

  it('round-trips through normalizePresenceSessionId unchanged', () => {
    const id = createPresenceSessionId();
    assert.equal(normalizePresenceSessionId(id), id);
  });
});

describe('createPresenceSessionId · fallback path', () => {
  it('falls back to psess-<time>-<rand> when crypto is undefined', () => {
    setCrypto(undefined);
    const id = createPresenceSessionId();
    assert.match(id, FALLBACK_RE);
  });

  it('falls back when crypto exists but has no randomUUID function', () => {
    setCrypto({});
    assert.match(createPresenceSessionId(), FALLBACK_RE);
    setCrypto({ randomUUID: 'not-a-function' });
    assert.match(createPresenceSessionId(), FALLBACK_RE);
  });

  it('falls back when reading crypto.randomUUID throws', () => {
    setCrypto({
      get randomUUID() {
        throw new Error('blocked');
      }
    });
    assert.match(createPresenceSessionId(), FALLBACK_RE);
  });

  it('falls back when crypto.randomUUID() itself throws', () => {
    setCrypto({
      randomUUID() {
        throw new Error('denied');
      }
    });
    assert.match(createPresenceSessionId(), FALLBACK_RE);
  });

  it('fallback ids embed the current timestamp and normalize cleanly', () => {
    setCrypto(undefined);
    const before = Date.now();
    const id = createPresenceSessionId();
    const after = Date.now();
    const ts = Number(id.split('-')[1]);
    assert.ok(ts >= before && ts <= after, `${ts} not within [${before}, ${after}]`);
    assert.equal(normalizePresenceSessionId(id), id);
  });
});

describe('normalizePresenceSessionId', () => {
  it('returns trimmed strings', () => {
    assert.equal(normalizePresenceSessionId('abc'), 'abc');
    assert.equal(normalizePresenceSessionId('  x  '), 'x');
    assert.equal(normalizePresenceSessionId('\tpsess-1-a\n'), 'psess-1-a');
  });

  it('empty or whitespace-only strings become null', () => {
    for (const v of ['', '   ', '\t', '\n']) {
      assert.equal(normalizePresenceSessionId(v), null, JSON.stringify(v));
    }
  });

  it('non-string values become null', () => {
    for (const v of [null, undefined, 5, 0, true, {}, [], ['a'], Symbol('s')]) {
      assert.equal(normalizePresenceSessionId(v), null, String(typeof v));
    }
  });

  it('does not validate the id format (any non-empty string is kept)', () => {
    assert.equal(normalizePresenceSessionId('not-a-uuid'), 'not-a-uuid');
  });

  it('is idempotent', () => {
    const once = normalizePresenceSessionId('  psess-1-a ');
    assert.equal(normalizePresenceSessionId(once), once);
    assert.equal(normalizePresenceSessionId(null), null);
  });
});
