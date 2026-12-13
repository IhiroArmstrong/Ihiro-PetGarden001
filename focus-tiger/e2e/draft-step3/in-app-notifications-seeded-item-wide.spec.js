/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: TEST_TRACKER.md · T113 默认开事件接线（呼吸微仪式等入列表）· 2026-12-08 行。
 */

import { test, expect } from '@playwright/test';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from '../../src/core/inAppNotificationCatalog.js';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import { ensureHomeV2TopBarExpanded } from '../helpers/home-layout-v2-shell.js';
import { openFreshProductShell } from '../helpers/product-shell.js';

/**
 * H-94 wide idle: expand v2 top bar, then Messages (slot button or top-bar bell).
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<import('@playwright/test').Locator>}
 */
async function resolveWideInAppNotificationsEntry(page) {
  await ensureHomeV2TopBarExpanded(page);
  const primary = page.getByTestId('yin-in-app-notifications-entry');
  const fallback = page.getByTestId('ft-home-v2-topbar-notifications');
  if (await primary.isVisible().catch(() => false)) return primary;
  if (await fallback.isVisible().catch(() => false)) return fallback;
  await expect(primary).toBeVisible({ timeout: 15_000 });
  return primary;
}

test.use({ viewport: { width: 1280, height: 900 } });

test('wide Idle: seeded unread message shows in list; mark-all clears dot', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  await page.evaluate((storageKey) => {
    const createdAt = new Date().toISOString();
    const state = {
      version: 1,
      items: [
        {
          id: 'e2e-draft-breath-1',
          eventId: 'BREATH-MICRO',
          dedupeKey: 'e2e-draft',
          bodyKey: 'IN_APP_NOTIF_BODY_BREATH_MICRO',
          createdAt,
          readAt: null,
          important: false
        }
      ],
      mutedEventIds: [],
      dailyEnqueueCounts: {},
      dedupeMarks: {}
    };
    localStorage.setItem(storageKey, JSON.stringify(state));
  }, IN_APP_NOTIFICATION_STORAGE_KEY);

  await page.reload();
  await page.waitForFunction(() => window.__FT_APP_READY__ === true, null, {
    timeout: 35_000
  });
  await dismissColdStartOverlay(page);

  const entry = await resolveWideInAppNotificationsEntry(page);
  const primaryEntry = page.getByTestId('yin-in-app-notifications-entry');
  await expect(async () => {
    const n = await primaryEntry.locator('.ft-in-app-notifications-dot').count();
    if (n === 1) return;
    const onToggle = await page
      .getByTestId('ft-home-v2-topbar-toggle')
      .evaluate((el) => el.classList.contains('is-unread'));
    if (onToggle) return;
    throw new Error('unread dot not visible yet');
  }).toPass({ timeout: 15_000 });

  await entry.click();
  const panel = page.getByTestId('in-app-notification-center-panel');
  await expect(panel).toBeVisible({ timeout: 1_000 });
  const list = page.getByTestId('in-app-notification-list');
  await expect(list.locator('li')).not.toHaveCount(0);
  await expect(list).toContainText(/breath|呼吸|リズム/i);

  await page.getByTestId('in-app-notification-mark-all').click();
  await expect(primaryEntry.locator('.ft-in-app-notifications-dot')).toHaveCount(0);
});