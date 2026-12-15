/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pre-push smoke slice for wide home Records → ⋯ Records group (no full menu walk).
 * Title prefix `practice-marks-records:` is wired in package.json test:e2e:smoke --grep.
 */

import { test, expect } from '@playwright/test';
import { openFreshProductShell } from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('practice-marks-records: home Records opens MENU_GROUP_RECORDS list', async ({
  page
}) => {
  await openFreshProductShell(page);
  const memories = page.locator('#ft-home-zone-memories');
  await expect(memories).toBeVisible({ timeout: 15_000 });
  await page.locator('[data-testid=ft-home-preview-records]').click();
  await expect(page.locator('#ft-wide-more-menu')).toBeVisible({
    timeout: 5_000
  });
  await expect(
    page.locator('.ft-wide-more__section-header[data-group="MENU_GROUP_RECORDS"]')
  ).toBeVisible();
  await expect(memories).toBeHidden();
});