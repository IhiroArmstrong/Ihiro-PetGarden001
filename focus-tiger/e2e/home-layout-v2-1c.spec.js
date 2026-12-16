/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

/** Playwright painted rows — not HTML [hidden] (gated rows must not paint). */
const RIGHT_VISIBLE_ROW =
  '#ft-home-v2-right button.ft-home-v2-right-row:visible';

test.describe('home layout v2 Phase 1c right rail', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('v2 off: quiet-together preview hidden', async ({ page }) => {
    await openFreshProductShell(page, { query: { homeLayout: 'off' } });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);
    await expect(page.getByTestId('ft-home-preview-quiet-together')).toBeHidden();
  });

  test('v2 on, default: sit with yin visible and clickable; thought drop not painted', async ({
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
    await expect(thoughtDrop).toBeHidden();
    await expect(page.locator('#confide-ear-chrome')).toBeHidden();

    await expect(page.locator(RIGHT_VISIBLE_ROW).first()).toHaveAttribute(
      'data-testid',
      'ft-home-v2-skeleton-right-sit-yin'
    );
    await expect(
      page.locator(
        `${RIGHT_VISIBLE_ROW}[data-testid="ft-home-v2-skeleton-right-thought-drop"]`
      )
    ).toHaveCount(0);

    await sitYin.click();
    await expect(page.getByTestId('quiet-together-panel')).toBeVisible({
      timeout: 8_000
    });
  });

  test('v2 on, confide=1: ear visible; thought drop still not painted; sit with yin clickable', async ({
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
    // Web product mount: harness may open Confide via ear, not by painting the gated row.
    await expect(thoughtDrop).toBeHidden();

    const shown = page.locator(RIGHT_VISIBLE_ROW);
    await expect(shown.first()).toHaveAttribute(
      'data-testid',
      'ft-home-v2-skeleton-right-sit-yin'
    );
    await expect(
      page.locator(
        `${RIGHT_VISIBLE_ROW}[data-testid="ft-home-v2-skeleton-right-thought-drop"]`
      )
    ).toHaveCount(0);

    await sitYin.click();
    await expect(page.getByTestId('quiet-together-panel')).toBeVisible({
      timeout: 8_000
    });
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
    await expect(page.getByTestId('ft-home-v2-skeleton-right-thought-drop')).toBeHidden();
  });
});
