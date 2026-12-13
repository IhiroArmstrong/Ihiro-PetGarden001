/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: 单 5 行 25「付款只走 Support」· 已有 payment-click-contract 测 CTA 点击命中；
 * 本稿只锁 Plan A：打开 Support、Pro 卡隐藏、其余可见卡、零结账、关掉回 Idle。
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import {
  clickIdleSupportEntry,
  ensureHomeV2TopBarExpanded
} from '../helpers/home-layout-v2-shell.js';
import { openFreshProductShell } from '../helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('v2 top bar Support opens modal (Pro hidden); no checkout; close keeps entry', async ({
  page
}) => {
  let checkoutCalls = 0;
  await page.route(/create-.*-checkout-session/i, async (route) => {
    checkoutCalls += 1;
    await route.abort();
  });

  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  await clickIdleSupportEntry(page);

  const modal = page.locator('#yin-support-modal');
  await expect(modal).toHaveClass(/is-visible/, { timeout: 1_000 });

  await expect(page.getByTestId('yin-support-pro-card')).toBeHidden();
  await expect(page.getByTestId('yin-support-pro-cta')).toBeHidden();

  await expect(page.getByTestId('yin-support-membership-card')).toBeVisible();
  await expect(page.getByTestId('yin-support-sanctuary-card')).toBeVisible();

  const teaCard = page.getByTestId('yin-support-tea-card');
  if ((await teaCard.count()) > 0 && !(await teaCard.isHidden())) {
    await expect(teaCard).toBeVisible();
  }

  expect(checkoutCalls, 'opening Support must not start checkout').toBe(0);

  await page.getByTestId('yin-support-close').click();
  await expect(modal).not.toHaveClass(/is-visible/, { timeout: 1_000 });

  const supportEntry = page.getByTestId('ft-home-v2-topbar-support');
  const expandGroup = page.getByTestId('ft-home-v2-topbar-expand-group');
  if (!(await expandGroup.isVisible().catch(() => false))) {
    await ensureHomeV2TopBarExpanded(page);
  }
  await expect(supportEntry).toBeVisible();
});