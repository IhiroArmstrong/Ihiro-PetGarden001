/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 25
 * 设置底部订阅和大约价格删掉；付款只走 Support
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('row 25: Preferences has no Subscription or price; Support FAB stays', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  await expect(page.locator('#yin-support-fab')).toBeVisible({ timeout: 15_000 });

  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, '宽屏须能打开 ⋯').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');

  const prefMenu = page.locator('#ft-wide-more-menu');
  await expect(prefMenu).toBeVisible();
  await expect(prefMenu.locator('[data-proxy="membership"]')).toHaveCount(0);
  await expect(prefMenu.locator('[data-testid=idle-membership-cta]')).toHaveCount(
    0
  );
  await expect(
    prefMenu.locator('[data-testid=idle-membership-unlocked]')
  ).toHaveCount(0);

  const prefText = ((await prefMenu.innerText()) || '').replace(/\s+/g, ' ');
  expect(prefText, '设置底部订阅和大约价格删掉').not.toMatch(
    /Subscription|订阅|サブスクリプション|约 \$|approx/i
  );
});
