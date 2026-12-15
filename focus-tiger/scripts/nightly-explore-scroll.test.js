/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ancestorsAreExhausted } from './nightly-explore-scroll.js';

describe('nightly-explore-scroll exhausted label', () => {
  it('does not mark exhausted when a container can still scroll', () => {
    assert.equal(
      ancestorsAreExhausted([{ scrollTop: 487, maxScrollTop: 2124 }]),
      false
    );
  });

  it('marks exhausted only when every ancestor is at maxScrollTop', () => {
    assert.equal(
      ancestorsAreExhausted([
        { scrollTop: 100, maxScrollTop: 100 },
        { scrollTop: 50, maxScrollTop: 50 }
      ]),
      true
    );
  });

  it('does not mark exhausted on an empty ancestor list', () => {
    assert.equal(ancestorsAreExhausted([]), false);
  });
});
