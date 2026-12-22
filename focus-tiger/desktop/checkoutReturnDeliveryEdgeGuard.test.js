/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for desktop/checkoutReturnDelivery.js (delivery plan for checkout returns).
// Window-not-ready buffering, replay and protocol filtering live in desktop/main.js; this
// module only decides in-page vs load and normalizes the query. Pure Node.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { planDesktopCheckoutReturn } from './checkoutReturnDelivery.js';

describe('checkoutReturnDelivery plan edge guard', () => {
  it('treats every not-yet-showing page as a single load with product=1', () => {
    for (const pageUrl of [undefined, '', 'about:blank', 'file:///Applications/Samatia.app/index.html', 'data:text/html,x', 'chrome-error://chromewebdata/', 'FOCUS-TIGER://app/', ' https://x']) {
      assert.deepEqual(planDesktopCheckoutReturn({ pageUrl, isLoading: false, search: '?pro_session=cs_1' }), {
        mode: 'load',
        search: 'pro_session=cs_1&product=1'
      }, String(pageUrl));
    }
  });

  it('delivers in-page only for a shown http(s) or focus-tiger document that is not loading', () => {
    for (const pageUrl of ['http://127.0.0.1:5173/?product=1', 'https://example.invalid/', 'focus-tiger://app/index.html?product=1']) {
      assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading: false, search: '?pro_cancel=1' }).mode, 'in-page', pageUrl);
      assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading: true, search: '?pro_cancel=1' }).mode, 'load', pageUrl);
    }
  });

  it('only the boolean true counts as loading', () => {
    const pageUrl = 'focus-tiger://app/index.html';
    for (const isLoading of [undefined, false, 'true', 1, {}, null]) {
      assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading, search: '' }).mode, 'in-page', String(isLoading));
    }
  });

  it('is idempotent: planning the same return twice gives the same plan (replay-safe)', () => {
    const input = { pageUrl: 'focus-tiger://app/index.html?product=1', isLoading: false, search: '?product=1&pro_session=cs_1' };
    const a = planDesktopCheckoutReturn(input);
    const b = planDesktopCheckoutReturn(input);
    assert.deepEqual(a, b);
    assert.notEqual(a, b);
    assert.deepEqual(planDesktopCheckoutReturn({ ...input, search: a.search }), a);
  });

  it('normalizes odd search values and keeps duplicate params for the renderer', () => {
    assert.equal(planDesktopCheckoutReturn({ search: '??product=1' }).search, 'product=1');
    assert.equal(planDesktopCheckoutReturn({ search: '?pro_session=a&pro_session=b' }).search, 'pro_session=a&pro_session=b&product=1');
    assert.equal(planDesktopCheckoutReturn({ search: 12 }).search, '12=&product=1');
    assert.equal(planDesktopCheckoutReturn({ search: false }).search, 'product=1');
    assert.equal(planDesktopCheckoutReturn({ search: { toString: () => 'pro_cancel=1' } }).search, 'pro_cancel=1&product=1');
    assert.doesNotThrow(() => planDesktopCheckoutReturn({ search: '%E0%A4%A=%E0%A4%A' }));
  });

  it('stringifies non-string page URLs without throwing', () => {
    for (const pageUrl of [null, 0, 42, {}, [], true]) {
      assert.equal(planDesktopCheckoutReturn({ pageUrl, search: '' }).mode, 'load', JSON.stringify(pageUrl));
    }
  });

  it('omitted input uses defaults (explicit null input is outside the caller contract)', () => {
    assert.deepEqual(planDesktopCheckoutReturn(), { mode: 'load', search: 'product=1' });
    assert.deepEqual(planDesktopCheckoutReturn(undefined), { mode: 'load', search: 'product=1' });
  });
});
