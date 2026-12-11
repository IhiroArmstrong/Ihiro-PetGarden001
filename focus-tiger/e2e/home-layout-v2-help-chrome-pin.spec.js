/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

const AUDIT = 'docs/audit';

/** @param {import('@playwright/test').Page} page */
function helpCenter(page) {
  return page.locator('[data-testid=help-center]:not([hidden])');
}

/** @param {import('@playwright/test').Page} page */
function purposeCard(page) {
  return page.locator('#onboarding-app-purpose:not([hidden])');
}

/**
 * Legacy ? / compass must stay in the clipped heatmap cluster (not body-fixed) in v2.
 * @param {import('@playwright/test').Page} page
 */
async function expectLegacyHelpChromeNotPinnedToBody(page) {
  const state = await page.evaluate(() => {
    const help = document.getElementById('onboarding-hint-help');
    const center = document.getElementById('onboarding-hint-help-center');
    const cluster = document.getElementById('weekly-practice-heatmap-cluster');
    const parentOk = (el) =>
      el &&
      el.parentElement !== document.body &&
      el.style.position !== 'fixed';
    return {
      helpFixed: help?.style.position === 'fixed',
      centerFixed: center?.style.position === 'fixed',
      inCluster:
        Boolean(cluster?.contains(help)) && Boolean(cluster?.contains(center)),
      parentOk: parentOk(help) && parentOk(center)
    };
  });
  expect(state.parentOk).toBe(true);
  expect(state.helpFixed).toBe(false);
  expect(state.centerFixed).toBe(false);
}

test.describe('home layout v2 Help Center chrome pin', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('v2: Where compass opens Help Center without floating legacy ? / compass', async ({
    page
  }) => {
    await openFreshProductShell(page, {
      path: '/?product=1&homeLayout=v2&flowerWelcome=0'
    });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });

    const compass = page.locator('.ft-home-v2-where-compass');
    await expect(compass).toBeVisible({ timeout: 12_000 });
    await compass.click();
    await expect(helpCenter(page)).toBeVisible({ timeout: 8_000 });
    await expectLegacyHelpChromeNotPinnedToBody(page);
    const yinVisible = await page.evaluate(() => {
      const stage = document.getElementById("sprite-stage");
      const overlay = document.getElementById("sprite-overlay");
      const dim = document.getElementById("help-center-backdrop");
      if (!stage || !overlay) return { ok: false };
      const r = stage.getBoundingClientRect();
      const cs = overlay.ownerDocument.defaultView.getComputedStyle(overlay);
      const dcs = dim ? overlay.ownerDocument.defaultView.getComputedStyle(dim) : null;
      const paper = document.getElementById("ft-home-v2-center-stage");
      const imgOk = [...overlay.querySelectorAll("img")].some(
        (img) => img.naturalWidth > 80 && overlay.ownerDocument.defaultView.getComputedStyle(img).opacity === "1"
      );
      return {
        ok: r.width > 80 && r.height > 80,
        opacity: cs.opacity,
        dimBg: dcs ? dcs.backgroundColor : null,
        dimFilter: dcs ? dcs.backdropFilter || dcs.webkitBackdropFilter : null,
        paperParent: paper ? paper.parentElement?.id : null,
        imgOk
      };
    });
    expect(yinVisible.ok).toBe(true);
    expect(Number(yinVisible.opacity)).toBeGreaterThan(0);
    expect(yinVisible.dimFilter === "none" || yinVisible.dimFilter === "").toBeTruthy();
    expect(yinVisible.paperParent).toBe("app");
    expect(yinVisible.imgOk).toBe(true);

    await page.screenshot({
      path: `${AUDIT}/home-layout-left-help-center-open-v2-1280x800.png`,
      fullPage: true
    });

    await page.keyboard.press('Escape');
    await expect(helpCenter(page)).toHaveCount(0);
    await expectLegacyHelpChromeNotPinnedToBody(page);
    await page.screenshot({
      path: `${AUDIT}/home-layout-left-help-center-closed-v2-1280x800.png`,
      fullPage: true
    });
  });

  test('v2: Where ? opens purpose without floating legacy chrome', async ({
    page
  }) => {
    await openFreshProductShell(page, {
      path: '/?product=1&homeLayout=v2&flowerWelcome=0'
    });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/, {
      timeout: 15_000
    });

    const help = page.locator('.ft-home-v2-where-help');
    await expect(help).toBeVisible({ timeout: 12_000 });
    await help.click();
    await expect(purposeCard(page)).toBeVisible({ timeout: 8_000 });
    await expectLegacyHelpChromeNotPinnedToBody(page);
    await page.screenshot({
      path: `${AUDIT}/home-layout-left-purpose-from-where-v2-1280x800.png`,
      fullPage: true
    });
  });

  test('legacy home: Help Center still pins ? beside compass on overlay', async ({
    page
  }) => {
    await openFreshProductShell(page, {
      path: '/?product=1&homeLayout=off&flowerWelcome=0'
    });
    await dismissColdStartOverlay(page);
    await expect(page.locator('body')).not.toHaveClass(/ft-home-layout-v2/);

    const beside = page.locator('[data-testid=idle-help-center-beside]');
    await expect(beside).toBeVisible({ timeout: 12_000 });
    await beside.click();
    await expect(helpCenter(page)).toBeVisible({ timeout: 8_000 });

    const pinned = await page.evaluate(() => {
      const help = document.getElementById('onboarding-hint-help');
      const center = document.getElementById('onboarding-hint-help-center');
      return {
        helpOnBody: help?.parentElement === document.body,
        centerOnBody: center?.parentElement === document.body,
        helpFixed: help?.style.position === 'fixed',
        centerFixed: center?.style.position === 'fixed'
      };
    });
    expect(pinned.helpOnBody).toBe(true);
    expect(pinned.centerOnBody).toBe(true);
    expect(pinned.helpFixed).toBe(true);
    expect(pinned.centerFixed).toBe(true);
    await page.screenshot({
      path: `${AUDIT}/home-layout-left-classic-help-center-open-1280x800.png`,
      fullPage: true
    });
  });
});