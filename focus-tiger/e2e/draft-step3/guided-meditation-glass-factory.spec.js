/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: TEST_TRACKER.md · 引导冥想卡走共享暖米玻璃 · 2026-11-21 行。
 * 已有 e2e/guided-meditation-mvp.spec.js 锁课次流；本稿只补工厂玻璃根断言。
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import {
  openFreshProductShell,
  pickWideMoreRadialGroup
} from '../helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('Practice → Guided meditation card uses shared glass factory root', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  await page.locator('#ft-wide-more-btn').click();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
  const menu = page.locator('#ft-wide-more-menu');
  await menu.locator('[data-proxy="guided-meditation"]').click();

  const card = page.getByTestId('guided-meditation');
  await expect(card).toBeVisible({ timeout: 3_000 });
  await expect(card).toHaveAttribute('data-ft-glass-card', '1');

  const title = card.locator('.guided-meditation__title, h2').first();
  await expect(title).toBeVisible();
  const titleBox = await title.boundingBox();
  const cardBox = await card.boundingBox();
  expect(titleBox && cardBox).toBeTruthy();
  if (titleBox && cardBox) {
    expect(titleBox.y, 'title stays inside card top').toBeGreaterThanOrEqual(
      cardBox.y + 4
    );
  }
});