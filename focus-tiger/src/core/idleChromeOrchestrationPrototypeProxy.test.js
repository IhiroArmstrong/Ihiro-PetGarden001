/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-Y regression: prototype-chain keys must not resolve as secondary chrome proxies.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SECONDARY_PROXY_DISPATCH,
  resolveSecondaryChromeDispatch,
  dispatchSecondaryChromeProxy
} from './idleChromeOrchestration.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'];

describe('resolveSecondaryChromeDispatch prototype-chain keys', () => {
  for (const key of PROTO_KEYS) {
    it(`returns null for prototype key ${key}`, () => {
      assert.equal(resolveSecondaryChromeDispatch(key), null);
    });
  }

  it('dispatch of a prototype key returns unknown instead of throwing', () => {
    for (const key of PROTO_KEYS) {
      assert.equal(
        dispatchSecondaryChromeProxy(key, { handlers: {}, handlerStrict: true }),
        'unknown'
      );
    }
  });

  it('still resolves real static proxies', () => {
    for (const proxy of Object.keys(SECONDARY_PROXY_DISPATCH)) {
      const spec = resolveSecondaryChromeDispatch(proxy);
      assert.equal(spec?.proxy, proxy);
      assert.equal(typeof spec?.handler, 'string');
    }
    assert.equal(resolveSecondaryChromeDispatch('no-such-proxy'), null);
  });
});
