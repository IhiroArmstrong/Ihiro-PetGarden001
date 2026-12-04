/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 handtest ticket 1 · rows 15 / 16 / 22 — Preferences sheet back stack.
 *
 * Locked into Required test:pr-smoke via test:e2e:smoke title prefix `pref-sheet-back:`.
 * Proxy list is imported from preferenceSheetEmbed.js (no handwritten allowlist).
 *
 * Floor counted on origin/develop web `?product=1` @ 1280×900 (2026-12-04):
 * reachable embeds typically include co-practice-contract, reminder, work-end,
 * language, presence-field, health-shortcut-log, local-backup. Hidden on web:
 * input-rhythm, mindflow-nebula, window-layout. Floor only increases unless
 * PO deletes an embed page.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';
import { expectClickableAndVisible } from './helpers/expect-clickable-and-visible.js';
import {
  PREFERENCE_SHEET_EMBED_PROXIES,
  PREFERENCE_SHEET_EMBED_SELECTORS
} from '../src/core/preferenceSheetEmbed.js';

test.use({ viewport: { width: 1280, height: 900 } });

/** origin/develop web catalog, 2026-12-04 — only raise, never lower. */
const MIN_PROBED_EMBED_PAGES = 6;

const SAMPLE_EMBED_PROXY = 'co-practice-contract';
const BACK = '#ft-wide-more-menu [data-testid="ft-pref-sheet-back"]';
const MENU = '#ft-wide-more-menu';
const SLOT = '#ft-wide-more-menu [data-testid="ft-pref-sheet-page"]';
const TITLE = '#ft-wide-more-menu .ft-wide-more__title';
const PREF_GROUP_NAV =
  '#ft-wide-more-radial:not([hidden]) [data-group="MENU_GROUP_PREFERENCES"]';
const EN_BACK_ARIA = /back to preferences/i;

function catalogRow(page, proxy) {
  return page.locator(`${MENU} [data-proxy="${proxy}"]`);
}

async function openPreferencesCatalog(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');
  await expect(page.locator(MENU)).toBeVisible();
}

async function openEmbedProxy(page, proxy) {
  const row = catalogRow(page, proxy);
  await expect(row, `catalog row ${proxy}`).toBeVisible({ timeout: 8_000 });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.locator(BACK)).toBeVisible({ timeout: 5_000 });
}

async function listRowsVisible(page) {
  return page.evaluate((sampleProxy) => {
    const menu = document.querySelector('#ft-wide-more-menu');
    const slot = menu?.querySelector('[data-testid="ft-pref-sheet-page"]');
    const row = menu?.querySelector(`[data-proxy="${sampleProxy}"]`);
    const embed = document.body.classList.contains('ft-pref-sheet-embed');
    const menuOpen = Boolean(menu && !menu.hidden);
    const slotHidden = Boolean(slot && slot.hidden);
    const rowBox = row?.getBoundingClientRect();
    const rowVisible = Boolean(
      row && rowBox && rowBox.width > 0.5 && rowBox.height > 0.5
    );
    return menuOpen && !embed && slotHidden && rowVisible;
  }, SAMPLE_EMBED_PROXY);
}

