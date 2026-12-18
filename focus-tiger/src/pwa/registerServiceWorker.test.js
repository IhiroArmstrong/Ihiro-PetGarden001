/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { registerServiceWorker } from './registerServiceWorker.js';

describe('registerServiceWorker', () => {
  it('skips registration when not production', async () => {
    let calledWith = null;
    const result = await registerServiceWorker({
      isProd: false,
      register: async (url) => {
        calledWith = url;
        return { scope: '/' };
      }
    });
    assert.equal(result, null);
    assert.equal(calledWith, null);
  });

  it('skips when register is unavailable', async () => {
    const result = await registerServiceWorker({
      isProd: true,
      register: null
    });
    assert.equal(result, null);
  });

  it('skips registration inside the Electron shell even in production', async () => {
    let calledWith = null;
    const result = await registerServiceWorker({
      isProd: true,
      isDesktop: true,
      register: async (url) => {
        calledWith = url;
        return { scope: '/' };
      }
    });
    assert.equal(result, null);
    assert.equal(calledWith, null);
  });

  it('registers /sw.js in production', async () => {
    let calledWith = null;
    const result = await registerServiceWorker({
      isProd: true,
      register: async (url) => {
        calledWith = url;
        return { scope: '/' };
      }
    });
    assert.equal(calledWith, '/sw.js');
    assert.deepEqual(result, { scope: '/' });
  });

  it('swallows registration errors', async () => {
    const result = await registerServiceWorker({
      isProd: true,
      register: async () => {
        throw new Error('boom');
      }
    });
    assert.equal(result, null);
  });
});

describe('registerServiceWorker synchronous failures', () => {
  it('resolves null when register throws synchronously', async () => {
    const result = await registerServiceWorker({
      isProd: true,
      register: () => {
        throw new DOMException('denied', 'SecurityError');
      }
    });
    assert.equal(result, null);
  });

  it('resolves null when reading navigator.serviceWorker throws', async () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError');
      }
    });
    try {
      const result = await registerServiceWorker({ isProd: true });
      assert.equal(result, null);
    } finally {
      if (desc) Object.defineProperty(globalThis, 'navigator', desc);
      else delete globalThis.navigator;
    }
  });
});
