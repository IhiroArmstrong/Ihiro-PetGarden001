/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 *
 * Home layout M5: inventory reachability (v2 default), menu catalog, narrow report.
 */

import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  openFreshProductShell,
  quickStartFocus,
  riseSkipReflectionToIdle,
  expectFocusSessionInactive
} from './helpers/product-shell.js';
import {
  expectClickableAndVisible,
  expectClickTargetReady
} from './helpers/expect-clickable-and-visible.js';
import { ensureHomeV2TopBarExpanded } from './helpers/home-layout-v2-shell.js';
import {
  assertMenuCatalogIntegrity,
  collectNarrowViewportIssues,
  expectMenuPreferencesWithoutDuplicateSignIn,
  expectPanelNotOccludedBySideRails,
  walkHomeSurfaceInventory,
  patchM5CloseoutReportMarkdown
} from './helpers/home-layout-m5-inventory.js';
import { MENU_REACHABILITY } from '../src/core/menuReachabilityContract.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = path.join(__dirname, '../docs/audit');

async function readyM5Shell(page, queryExtra = {}) {
  await openFreshProductShell(page, {
    query: {
      product: '1',
      flowerWelcome: '0',
      confide: '1',
      ...queryExtra
    }
  });
  await dismissColdStartOverlay(page);
  const landscape = page.getByTestId('landscape-suggest-dismiss');
  if (await landscape.isVisible().catch(() => false)) await landscape.click();
  const tdDismiss = page.getByTestId('today-direction-options-banner-dismiss');
  if (await tdDismiss.isVisible().catch(() => false)) {
    await tdDismiss.click({ timeout: 8_000 });
  }
}

test.describe('home layout M5 closeout', () => {
  test.describe.configure({ retries: 0 });
  test.setTimeout(360_000);

  test('inventory · begin practice → notifications → top bar → right rail', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await readyM5Shell(page);

    const begin = page.locator('#ft-home-begin-practice');
    await expectClickTargetReady(page, begin, 'H-05 Begin Practice');
    await quickStartFocus(page);
    await riseSkipReflectionToIdle(page);
    await expectFocusSessionInactive(page);
    await expect(begin).toBeVisible({ timeout: 15_000 });

    await ensureHomeV2TopBarExpanded(page);
    const notif = page.getByTestId('yin-in-app-notifications-entry');
    const notifFallback = page.getByTestId('ft-home-v2-topbar-notifications');
    const notifEntry = (await notif.isVisible().catch(() => false))
      ? notif
      : notifFallback;
    await expectClickableAndVisible(page, notifEntry, 'H-94 Notifications', {
      kind: 'panelOpen',
      locator: page.getByTestId('in-app-notification-center-panel'),
      timeoutMs: 8_000
    });
    await page.getByTestId('in-app-notification-close').click({ timeout: 3_000 }).catch(() => page.keyboard.press('Escape'));

    const sound = page.getByTestId('ft-home-v2-topbar-sound');
    await expectClickableAndVisible(page, sound, 'H-12 Sound', {
      kind: 'panelOpen',
      locator: page.locator('.ambient-soundscape__panel'),
      timeoutMs: 8_000
    });
    await page.keyboard.press('Escape');

    await page.getByTestId('ft-home-v2-topbar-settings').click();
    await expect(page.locator('#ft-wide-more-menu')).toBeVisible({
      timeout: 8_000
    });
    await expectMenuPreferencesWithoutDuplicateSignIn(page);
    await page.keyboard.press('Escape');

    await page.evaluate(() => {
      window.__wideIdleMoreMenu?.closeMenu?.();
    });
    const topToggle = page.getByTestId('ft-home-v2-topbar-toggle');
    if (await topToggle.getAttribute('aria-expanded') === 'true') {
      await topToggle.click();
    }
    const inventoryRows = await walkHomeSurfaceInventory(page, { confide: true });
    await assertMenuCatalogIntegrity(page);
    if (process.env.FT_SYNC_M5_CLOSEOUT_REPORT === '1') {
      const reportPath = path.join(AUDIT, 'home-layout-m5-closeout-report.md');
      const md = readFileSync(reportPath, 'utf8');
      writeFileSync(
        reportPath,
        patchM5CloseoutReportMarkdown(md, inventoryRows),
        'utf8'
      );
    }
  });

  test('menu integrity · wide catalog proxies unique and contracted', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await readyM5Shell(page);
    await assertMenuCatalogIntegrity(page);
    await page.locator('#ft-wide-more-btn').click();
    await expectMenuPreferencesWithoutDuplicateSignIn(page);
    expect(MENU_REACHABILITY.confide).toBeTruthy();
  });


  test('narrow viewport · full-page screenshots and issue list', async ({
    page
  }) => {
    const sizes = [
      { w: 1024, h: 700, file: 'home-layout-m5-narrow-1024x700.png' },
      { w: 900, h: 640, file: 'home-layout-m5-narrow-900x640.png' }
    ];
    const report = [];
    for (const { w, h, file } of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await readyM5Shell(page);
      await page.screenshot({
        path: path.join(AUDIT, file),
        fullPage: true
      });
      const issues = await collectNarrowViewportIssues(page);
      report.push({ size: `${w}×${h}`, issues });
    }
    await page.evaluate((payload) => {
      window.__ftM5NarrowReport = payload;
    }, report);
    expect(report.length).toBe(2);
  });
});