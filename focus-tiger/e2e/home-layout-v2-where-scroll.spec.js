/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

const AUDIT = 'docs/audit';

test.describe('home v2 Where card scroll hold', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('scroll to bottom stays, then scroll to 0 shows the intro', async ({
    page
  }) => {
    await openFreshProductShell(page, {
      query: { homeLayout: 'v2' }
    });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });

    const scroll = page.locator('.ft-home-v2-where-detail-scroll');
    await expect(scroll).toBeVisible({ timeout: 15_000 });

    const overflow = await scroll.evaluate((el) =>
      Math.max(0, el.scrollHeight - el.clientHeight)
    );
    expect(overflow, 'Where card should overflow').toBeGreaterThan(20);
    await expect
      .poll(
        async () =>
          scroll.evaluate((el) => {
            el.scrollTop = el.scrollHeight;
            el.dispatchEvent(new Event('scroll'));
            return el.scrollTop;
          }),
        { timeout: 5_000 }
      )
      .toBeGreaterThan(20);

    await page.evaluate(() => new Promise((r) => setTimeout(r, 2000)));
    const stillBottom = await scroll.evaluate((el) => el.scrollTop);
    expect(stillBottom).toBeGreaterThan(20);
    await expect(page.getByTestId('practice-paper')).toBeVisible();
    await page.screenshot({
      path: `${AUDIT}/home-layout-left-where-scrolled-goals-paper-1280x800.png`
    });

    await scroll.evaluate((el) => {
      el.scrollTop = 0;
      el.dispatchEvent(new Event('scroll'));
    });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 1500)));
    const atTop = await scroll.evaluate((el) => el.scrollTop);
    expect(atTop).toBeLessThanOrEqual(1);

    const intro = page.getByTestId('growth-journey-detail-not-level');
    await expect(intro).toBeVisible();
    await expect(intro).toContainText(/This is not a level/i);
    await page.screenshot({
      path: `${AUDIT}/home-layout-left-where-scrolled-top-intro-1280x800.png`
    });
    await page.screenshot({
      path: `${AUDIT}/home-layout-left-where-no-lotus-idle-1280x800.png`
    });
  });
});
