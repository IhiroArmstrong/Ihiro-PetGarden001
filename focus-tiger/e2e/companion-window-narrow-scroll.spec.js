/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';
import { COMPANION_HEIGHT, COMPANION_WIDTH } from '../desktop/windowLayout/windowLayoutPolicy.js';
import { MENU_REACHABILITY } from '../src/core/menuReachabilityContract.js';

const SHORT_COMPANION_HEIGHT = 560;
const PANEL_BY_PROXY = Object.freeze({
  honesty: MENU_REACHABILITY.honesty.resultSelector,
  companion: MENU_REACHABILITY.companion.resultSelector
});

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
 * Click-result snapshot for E5 vs silent no-op. DOM counts are notes, not pass.
 * @param {import('@playwright/test').Page} page
 */
async function clickResultSnapshot(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || '',
        hidden: Boolean(el.hidden),
        ariaHidden: el.getAttribute('aria-hidden'),
        ariaExpanded: el.getAttribute('aria-expanded'),
        display: st.display,
        visibility: st.visibility,
        opacity: st.opacity,
        w: Math.round(r.width),
        h: Math.round(r.height)
      };
    };
    const q = (sel) => vis(document.querySelector(sel));
    return {
      honestyCheckIn: q('#honesty-check-in'),
      companionPanel: q('.session-start-dock__panel'),
      companionHint: q('.session-start-dock__hint'),
      drawer: q('#ft-narrow-options-drawer'),
      glassCards: [...document.querySelectorAll('[data-ft-glass-card]')]
        .map(vis)
        .slice(0, 8),
      modals: [...document.querySelectorAll('[aria-modal="true"]')]
        .map(vis)
        .slice(0, 8)
    };
  });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {'honesty' | 'companion'} proxy
 * @param {{ width: number, height: number }} size
 */
async function openCompanionDrawerAndCheck(page, proxy, size) {
  const panelSelector = PANEL_BY_PROXY[proxy];
  await page.setViewportSize({
    width: size.width,
    height: size.height
  });
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('resize'));
  });
  await expect
    .poll(() => page.evaluate(() => window.innerWidth))
    .toBe(size.width);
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
  const beforeClick = await clickResultSnapshot(page);
  await loc.click({ timeout: 5_000 });
  const panel = page.locator(panelSelector).first();
  let panelVisible = false;
  try {
    await expect(panel, `${proxy} panel ${panelSelector}`).toBeVisible({
      timeout: 1_500
    });
    panelVisible = true;
  } catch {
    panelVisible = false;
  }
  const afterClick = await clickResultSnapshot(page);
  const report = {
    proxy,
    panelSelector,
    companionWindow: size,
    before,
    afterWheel,
    wheelSteps: wheeled.steps,
    hitAtCenter: wheeled.snap.hit || null,
    panelVisible,
    beforeClick,
    afterClick
  };
  await test.info().attach(`${proxy}-${size.width}x${size.height}-scroll.json`, {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json'
  });
  expect(
    panelVisible,
    panelVisible
      ? `${proxy} opened ${panelSelector}`
      : `${proxy}: 点了无反应 — ${panelSelector} not visible within 1500ms; beforeClick=${JSON.stringify(beforeClick)} afterClick=${JSON.stringify(afterClick)}`
  ).toBe(true);
}

const COMPANION_SIZES = [
  { width: COMPANION_WIDTH, height: COMPANION_HEIGHT },
  { width: COMPANION_WIDTH, height: SHORT_COMPANION_HEIGHT }
];

for (const size of COMPANION_SIZES) {
  test(`companion-window ${size.width}x${size.height}: honesty wheels into drawer and opens panel`, async ({
    page
  }) => {
    await openCompanionDrawerAndCheck(page, 'honesty', size);
  });

  test(`companion-window ${size.width}x${size.height}: companion wheels into drawer and opens panel`, async ({
    page
  }) => {
    await openCompanionDrawerAndCheck(page, 'companion', size);
  });
}
