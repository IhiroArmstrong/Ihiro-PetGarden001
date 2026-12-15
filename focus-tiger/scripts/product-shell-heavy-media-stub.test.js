/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shouldInstallHeavyLocalMediaStubs } from '../e2e/helpers/product-shell.js';

describe('E′: heavy local media stubs in openFreshProductShell', () => {
  it('stubs on local pre-push (not CI-only)', () => {
    assert.equal(shouldInstallHeavyLocalMediaStubs(), true);
  });
});