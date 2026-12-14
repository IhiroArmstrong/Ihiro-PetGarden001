/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = path.join(__dirname, '../docs/audit');

test.describe.configure({ retries: 0 });
test.setTimeout(120_000);

test('narrow layout screenshots for Where copy + direction banner', async ({ page }) => {
  for (const { w, h, file, showBanner } of [
    { w: 1024, h: 700, file: 'home-v2-narrow-layout-1024x700.png', showBanner: false },
    { w: 900, h: 640, file: 'home-v2-narrow-layout-900x640.png', showBanner: true }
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
      const banner = page.getByTestId('today-direction-options-banner');
      await banner.waitFor({ state: 'visible', timeout: 8_000 });
      await expect(banner).toContainText('updated');
      const layout = await page.evaluate(() => {
        const bannerEl = document.querySelector('[data-testid="today-direction-options-banner"]');
        const stage = document.getElementById('sprite-stage');
        const left = document.getElementById('ft-home-v2-left');
        if (!bannerEl || !stage || !left) return null;
        const b = bannerEl.getBoundingClientRect();
        const st = stage.getBoundingClientRect();
        const lr = left.getBoundingClientRect();
        return { banner: { x: b.x, right: b.right }, stage: { x: st.x }, left: { x: lr.x, right: lr.right } };
      });
      expect(layout).toBeTruthy();
      expect(layout.banner.right).toBeLessThanOrEqual(layout.stage.x + 4);
      expect(layout.banner.x).toBeGreaterThanOrEqual(layout.left.x - 4);
      expect(layout.banner.right).toBeLessThanOrEqual(layout.left.right + 4);
    } else {
      const dismiss = page.getByTestId('today-direction-options-banner-dismiss');
      if (await dismiss.isVisible().catch(() => false)) await dismiss.click();
    }
    await page.screenshot({ path: path.join(AUDIT, file), fullPage: true });
  }
});
