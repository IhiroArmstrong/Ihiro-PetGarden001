/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 26
 * Save this journey：返回后子页还在；列表滚不到底
 * Measurable rewrite: 返回只关当前子页；列表可滚到最后一行
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';
import { expectClickTargetReady } from './helpers/expect-clickable-and-visible.js';

test.use({ viewport: { width: 1280, height: 900 } });

const MENU = '#ft-wide-more-menu';
const LIST = `${MENU} .ft-wide-more__list`;
const BACK = `${MENU} [data-testid="ft-pref-sheet-back"]`;
const SAMPLE_EMBED = 'co-practice-contract';

async function openPreferencesCatalog(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');
  await expect(page.locator(MENU)).toBeVisible();
}

async function expectLastCatalogRowReachable(page) {
  const list = page.locator(LIST);
  await expect(list).toBeVisible();
  const overflowY = await list.evaluate((el) => getComputedStyle(el).overflowY);
  expect(
    overflowY === 'auto' || overflowY === 'scroll',
    `Preferences list overflow-y=${overflowY} (列表须能滚)`
  ).toBeTruthy();

  const rows = list.locator('[data-proxy]');
  await expect(rows.first()).toBeVisible();
  const last = rows.last();
  await last.scrollIntoViewIfNeeded();
  await expectClickTargetReady(
    page,
    last,
    'Preferences · last catalog row after scroll'
  );
}

test('row 26: after embed back, Preferences list can reach the last row', async ({
  page
}) => {
  await openPreferencesCatalog(page);
  const row = page.locator(`${MENU} [data-proxy="${SAMPLE_EMBED}"]`);
  await expect(row).toBeVisible({ timeout: 8_000 });
  await row.click();
  await expect(page.locator(BACK)).toBeVisible({ timeout: 5_000 });
  await page.locator(BACK).click();
  await expect(page.locator(BACK)).toBeHidden({ timeout: 5_000 });
  await expect(row).toBeVisible({ timeout: 5_000 });
  await expectLastCatalogRowReachable(page);
});
