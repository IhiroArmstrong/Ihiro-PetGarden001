/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared clickability checks for visibility / O-04-style overlap e2e.
 * Naming follows `payment-click-contract.spec.js` and `menu-full-reachability.spec.js`.
 *
 * @see e2e/helpers/README.md § expectClickableAndVisible
 */

import { expect } from '@playwright/test';

/**
 * Browser-side snapshot for one locator (center hit + viewport).
 * @param {import('@playwright/test').Locator} locator
 */
export async function inspectClickTarget(locator) {
  return locator.evaluate((el) => {
    const describeDomNode = (node) => {
      if (!node) return 'none';
      const tag = node.tagName?.toLowerCase() || 'node';
      const id = node.id ? `#${node.id}` : '';
      const testId = node.getAttribute?.('data-testid');
      const proxy = node.getAttribute?.('data-proxy');
      const parts = [tag + id];
      if (testId) parts.push(`data-testid=${testId}`);
      if (proxy) parts.push(`data-proxy=${proxy}`);
      const cls =
        typeof node.className === 'string' ? node.className.trim().split(/\s+/)[0] : '';
      if (cls && !id) parts.push(`.${cls}`);
      return parts.join(' ');
    };
    const rect = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const visuallyVisible =
      rect.width > 0.5 &&
      rect.height > 0.5 &&
      st.display !== 'none' &&
      st.visibility !== 'hidden' &&
      Number(st.opacity) > 0.05;
    const fullyInViewport =
      rect.left >= 0 &&
      rect.top >= 0 &&
      rect.right <= vw + 0.5 &&
      rect.bottom <= vh + 0.5;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const centerInViewport = x >= 0 && y >= 0 && x <= vw && y <= vh;
    const top = centerInViewport ? document.elementFromPoint(x, y) : null;
    const nodeOwnsTarget = (target, node) => {
      if (!node) return false;
      if (node === target || target.contains(node)) return true;
      const path = node.composedPath?.();
      return Array.isArray(path) && path.includes(target);
    };
    let hitOk = nodeOwnsTarget(el, top);
    if (!hitOk && top?.shadowRoot) {
      const inner = top.shadowRoot.elementFromPoint(x, y);
      hitOk = nodeOwnsTarget(el, inner);
    }
    const blockerDesc = !hitOk && top ? describeDomNode(top) : '';
    return {
      visuallyVisible,
      fullyInViewport,
      centerInViewport,
      hitOk,
      blockerDesc,
      x: Math.round(x),
      y: Math.round(y),
      vw,
      vh,
      rect: {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        right: Math.round(rect.right),
        bottom: Math.round(rect.bottom)
      }
    };
  });
}

/**
 * Visible, fully in viewport, center not covered by another element — no click.
 *
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} locator
 * @param {string} entryLabel human entry name for failure lines (e.g. "Support · Pro CTA")
 * @param {{ skipScroll?: boolean }} [opts]
 */
export async function expectClickTargetReady(page, locator, entryLabel, opts = {}) {
  await expect(locator, `${entryLabel}: locator not attached`).toBeAttached();
  await expect(locator, `${entryLabel}: not visible`).toBeVisible();
  if (!opts.skipScroll) await locator.scrollIntoViewIfNeeded();

  const snap = await inspectClickTarget(locator);
  expect(
    snap.visuallyVisible,
    `${entryLabel}: zero-size or hidden (opacity/display) at (${snap.x},${snap.y})`
  ).toBe(true);
  expect(
    snap.fullyInViewport,
    `${entryLabel}: not fully in viewport at center (${snap.x},${snap.y}) — rect ${snap.rect.left},${snap.rect.top}–${snap.rect.right},${snap.rect.bottom} inside ${snap.vw}×${snap.vh}`
  ).toBe(true);
  expect(
    snap.centerInViewport,
    `${entryLabel}: center (${snap.x},${snap.y}) outside viewport ${snap.vw}×${snap.vh}`
  ).toBe(true);

  expect(
    snap.hitOk,
    `${entryLabel}: center (${snap.x},${snap.y}) hit ${snap.blockerDesc || 'unknown'} instead of target`
  ).toBe(true);
}

/**
 * @typedef {object} AfterClickPanelOpen
 * @property {'panelOpen'} kind
 * @property {import('@playwright/test').Locator} locator
 * @property {number} [timeoutMs]
 */

/**
 * @typedef {object} AfterClickRoute
 * @property {'routeChange'} kind
 * @property {string|RegExp} url
 * @property {number} [timeoutMs]
 */

/**
 * @typedef {object} AfterClickDom
 * @property {'domChange'} kind
 * @property {() => Promise<boolean>} satisfied
 * @property {number} [timeoutMs]
 * @property {string} [label]
 */

/** @typedef {AfterClickPanelOpen | AfterClickRoute | AfterClickDom} AfterClickExpectation */

/**
 * Hit-test ready, click, then assert one observable outcome (panel / route / DOM).
 *
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} locator
 * @param {string} entryLabel
 * @param {AfterClickExpectation} afterClick
 */
export async function expectClickableAndVisible(
  page,
  locator,
  entryLabel,
  afterClick
) {
  await expectClickTargetReady(page, locator, entryLabel);
  await locator.click();

  const timeout = afterClick.timeoutMs ?? 1_500;

  if (afterClick.kind === 'panelOpen') {
    await expect(
      afterClick.locator,
      `${entryLabel}: expected panel/surface visible after click`
    ).toBeVisible({ timeout });
    return;
  }

  if (afterClick.kind === 'routeChange') {
    await page.waitForURL(afterClick.url, { timeout });
    return;
  }

  if (afterClick.kind === 'domChange') {
    const label = afterClick.label || `${entryLabel}: DOM did not change after click`;
    await expect
      .poll(afterClick.satisfied, { timeout, message: label })
      .toBe(true);
  }
}