async function clickBackToCatalog(page, label) {
  await expectClickableAndVisible(page, page.locator(BACK), label, {
    kind: 'domChange',
    timeoutMs: 1_500,
    label: `${label}: embed slot hidden and catalog row visible`,
    satisfied: async () => listRowsVisible(page)
  });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {{ allowSentenceLabel?: boolean }} [opts]
 */
async function assertBackChrome(page, opts = {}) {
  const back = page.locator(BACK);
  await expect(back, 'ft-pref-sheet-back must be visible').toBeVisible();
  await expect(back).toHaveAttribute('aria-label', EN_BACK_ARIA);
  const aria = String((await back.getAttribute('aria-label')) || '');
  expect(aria, 'aria-label must not mean close the whole sheet').not.toMatch(
    /close (the )?(menu|sheet)|关闭整张|closeMenu/i
  );

  const visibleCopy = ((await back.innerText()) || '').replace(/\s+/g, ' ').trim();
  if (!opts.allowSentenceLabel) {
    expect(
      visibleCopy.toLowerCase(),
      'visible copy must not be the sentence Back to preferences'
    ).not.toBe('back to preferences');
  }

  const box = await back.boundingBox();
  expect(box, 'back click box').toBeTruthy();
  expect(box.width, 'back click box width ≤40px').toBeLessThanOrEqual(40);
  expect(box.height, 'back click box height ≤40px').toBeLessThanOrEqual(40);

  const titleBox = await page.locator(TITLE).boundingBox();
  expect(titleBox, 'sheet title').toBeTruthy();
  expect(box.x, 'back sits on the left of sheet chrome').toBeLessThan(titleBox.x);

  const order = await back.evaluate((el) => {
    const head = el.parentElement;
    if (!head) return -1;
    return Array.from(head.children).indexOf(el);
  });
  expect(order, 'back is first control in the sheet head').toBe(0);
}

test('pref-sheet-back: row 15 icon chrome and click exits embed', async ({
  page
}) => {
  await openPreferencesCatalog(page);
  await openEmbedProxy(page, SAMPLE_EMBED_PROXY);
  await assertBackChrome(page);

  await expect(page.locator(SLOT)).toBeVisible();
  await clickBackToCatalog(page, 'pref sheet back');
  await expect(page.locator(MENU)).toBeVisible();
  await expect(page.locator(BACK)).toBeHidden();
});

test('pref-sheet-back: row 15 red when visible copy is Back to preferences', async ({
  page
}) => {
  await openPreferencesCatalog(page);
  await openEmbedProxy(page, SAMPLE_EMBED_PROXY);
  await page.evaluate(() => {
    const btn = document.querySelector(
      '#ft-wide-more-menu [data-testid="ft-pref-sheet-back"]'
    );
    if (!(btn instanceof HTMLElement)) return;
    btn.textContent = 'Back to preferences';
    btn.style.flex = '0 0 220px';
    btn.style.width = '220px';
    btn.style.height = '36px';
  });

  let message = '';
  try {
    await assertBackChrome(page);
    expect(true, 'expected sentence-button chrome to fail').toBe(false);
  } catch (err) {
    message = err instanceof Error ? err.message : String(err);
  }
  expect(message).toMatch(/back to preferences|≤40px|width/i);
});

test('pref-sheet-back: row 16 group title exits embed', async ({ page }) => {
  await openPreferencesCatalog(page);
  await openEmbedProxy(page, SAMPLE_EMBED_PROXY);
  await expect(page.locator(SLOT)).toBeVisible();

  const groupNav = page.locator(PREF_GROUP_NAV);
  const title = page.locator(TITLE);
  const target =
    (await groupNav.count()) > 0 && (await groupNav.isVisible().catch(() => false))
      ? groupNav
      : title;

  await expectClickableAndVisible(page, target, 'Preferences current group', {
    kind: 'domChange',
    timeoutMs: 1_000,
    label: 'row 16: current Preferences group exits embed within 1s',
    satisfied: async () => listRowsVisible(page)
  });
  await expect(page.locator(MENU)).toBeVisible();
  await expect(page.locator(BACK)).toBeHidden();
});

test('pref-sheet-back: row 22 reachable embeds share back control', async ({
  page
}) => {
  expect(PREFERENCE_SHEET_EMBED_PROXIES.length).toBeGreaterThan(0);
  expect(Object.keys(PREFERENCE_SHEET_EMBED_SELECTORS)).toEqual(
    [...PREFERENCE_SHEET_EMBED_PROXIES]
  );

  await openPreferencesCatalog(page);
  const info = test.info();
  let probed = 0;

  for (const proxy of PREFERENCE_SHEET_EMBED_PROXIES) {
    const row = catalogRow(page, proxy);
    const inDom = (await row.count()) > 0;
    if (!inDom) {
      info.annotations.push({
        type: 'info',
        description: `embed proxy not in DOM (skip, not an allowlist): ${proxy}`
      });
      continue;
    }

    if (probed > 0) {
      await clickBackToCatalog(page, `pref sheet back after ${proxy}`);
    }

    await openEmbedProxy(page, proxy);
    await assertBackChrome(page);
    probed += 1;
  }

  expect(
    probed,
    `reachable embed pages must stay at or above floor ${MIN_PROBED_EMBED_PAGES}`
  ).toBeGreaterThanOrEqual(MIN_PROBED_EMBED_PAGES);
});

test('pref-sheet-back: row 22 red when reachable embed has no back', async ({
  page
}) => {
  await openPreferencesCatalog(page);
  await openEmbedProxy(page, SAMPLE_EMBED_PROXY);
  await page.evaluate(() => {
    const btn = document.querySelector(
      '#ft-wide-more-menu [data-testid="ft-pref-sheet-back"]'
    );
    if (btn instanceof HTMLElement) btn.remove();
  });

  let message = '';
  try {
    await assertBackChrome(page);
    expect(true, 'expected missing back control to fail').toBe(false);
  } catch (err) {
    message = err instanceof Error ? err.message : String(err);
  }
  expect(message).toMatch(/ft-pref-sheet-back|visible|attached/i);
});
