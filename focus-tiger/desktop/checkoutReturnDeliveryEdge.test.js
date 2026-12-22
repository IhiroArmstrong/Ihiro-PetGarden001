/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-boundary coverage for desktop/checkoutReturnDelivery.js (plan only; no Electron).
import assert from 'node:assert/strict';
import test from 'node:test';
import { planDesktopCheckoutReturn } from './checkoutReturnDelivery.js';

const OPEN = 'focus-tiger://app/index.html?product=1';

test('successful return: open custom-protocol shell gets the query in-page', () => {
  const plan = planDesktopCheckoutReturn({
    pageUrl: OPEN,
    isLoading: false,
    search: '?product=1&pro_session=cs_test_pro'
  });
  assert.deepEqual(plan, { mode: 'in-page', search: 'product=1&pro_session=cs_test_pro' });
});

test('successful return: cancel query is preserved in-page', () => {
  const plan = planDesktopCheckoutReturn({
    pageUrl: 'https://127.0.0.1:5173/?product=1',
    isLoading: false,
    search: '?product=1&pro_cancel=1'
  });
  assert.equal(plan.mode, 'in-page');
  assert.equal(plan.search, 'product=1&pro_cancel=1');
});

test('window not ready: empty / blank / about:blank / file URL → load once', () => {
  for (const pageUrl of [undefined, null, '', 'about:blank', 'file:///Applications/x/index.html', 'data:text/html,x']) {
    const plan = planDesktopCheckoutReturn({ pageUrl, isLoading: false, search: 'companion_session=cs_c' });
    assert.equal(plan.mode, 'load', String(pageUrl));
    assert.equal(plan.search, 'companion_session=cs_c&product=1');
  }
});

test('window still loading an existing document → load (cold start), not in-page', () => {
  for (const pageUrl of [OPEN, 'http://127.0.0.1:5173/?product=1']) {
    assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading: true, search: 'pro_session=cs_1' }).mode, 'load');
  }
});

test('window ready again after loading finished → in-page', () => {
  assert.equal(planDesktopCheckoutReturn({ pageUrl: OPEN, isLoading: true, search: 'pro_session=cs_1' }).mode, 'load');
  assert.equal(planDesktopCheckoutReturn({ pageUrl: OPEN, isLoading: false, search: 'pro_session=cs_1' }).mode, 'in-page');
});

test('empty / missing / null / "?" search still yields product=1', () => {
  for (const search of [undefined, null, '', '?']) {
    const plan = planDesktopCheckoutReturn({ pageUrl: OPEN, isLoading: false, search });
    assert.equal(plan.search, 'product=1', String(search));
  }
  assert.deepEqual(planDesktopCheckoutReturn(), { mode: 'load', search: 'product=1' });
});

test('product flag is only added when absent; an explicit product value is kept', () => {
  assert.equal(planDesktopCheckoutReturn({ search: 'product=1&pro_session=cs_1' }).search, 'product=1&pro_session=cs_1');
  assert.equal(planDesktopCheckoutReturn({ search: 'product=0' }).search, 'product=0');
});

test('duplicate / repeated session params are kept verbatim (renderer decides)', () => {
  const plan = planDesktopCheckoutReturn({
    pageUrl: OPEN,
    isLoading: false,
    search: 'pro_session=cs_a&pro_session=cs_b'
  });
  assert.equal(plan.search, 'pro_session=cs_a&pro_session=cs_b&product=1');
});

test('malformed search is normalised through URLSearchParams without throwing', () => {
  assert.doesNotThrow(() => planDesktopCheckoutReturn({ search: '%%%&=&pro_session' }));
  const frag = planDesktopCheckoutReturn({ search: 'pro_session=cs_1#frag' });
  assert.equal(frag.search.includes('#'), false);
  assert.match(frag.search, /product=1/);
});

test('non-string search values are stringified safely', () => {
  assert.equal(planDesktopCheckoutReturn({ search: 42 }).search, '42=&product=1');
  assert.equal(planDesktopCheckoutReturn({ search: ['a=1'] }).search, 'a=1&product=1');
});

test('uppercase custom scheme is not treated as a loaded document → load', () => {
  assert.equal(
    planDesktopCheckoutReturn({ pageUrl: 'FOCUS-TIGER://app/index.html', isLoading: false }).mode,
    'load'
  );
});

test('repeated and out-of-order calls are pure: same input, same output, no shared state', () => {
  const a = { pageUrl: OPEN, isLoading: false, search: 'pro_session=cs_1' };
  const b = { pageUrl: '', isLoading: true, search: 'companion_session=cs_2' };
  const first = planDesktopCheckoutReturn(a);
  const second = planDesktopCheckoutReturn(b);
  for (let i = 0; i < 5; i += 1) {
    assert.deepEqual(planDesktopCheckoutReturn(b), second);
    assert.deepEqual(planDesktopCheckoutReturn(a), first);
  }
  assert.deepEqual(first, { mode: 'in-page', search: 'pro_session=cs_1&product=1' });
  assert.deepEqual(second, { mode: 'load', search: 'companion_session=cs_2&product=1' });
});

test('input object is not mutated', () => {
  const input = { pageUrl: OPEN, isLoading: false, search: '?pro_session=cs_1' };
  const copy = { ...input };
  planDesktopCheckoutReturn(input);
  assert.deepEqual(input, copy);
});
