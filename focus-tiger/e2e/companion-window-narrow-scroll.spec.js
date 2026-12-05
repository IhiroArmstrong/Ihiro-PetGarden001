/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';
import { COMPANION_HEIGHT, COMPANION_WIDTH } from '../desktop/windowLayout/windowLayoutPolicy.js';

test.setTimeout(90_000);

/**
 * @param {import('@playwright/test').Locator} loc
 */
async function rowGeometry(loc) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const list = el.closest('.ft-narrow-sheet__list');
    let scroller = el.parentElement;
    let scrollerTag = null;
    for (let i = 0; i < 10 && scroller; i += 1) {
      const st = getComputedStyle(scroller);
      if (
        /(auto|scroll|overlay)/.test(st.overflowY) &&
        scroller.scrollHeight > scroller.clientHeight + 2
      ) {
        scrollerTag = `${scroller.tagName.toLowerCase()}#${scroller.id || ''} .${String(scroller.className || '').slice(0, 48)}`;
        break;
      }
      scroller = scroller.parentElement;
    }
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return {
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      left: Math.round(r.left),
      width: Math.round(r.width),
      height: Math.round(r.height),
      cx: Math.round(cx),
      cy: Math.round(cy),
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      listScrollTop: list ? Math.round(list.scrollTop) : null,
      listMaxScroll: list
        ? Math.round(Math.max(0, list.scrollHeight - list.clientHeight))
        : null,
      listClientHeight: list ? Math.round(list.clientHeight) : null,
      scroller: scrollerTag,
      scrollerScrollTop: scroller ? Math.round(scroller.scrollTop) : null,
      scrollerMax: scroller
        ? Math.round(Math.max(0, scroller.scrollHeight - scroller.clientHeight))
        : null,
      centerInViewport:
        cx >= 0 &&
        cx <= window.innerWidth &&
        cy >= 0 &&
        cy <= window.innerHeight
    };
  });
}

/**
 * Real mouse wheel on the drawer list (not scrollIntoView).
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} loc
 */
async function wheelUntilCentered(page, loc) {
  const hx = Math.round(page.viewportSize().width / 2);
  const hy = Math.round(page.viewportSize().height / 2);
  await page.mouse.move(hx, hy);
  /** @type {object[]} */
  const steps = [];
  for (let i = 0; i < 48; i += 1) {
    const snap = await rowGeometry(loc);
    const hit = await page.evaluate(
      ({ x, y }) => {
        const top = document.elementFromPoint(x, y);
        return top
          ? `${top.tagName.toLowerCase()}#${top.id || ''}[data-proxy=${top.getAttribute('data-proxy') || ''}]`
          : 'none';
      },
      { x: hx, y: hy }
    );
    steps.push({ ...snap, hit });
    if (snap.centerInViewport) {
      return { steps: i, snap: steps[steps.length - 1], history: steps };
    }
    const delta = snap.cy > snap.innerHeight / 2 ? 120 : -120;
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(50);
  }
  return { steps: 48, snap: steps[steps.length - 1], history: steps };
}

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name === 'local-acceptance',
    'smoke / CI use the chromium project'
  );
});

/**
 * @param {import('@playwright/test').Page} page
 * @param {'honesty' | 'companion'} proxy
 */
async function openCompanionDrawerAndCheck(page, proxy) {
  await page.setViewportSize({
    width: COMPANION_WIDTH,
    height: COMPANION_HEIGHT
  });
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('resize'));
  });
  await expect
    .poll(() => page.evaluate(() => window.innerWidth))
    .toBe(COMPANION_WIDTH);
  await expect(page.locator('#ft-narrow-idle-shell')).toBeVisible({
    timeout: 15_000
  });
  const grabber = page.locator('.ft-narrow-grabber');
  await expect(grabber).toBeVisible({ timeout: 8_000 });
  const drawer = page.locator('#ft-narrow-options-drawer');
  await grabber.click({ timeout: 4_000 });
  await expect(drawer).toHaveAttribute('aria-hidden', 'false', { timeout: 8_000 });
  const loc = drawer.locator(`[data-proxy="${proxy}"]`).first();
  await expect(loc, `${proxy} row exists`).toHaveCount(1);
  const before = await rowGeometry(loc);
  const wheeled = await wheelUntilCentered(page, loc);
  const afterWheel = wheeled.snap;
  expect(
    afterWheel.centerInViewport,
    `${proxy} center in viewport after mouse.wheel (${wheeled.steps} steps); before=${JSON.stringify(before)} after=${JSON.stringify(afterWheel)}`
  ).toBe(true);
  await loc.click({ timeout: 5_000 });
  await page.waitForTimeout(400);
  const afterClick = await rowGeometry(loc);
  const report = {
    proxy,
    companionWindow: { COMPANION_WIDTH, COMPANION_HEIGHT },
    before,
    afterWheel,
    wheelSteps: wheeled.steps,
    hitAtCenter: wheeled.snap.hit || null,
    afterClick
  };
  await test.info().attach(`${proxy}-scroll.json`, {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json'
  });
}

test('companion-window size: honesty wheels into drawer viewport', async ({
  page
}) => {
  await openCompanionDrawerAndCheck(page, 'honesty');
});

test('companion-window size: companion wheels into drawer viewport', async ({
  page
}) => {
  await openCompanionDrawerAndCheck(page, 'companion');
});
