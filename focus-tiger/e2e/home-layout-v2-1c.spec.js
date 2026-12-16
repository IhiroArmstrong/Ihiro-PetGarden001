/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

/** Rows the product marks shown (hidden attr); not Playwright :visible — v2 CSS keeps [hidden] rows painted. */
const RIGHT_SHOWN_ROW =
  '#ft-home-v2-right button.ft-home-v2-right-row:not([hidden])';

test.describe('home layout v2 Phase 1c right rail', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('v2 off: quiet-together preview hidden', async ({ page }) => {
    await openFreshProductShell(page, { query: { homeLayout: 'off' } });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);
    await expect(page.getByTestId('ft-home-preview-quiet-together')).toBeHidden();
  });

  test('v2 on, confide off: first companion row opens quiet together panel', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });
    await expect(page.locator('body')).toHaveClass(/ft-wide-park-secondary/);
    await expect(page.locator('#ft-home-v2-right')).toBeVisible({
      timeout: 15_000
    });

    const sitYin = page.getByTestId('ft-home-v2-skeleton-right-sit-yin');
    const thoughtDrop = page.getByTestId('ft-home-v2-skeleton-right-thought-drop');
    await expect(sitYin).toBeVisible({ timeout: 10_000 });
    await expect(thoughtDrop).toHaveAttribute('hidden', '');

    await expect(page.locator(RIGHT_SHOWN_ROW).first()).toHaveAttribute(
      'data-testid',
      'ft-home-v2-skeleton-right-sit-yin'
    );

    await sitYin.click();
    await expect(page.getByTestId('quiet-together-panel')).toBeVisible({
      timeout: 8_000
    });
  });

  test('v2 on, confide=1: harness confide ear on; sit with yin leads right list (web)', async ({
    page
  }) => {
    await openFreshProductShell(page, { query: { confide: '1' } });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });
    await expect(page.locator('#ft-home-v2-right')).toBeVisible({
      timeout: 15_000
    });

    await expect(page.locator('#confide-ear-chrome')).toBeVisible({
      timeout: 10_000
    });

    const sitYin = page.getByTestId('ft-home-v2-skeleton-right-sit-yin');
    const thoughtDrop = page.getByTestId('ft-home-v2-skeleton-right-thought-drop');
    await expect(sitYin).toBeVisible({ timeout: 10_000 });
    // Web product mount: Thought Drop row uses isConfideUserVisible (harness does not unhide the row).
    await expect(thoughtDrop).toHaveAttribute('hidden', '');

    const shown = page.locator(RIGHT_SHOWN_ROW);
    await expect(shown.first()).toHaveAttribute(
      'data-testid',
      'ft-home-v2-skeleton-right-sit-yin'
    );
    await expect(
      page.locator(
        `${RIGHT_SHOWN_ROW}[data-testid="ft-home-v2-skeleton-right-thought-drop"]`
      )
    ).toHaveCount(0);
  });

  test('v2 tablet: quiet-together preview visible in list', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });
    await expect(page.locator('#ft-home-v2-right')).toBeVisible({
      timeout: 15_000
    });
    await expect(page.getByTestId('ft-home-v2-skeleton-right-sit-yin')).toBeVisible({
      timeout: 10_000
    });
  });
});