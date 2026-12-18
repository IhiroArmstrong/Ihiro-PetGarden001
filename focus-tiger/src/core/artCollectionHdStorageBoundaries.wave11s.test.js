/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-S regression: art HD IndexedDB cache boundaries.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cacheIssuedArtHd,
  createMemoryArtHdCache,
  openArtHdCache,
  readArtHd
} from './artCollectionHd.js';

const goodResponse = () => ({ ok: true, blob: async () => new Blob([new Uint8Array(16)]) });

describe('artCollectionHd cache boundaries (wave 11-S)', () => {
  it('resolves null when indexedDB.open throws synchronously (SecurityError)', async () => {
    const factory = {
      open() {
        throw new DOMException('denied', 'SecurityError');
      }
    };
    assert.equal(await openArtHdCache(factory), null);
  });

  it('resolves null when the getter for indexedDB throws', async () => {
    const factory = {};
    Object.defineProperty(factory, 'open', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      }
    });
    assert.equal(await openArtHdCache(factory), null);
  });

  it('resolves null when the open request is blocked, and closes a late connection', async () => {
    const req = {};
    const factory = { open: () => req };
    const pending = openArtHdCache(factory);
    req.onblocked();
    assert.equal(await pending, null);
    let closed = 0;
    req.result = { close: () => (closed += 1) };
    req.onsuccess();
    assert.equal(closed, 1);
  });

  it('reports unavailable instead of rejecting when reading the body fails', async () => {
    const cache = createMemoryArtHdCache();
    const result = await cacheIssuedArtHd({
      artId: 'a',
      receiptId: 'r',
      url: 'u',
      cache,
      fetchImpl: async () => ({
        ok: true,
        blob: async () => {
          throw new Error('stream');
        }
      })
    });
    assert.deepEqual(result, { ok: false, reason: 'unavailable' });
  });

  it('reports unavailable instead of rejecting when the cache write fails', async () => {
    const cache = {
      get: async () => null,
      put: async () => {
        throw new Error('quota');
      }
    };
    const result = await cacheIssuedArtHd({
      artId: 'a',
      receiptId: 'r',
      url: 'u',
      cache,
      fetchImpl: async () => goodResponse()
    });
    assert.deepEqual(result, { ok: false, reason: 'unavailable' });
    assert.equal(await readArtHd('a', cache).catch(() => 'rejected'), null);
  });

  it('reports unavailable instead of rejecting when resolveUrl throws', async () => {
    const cache = createMemoryArtHdCache();
    const result = await cacheIssuedArtHd({
      artId: 'a',
      receiptId: 'r',
      url: 'u',
      cache,
      resolveUrl: () => {
        throw new Error('bad');
      },
      fetchImpl: async () => goodResponse()
    });
    assert.deepEqual(result, { ok: false, reason: 'unavailable' });
  });

  it('default cache does not memoise a failed IndexedDB open', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    let opens = 0;
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: {
        open() {
          opens += 1;
          throw new DOMException('denied', 'SecurityError');
        }
      }
    });
    try {
      assert.equal(await readArtHd('a'), null);
      assert.equal(await readArtHd('a'), null);
      assert.equal(opens, 2);
    } finally {
      if (original) Object.defineProperty(globalThis, 'indexedDB', original);
      else delete globalThis.indexedDB;
    }
  });
});
