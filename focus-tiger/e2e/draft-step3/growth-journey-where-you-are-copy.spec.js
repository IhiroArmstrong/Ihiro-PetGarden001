/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: TEST_TRACKER.md · 单 5 行 9 你在哪里人话 · fix-handtest-row-9-where-you-are-copy.md
 * (单元测已锁文案；本稿补 Idle 左栏 Where 卡两句说明。)
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import { openFreshProductShell } from '../helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('growth journey Where card shows not-level and here copy on home v2', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  const whereScroll = page
    .locator('#ft-home-v2-left')
    .getByTestId('ft-home-v2-where-detail-scroll');
  await expect(whereScroll).toBeVisible({ timeout: 15_000 });

  const notLevel = whereScroll.getByTestId('growth-journey-detail-not-level');
  await expect(notLevel).toBeVisible();
  await expect(notLevel).toContainText(/不是等级|not a level|級ではありません/i);

  const here = whereScroll.getByTestId('growth-journey-detail-here');
  await expect(here).toBeVisible();
  await expect(here).toContainText(
    /这条线记着|This line follows the minutes|この線は、この端末で座った分数/i
  );
});