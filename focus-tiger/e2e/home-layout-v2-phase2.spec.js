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

test.describe('home layout v2 D5 journey menu', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('fresh user hides the quiet entry; three practice days reveal the four-item menu', async ({
    page
  }) => {
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await expect(page.getByTestId('ft-home-v2-journey-strip')).toBeVisible({
      timeout: 12_000
    });
    await expect(page.getByTestId('ft-home-v2-journey-menu-open')).toBeHidden();

    await page.evaluate(() => {
      const pad = (n) => String(n).padStart(2, '0');
      const keyOf = (d) =>
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const shift = (delta) => {
        const d = new Date();
        d.setDate(d.getDate() + delta);
        return keyOf(d);
      };
      localStorage.setItem(
        'focus-tiger.practice-days.v1',
        JSON.stringify({
          days: [
            { date: shift(-2), totalMinutes: 12 },
            { date: shift(-1), totalMinutes: 12 },
            { date: shift(0), totalMinutes: 12 }
          ]
        })
      );
    });
    await page.reload();
    await dismissColdStartOverlay(page);

    const entry = page.getByTestId('ft-home-v2-journey-menu-open');
    await expect(entry).toBeVisible({ timeout: 12_000 });
    await entry.click();
    const menu = page.getByTestId('ft-home-v2-journey-menu');
    await expect(menu).toBeVisible();
    await expect(page.getByTestId('ft-home-v2-journey-menu-explain')).toBeVisible();
    await expect(page.getByTestId('ft-home-v2-journey-menu-lotus')).toBeVisible();
    await expect(page.getByTestId('ft-home-v2-journey-menu-honesty')).toBeVisible();
    await expect(page.getByTestId('ft-home-v2-journey-menu-paper')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await entry.click();
    await page.getByTestId('ft-home-v2-journey-menu-explain').click();
    const explain = page.getByTestId('ft-home-v2-journey-explain');
    await expect(explain).toBeVisible();
    await expect(explain).toContainText('not levels');
    await page.getByTestId('ft-home-v2-journey-explain-close').click();
    await expect(explain).toBeHidden();

    await entry.click();
    await page.getByTestId('ft-home-v2-journey-menu-honesty').click();
    await expect(page.locator('#honesty-check-in')).toBeVisible({ timeout: 8_000 });
    await page.mouse.click(24, 420);
    await expect(page.locator('#honesty-check-in')).toBeHidden({ timeout: 8_000 });

    await entry.click();
    await page.getByTestId('ft-home-v2-journey-menu-lotus').click();
    await expect(
      page
        .locator('#practice-imprint-card.is-open')
        .or(page.getByTestId('growth-journey-detail-lifetime'))
    ).toBeVisible({ timeout: 8_000 });
    if (await page.locator('#practice-imprint-card.is-open').isVisible()) {
      await page.locator('#practice-imprint-card-backdrop').click();
      await expect(page.locator('#practice-imprint-card.is-open')).toBeHidden({
        timeout: 8_000
      });
    }

    await entry.click();
    await page.getByTestId('ft-home-v2-journey-menu-paper').click();
    await expect(page.getByTestId('practice-paper')).toBeVisible({ timeout: 8_000 });
  });

  test('Japanese explanation copy stays readable on the wide strip', async ({
    page
  }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem('focus-tiger.locale.v1', 'ja');
      } catch {
        /* ignore */
      }
    });
    await openFreshProductShell(page);
    await page.evaluate(() => {
      const pad = (n) => String(n).padStart(2, '0');
      const keyOf = (d) =>
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const shift = (delta) => {
        const d = new Date();
        d.setDate(d.getDate() + delta);
        return keyOf(d);
      };
      localStorage.setItem('focus-tiger.locale.v1', 'ja');
      localStorage.setItem(
        'focus-tiger.practice-days.v1',
        JSON.stringify({
          days: [
            { date: shift(-2), totalMinutes: 12 },
            { date: shift(-1), totalMinutes: 12 },
            { date: shift(0), totalMinutes: 12 }
          ]
        })
      );
    });
    await page.reload();
    await dismissColdStartOverlay(page);
    await page.getByTestId('ft-home-v2-journey-menu-open').click();
    await page.getByTestId('ft-home-v2-journey-menu-explain').click();
    await expect(page.getByTestId('ft-home-v2-journey-explain')).toContainText(
      '段階ではありません'
    );
  });
});