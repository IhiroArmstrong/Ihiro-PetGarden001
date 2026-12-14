/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = path.join(__dirname, '../docs/audit');

test.describe.configure({ retries: 0 });
test.setTimeout(120_000);

test('narrow layout screenshots for Where copy + direction banner', async ({ page }) => {
  for (const { w, h, file, showBanner } of [
    { w: 1024, h: 700, file: 'home-layout-m5-narrow-1024x700.png', showBanner: false },
    { w: 900, h: 640, file: 'home-layout-m5-narrow-900x640.png', showBanner: true }
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await openFreshProductShell(page, { query: { product: '1', flowerWelcome: '0', confide: '1', homeLayout: 'v2' } });
    await dismissColdStartOverlay(page);
    const landscape = page.getByTestId('landscape-suggest-dismiss');
    if (await landscape.isVisible().catch(() => false)) await landscape.click();
    if (showBanner) {
      await page.evaluate(() => {
        localStorage.setItem('focus-tiger.cold-start-goal-options-seen.v1', '0');
        window.__todayDirectionOptionsBanner?.sync?.();
      });
      await page.getByTestId('today-direction-options-banner').waitFor({ state: 'visible', timeout: 8_000 });
    } else {
      const dismiss = page.getByTestId('today-direction-options-banner-dismiss');
      if (await dismiss.isVisible().catch(() => false)) await dismiss.click();
    }
    await page.screenshot({ path: path.join(AUDIT, file), fullPage: true });
  }
});
