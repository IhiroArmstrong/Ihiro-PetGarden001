/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: fix-pref-sheet-embed-back.md · 单 1 设置壳（Presence Field 打开不叠在菜单外）
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from '../helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('Preferences: Presence Field embeds in preference sheet', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');

  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu).toBeVisible();
  const row = menu.locator('[data-proxy="presence-field"]');
  await expect(row).toBeVisible({ timeout: 8_000 });
  await row.scrollIntoViewIfNeeded();
  await row.click();

  await expect(page.getByTestId('ft-pref-sheet-back')).toBeVisible({
    timeout: 5_000
  });

  const prefPanel = page.locator('#presence-field-preference');
  await expect(prefPanel).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('body')).toHaveClass(/ft-pref-sheet-embed/);

  await expect(menu).toBeVisible();
  const menuBox = await menu.boundingBox();
  const panelBox = await prefPanel.boundingBox();
  expect(menuBox && panelBox).toBeTruthy();
  if (menuBox && panelBox) {
    expect(
      panelBox.x,
      'presence embed should sit over menu sheet, not off-screen left'
    ).toBeGreaterThan(menuBox.x - 40);
  }
});