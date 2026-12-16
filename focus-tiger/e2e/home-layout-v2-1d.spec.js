/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { expectClickTargetReady } from './helpers/expect-clickable-and-visible.js';
import { openFreshProductShell } from './helpers/product-shell.js';
import {
  clickIdleSupportEntry,
  ensureHomeV2TopBarExpanded
} from './helpers/home-layout-v2-shell.js';

const HOME_LAYOUT_V2_KEY = 'focus-tiger.home-layout-v2.v1';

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

/**
 * @param {import('@playwright/test').Page} page
 * @param {string[]} regionIds
 */
async function expectRegionsClearOfSpriteStage(page, regionIds) {
  const report = await page.evaluate((ids) => {
    const overlap = (a, b) =>
      a.left < b.right - 0.5 &&
      a.right > b.left + 0.5 &&
      a.top < b.bottom - 0.5 &&
      a.bottom > b.top + 0.5;
    const stage = document.getElementById('sprite-stage');
    if (!stage) return { ok: false, reason: 'missing #sprite-stage' };
    const stageRect = stage.getBoundingClientRect();
    const hits = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el || el.hidden) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 0.5 || rect.height < 0.5) continue;
      if (overlap(rect, stageRect)) {
        hits.push({
          id,
          stage: {
            left: Math.round(stageRect.left),
            top: Math.round(stageRect.top),
            right: Math.round(stageRect.right),
            bottom: Math.round(stageRect.bottom)
          },
          region: {
            left: Math.round(rect.left),
            top: Math.round(rect.top),
            right: Math.round(rect.right),
            bottom: Math.round(rect.bottom)
          }
        });
      }
    }
    return { ok: hits.length === 0, hits, vw: innerWidth, vh: innerHeight };
  }, regionIds);

  expect(
    report.ok,
    `sprite-stage overlap: ${JSON.stringify(report)}`
  ).toBe(true);
}

test.describe('home layout v2 Phase 1d sprite yield + Support', () => {
  test('v2 off: legacy shell unchanged (no v2 body class)', async ({ page }) => {
    await openFreshProductShell(page, { query: { homeLayout: 'off' } });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);
  });

  test('v2 on desktop: side regions do not overlap #sprite-stage', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1100, height: 760 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('#sprite-stage')).toBeVisible({ timeout: 15_000 });
    await expectRegionsClearOfSpriteStage(page, [
      'ft-home-v2-left',
      'ft-home-v2-right',
      'ft-home-zone-memories'
    ]);
  });

  test('v2 on at 900px desktop band: columns stay outside sprite box', async ({
    page
  }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-v2-desktop/);
    await expectRegionsClearOfSpriteStage(page, [
      'ft-home-v2-left',
      'ft-home-v2-right'
    ]);
  });

  test('v2 on: Support entry opens modal (top bar; FAB hidden)', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1100, height: 760 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/);
    await ensureHomeV2TopBarExpanded(page);
    await expectClickTargetReady(
      page,
      page.getByTestId('ft-home-v2-topbar-support'),
      'Home v2 · Support top bar',
      { skipScroll: true }
    );
    await clickIdleSupportEntry(page);
    await expect(page.locator('#yin-support-modal.is-visible')).toBeVisible({
      timeout: 8_000
    });
  });

  test('v2 on after cold start dismiss: sprite visible with layout chrome', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1100, height: 760 });
    await openFreshProductShell(page);
    await dismissColdStartOverlay(page);
    await enableHomeLayoutV2OnPage(page);
    await expect(page.locator('#sprite-stage')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/);
  });
});