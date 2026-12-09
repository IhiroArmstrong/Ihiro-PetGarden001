/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

const HOME_LAYOUT_V2_KEY = 'focus-tiger.home-layout-v2.v1';
const MENU_FAVORITES_KEY = 'focus-tiger.menu-favorites.v1';

/**
 * @param {import('@playwright/test').Page} page
 */
async function enableHomeLayoutV2OnPage(page) {
  await page.evaluate((key) => {
    localStorage.setItem(key, '1');
    window.dispatchEvent(new Event('resize'));
  }, HOME_LAYOUT_V2_KEY);
  await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
    timeout: 15_000
  });
}

test.describe('home layout v2 Phase 2', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('v2 off: bottom journey strip and aggregate line absent', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.getByTestId('ft-home-v2-left-aggregate')).toHaveCount(0);
    await expect(page.getByTestId('ft-home-v2-journey-strip')).toHaveCount(0);
    await expect(page.getByTestId('ft-home-v2-favorites-shortcut')).toHaveCount(
      0
    );
  });

  test('v2 on: bottom journey strip visible; favorites only with storage', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('body')).toHaveClass(/ft-wide-park-secondary/);

    await expect(page.getByTestId('ft-home-v2-left-aggregate')).toBeVisible({
      timeout: 12_000
    });
    const bottom = page.getByTestId('ft-home-v2-journey-strip');
    await expect(bottom).toBeVisible({ timeout: 12_000 });
    const leftLine = page.locator(
      '#weekly-practice-heatmap-cluster > .growth-journey-home-line'
    );
    await expect(leftLine).toBeHidden();

    await expect(page.getByTestId('ft-home-v2-favorites-shortcut')).toHaveCount(
      0
    );

    await page.evaluate(
      ({ favKey, layoutKey }) => {
        localStorage.setItem(
          favKey,
          JSON.stringify({ itemIds: ['honesty-checkin'] })
        );
        localStorage.setItem(layoutKey, '1');
      },
      { favKey: MENU_FAVORITES_KEY, layoutKey: HOME_LAYOUT_V2_KEY }
    );
    await page.reload();
    await dismissColdStartOverlay(page);
    await expect(page.getByTestId('ft-home-v2-favorites-shortcut')).toBeVisible(
      { timeout: 12_000 }
    );
  });
});