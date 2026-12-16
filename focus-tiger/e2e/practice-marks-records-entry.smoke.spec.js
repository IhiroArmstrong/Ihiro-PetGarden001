/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pre-push smoke slice: wide ⋯ → Records group → Practice marks row opens panel.
 * Title prefix `practice-marks-records:` is wired in package.json test:e2e:smoke --grep.
 */

import { test, expect } from '@playwright/test';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('practice-marks-records: Records menu opens practice marks panel', async ({
  page
}) => {
  await openFreshProductShell(page);
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBe(true);
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_RECORDS');
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await expect(
    menu.locator('.ft-wide-more__section-header[data-group="MENU_GROUP_RECORDS"]')
  ).toBeVisible();
  const row = menu.locator('[data-proxy="practice-marks"]');
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.locator('[data-testid=practice-marks-panel]')).toBeVisible({
    timeout: 8_000
  });
});