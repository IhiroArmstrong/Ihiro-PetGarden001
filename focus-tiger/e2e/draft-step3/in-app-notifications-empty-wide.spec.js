/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: T113 收件箱壳 / H-94 Messages 顶栏入口（develop #2010）；补夜间探索 E1–E4 后的面板可见性。
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import { ensureHomeV2TopBarExpanded } from '../helpers/home-layout-v2-shell.js';
import { openFreshProductShell } from '../helpers/product-shell.js';

/**
 * H-94 wide idle: expand v2 top bar, then Messages (slot button or top-bar bell).
 * @param {import('@playwright/test').Page} page
 */
async function clickWideInAppNotificationsEntry(page) {
  await ensureHomeV2TopBarExpanded(page);
  const primary = page.getByTestId('yin-in-app-notifications-entry');
  const fallback = page.getByTestId('ft-home-v2-topbar-notifications');
  if (await primary.isVisible().catch(() => false)) {
    await primary.click();
    return;
  }
  if (await fallback.isVisible().catch(() => false)) {
    await fallback.click();
    return;
  }
  await expect(primary).toBeVisible({ timeout: 15_000 });
  await primary.click();
}

test.use({ viewport: { width: 1280, height: 900 } });

test('wide Idle: Messages entry opens inbox glass with empty state', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  await clickWideInAppNotificationsEntry(page);

  const panel = page.getByTestId('in-app-notification-center-panel');
  await expect(panel).toBeVisible({ timeout: 1_000 });
  await expect(panel).toHaveAttribute('data-ft-glass-card', '1');

  await expect(page.getByTestId('in-app-notification-list')).toContainText(
    /Nothing new here|暂无新消息|新しいお知らせはありません/i
  );
  await expect(page.getByTestId('in-app-notification-mark-all')).toBeVisible();
  await expect(page.getByTestId('in-app-notification-close')).toBeVisible();

  await page.getByTestId('in-app-notification-close').click();
  await expect(panel).toBeHidden({ timeout: 1_000 });
});