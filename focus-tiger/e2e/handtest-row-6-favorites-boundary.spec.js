/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 6
 * 我的收藏无分界、和下面列表同款还重复
 * Measurable rewrite: 收藏区与下列表有可见分界；不重复同一行
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  openFreshProductShell,
  openWideMoreMenuIfPresent,
  pickWideMoreRadialGroup
} from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('row 6: favorites section has a boundary and does not repeat the row', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, '宽屏须能打开 ⋯').toBeTruthy();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_INSPIRATION');

  const menu = page.locator('#ft-wide-more-menu');
  const heart = menu.locator('[data-testid="menu-favorite-daily-quote"]');
  await expect(heart).toBeVisible({ timeout: 10_000 });
  await heart.click();

  const quoteRows = menu.locator('[data-proxy="daily-quote"]');
  await expect(quoteRows, '不重复同一行').toHaveCount(1);

  const favorites = menu.locator(
    '.ft-wide-more__section[data-group="MENU_GROUP_MY_FAVORITES"]'
  );
  await expect(favorites, '收藏区可见').toBeVisible();
  await expect(favorites.locator('[data-proxy="daily-quote"]')).toHaveCount(1);
  await expect(
    favorites.locator('[data-proxy="zen-cinema"]'),
    '收藏列表只含当前收藏'
  ).toHaveCount(0);

  const borderBottom = await favorites.evaluate(
    (el) => getComputedStyle(el).borderBottomWidth
  );
  expect(borderBottom, '收藏区与下列表有可见分界').not.toBe('0px');

  await page.locator('#ft-wide-more-btn').click({ force: true });
  await openWideMoreMenuIfPresent(page);
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_INSPIRATION');
  await expect(menu.locator('[data-proxy="daily-quote"]')).toHaveCount(1);
  await expect(
    menu.locator(
      '.ft-wide-more__section[data-group="MENU_GROUP_MY_FAVORITES"]'
    )
  ).toBeVisible();
});
