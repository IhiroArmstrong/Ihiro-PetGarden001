/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

const HOME_LAYOUT_V2_KEY = 'focus-tiger.home-layout-v2.v1';

/**
 * @param {import('@playwright/test').Page} page
 * @param {{ confide?: boolean }} [opts]
 */
async function enableHomeLayoutV2OnPage(page, opts = {}) {
  await page.evaluate(
    ({ key, confide }) => {
      localStorage.setItem(key, '1');
      if (confide) {
        const u = new URL(location.href);
        u.searchParams.set('confide', '1');
        history.replaceState(null, '', u.toString());
      }
      window.dispatchEvent(new Event('resize'));
    },
    { key: HOME_LAYOUT_V2_KEY, confide: Boolean(opts.confide) }
  );
  await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
    timeout: 15_000
  });
}

test.describe('home layout v2 Phase 1c right rail', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('v2 off: quiet-together preview hidden', async ({ page }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);
    await expect(page.getByTestId('ft-home-preview-quiet-together')).toBeHidden();
  });

  test('v2 on, confide off: first companion row opens quiet together panel', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('body')).toHaveClass(/ft-wide-park-secondary/);
    await expect(page.locator('#ft-home-zone-memories')).toBeVisible({
      timeout: 15_000
    });

    const quiet = page.getByTestId('ft-home-preview-quiet-together');
    await expect(quiet).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('ft-home-preview-confide')).toBeHidden();

    await expect(
      page.locator('.ft-home-zone-memories__list button:visible').first()
    ).toHaveAttribute('data-testid', 'ft-home-preview-quiet-together');

    await quiet.click();
    await expect(page.getByTestId('quiet-together-panel')).toBeVisible({
      timeout: 8_000
    });
  });

  test('v2 on, confide=1: confide preview is first visible row', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page, { confide: true });

    await expect(page.getByTestId('ft-home-preview-confide')).toBeVisible({
      timeout: 10_000
    });
    await expect(
      page.locator('.ft-home-zone-memories__list button:visible').first()
    ).toHaveAttribute('data-testid', 'ft-home-preview-confide');
  });

  test('v2 tablet: quiet-together preview visible in list', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('#ft-home-zone-memories')).toBeVisible({
      timeout: 15_000
    });
    await expect(page.getByTestId('ft-home-preview-quiet-together')).toBeVisible({
      timeout: 10_000
    });
  });
});
