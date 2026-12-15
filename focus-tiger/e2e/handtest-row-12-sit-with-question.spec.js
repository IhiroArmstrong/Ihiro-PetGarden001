/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 12
 * 带着问题坐应放在 Practice and moments
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('row 12: Sit with a question lives in Practice and moments', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, '宽屏须能打开 ⋯').toBeTruthy();

  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PRACTICE');
  const practice = page.locator(
    '#ft-wide-more-menu .ft-wide-more__section[data-group="MENU_GROUP_PRACTICE"]'
  );
  const row = practice.locator('[data-proxy="contemplative-inquiry"]');
  await expect(row).toBeVisible({ timeout: 5_000 });
  await expect(row).toContainText(/Sit with a question|带着问题坐|問いと一緒に坐る/);

  await page.keyboard.press('Escape');
  await expect(page.locator('#ft-wide-more-menu')).toBeHidden();
  const reopened = await openWideMoreMenuIfPresent(page);
  expect(reopened, '关掉菜单后须能再打开 ⋯').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_INSPIRATION');
  await expect(
    page.locator(
      '#ft-wide-more-menu .ft-wide-more__section[data-group="MENU_GROUP_INSPIRATION"] [data-proxy="contemplative-inquiry"]'
    )
  ).toHaveCount(0);
});
