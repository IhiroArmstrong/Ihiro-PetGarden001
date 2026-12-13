/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

test.describe('home layout v2 Phase 2', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('v2 off: bottom journey strip and aggregate line absent', async ({
    page
  }) => {
    await openFreshProductShell(page, { query: { homeLayout: 'off' } });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);
    await expect(page.getByTestId('ft-home-v2-left-aggregate')).toHaveCount(0);
    await expect(page.getByTestId('ft-home-v2-journey-strip')).toHaveCount(0);
    await expect(page.getByTestId('ft-home-v2-favorites-shortcut')).toHaveCount(
      0
    );
  });

  test('v2 on (product default): bottom journey strip visible; no home CTA favorites chip', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });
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

    // H-78 home-CTA favorites chip is not mounted (see syncFavoritesShortcut in homeLayoutV2Phase2.js).
    await expect(page.getByTestId('ft-home-v2-favorites-shortcut')).toHaveCount(
      0
    );
  });
});