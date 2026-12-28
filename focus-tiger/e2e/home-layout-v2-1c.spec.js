/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

/** Playwright painted rows — not HTML [hidden] (other gated rows may still carry hidden). */
const RIGHT_VISIBLE_ROW =
  '#ft-home-v2-right button.ft-home-v2-right-row:visible';

const RIGHT_ROW_ORDER = [
  'ft-home-v2-skeleton-right-sit-yin',
  'ft-home-v2-skeleton-right-thought-drop',
  'ft-home-v2-skeleton-right-guided',
  'ft-home-v2-skeleton-right-question',
  'ft-home-v2-skeleton-right-grounding'
];

async function expectFiveRightCardsVisible(page) {
  for (const id of RIGHT_ROW_ORDER) {
    await expect(page.getByTestId(id)).toBeVisible({ timeout: 10_000 });
  }
}

test.describe('home layout v2 Phase 1c right rail', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test('v2 off: quiet-together preview hidden', async ({ page }) => {
    await openFreshProductShell(page, { query: { homeLayout: 'off' } });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);
    await expect(page.getByTestId('ft-home-preview-quiet-together')).toBeHidden();
  });

  test('v2 on, default: five cards; thought drop opens panel; sit with yin opens five-step sit', async ({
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

    await expectFiveRightCardsVisible(page);

    const thoughtDrop = page.getByTestId('ft-home-v2-skeleton-right-thought-drop');
    await expect(thoughtDrop).not.toHaveAttribute('hidden');
    await expect(page.locator('#confide-ear-chrome')).toBeHidden();

    await expect(page.locator(RIGHT_VISIBLE_ROW).nth(1)).toHaveAttribute(
      'data-testid',
      'ft-home-v2-skeleton-right-thought-drop'
    );

    await thoughtDrop.click();
    await expect(page.getByTestId('confide-to-yin-card')).toBeVisible({
      timeout: 8_000
    });
    await page.getByTestId('confide-to-yin-close').click();
    await expect(page.getByTestId('confide-to-yin-card')).toBeHidden({
      timeout: 8_000
    });

    const sitYin = page.getByTestId('ft-home-v2-skeleton-right-sit-yin');
    await sitYin.click();
    // T134-K5: right-rail Sit with Yin opens the shared five-step SimpleSitUI.
    const simpleSit = page.locator('#simple-sit-overlay');
    await expect(simpleSit).toBeVisible({ timeout: 8_000 });
    await expect(simpleSit).toHaveAttribute('data-step', 'transition');
    await expect(page.getByTestId('quiet-together-panel')).toBeHidden();
    await expect(page.locator('#arrival-practice:visible')).toHaveCount(0);
    await simpleSit.locator('.simple-sit-close').click();
    await expect(simpleSit).toBeHidden({ timeout: 8_000 });
  });

  test('v2 on, confide=1: ear visible; five cards; thought drop opens panel', async ({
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

    await expectFiveRightCardsVisible(page);

    const thoughtDrop = page.getByTestId('ft-home-v2-skeleton-right-thought-drop');
    await expect(thoughtDrop).not.toHaveAttribute('hidden');

    await thoughtDrop.click();
    await expect(page.getByTestId('confide-to-yin-card')).toBeVisible({
      timeout: 8_000
    });

    const sitYin = page.getByTestId('ft-home-v2-skeleton-right-sit-yin');
    await sitYin.click();
    // T134-K5: right-rail Sit with Yin opens the shared five-step SimpleSitUI.
    const simpleSit = page.locator('#simple-sit-overlay');
    await expect(simpleSit).toBeVisible({ timeout: 8_000 });
    await expect(simpleSit).toHaveAttribute('data-step', 'transition');
    await expect(page.getByTestId('quiet-together-panel')).toBeHidden();
    await expect(page.locator('#arrival-practice:visible')).toHaveCount(0);
    await simpleSit.locator('.simple-sit-close').click();
    await expect(simpleSit).toBeHidden({ timeout: 8_000 });
  });

  test('v2 tablet: five cards including thought drop', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });
    await expect(page.locator('#ft-home-v2-right')).toBeVisible({
      timeout: 15_000
    });
    await expectFiveRightCardsVisible(page);
    await expect(
      page.getByTestId('ft-home-v2-skeleton-right-thought-drop')
    ).not.toHaveAttribute('hidden');
  });
});