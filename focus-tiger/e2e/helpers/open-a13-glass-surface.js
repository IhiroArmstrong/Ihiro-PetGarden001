/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { expect } from '@playwright/test';
import { dismissColdStartOverlay } from './cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './product-shell.js';
import { MENU_REACHABILITY } from '../../src/core/menuReachabilityContract.js';
import { wideMoreMenuGroupForProxy } from '../../src/core/wideMenuRadialLayout.js';
import {
  clickIdleSupportEntry,
  isHomeLayoutV2Active
} from './home-layout-v2-shell.js';

/**
 * @param {import('@playwright/test').Page} page
 */
async function closeOpenPanels(page) {
  for (let n = 0; n < 3; n++) {
    await page.keyboard.press('Escape');
  }
  await page.evaluate(() => {
    window.__wideIdleMoreMenu?.setSuppressed?.(false);
    window.__wideIdleMoreMenu?.setIdle?.(true);
  });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {import('../../src/core/glassCardVisualSurfaces.js').A13GlassVisualSurface} surface
 */
/**
 * @param {import('@playwright/test').Page} page
 * @param {import('../../src/core/glassCardVisualSurfaces.js').A13GlassVisualSurface | null} [surface]
 */
export async function prepareIdleWideShell(page, surface = null) {
  await openFreshProductShell(page, {
    query: { ...(surface?.shellQuery || {}) }
  });
  await dismissColdStartOverlay(page);
  const landscape = page.getByTestId('landscape-suggest-dismiss');
  if (await landscape.isVisible().catch(() => false)) await landscape.click();
  const dismiss = page.getByTestId('today-direction-options-banner-dismiss');
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click({ timeout: 8_000 });
  }
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {import('../../src/core/glassCardVisualSurfaces.js').A13GlassVisualSurface} surface
 */
export async function openA13GlassSurface(page, surface) {
  await closeOpenPanels(page);

  if (surface.openKind === 'idle-chrome') {
    return;
  }

  if (surface.openKind === 'dev-hook') {
    const globalName = surface.devHookGlobal;
    expect(globalName, `${surface.id} devHookGlobal`).toBeTruthy();
    await page.evaluate((name) => {
      const ui = window[name];
      if (typeof ui?.openPanel === 'function') ui.openPanel();
      else if (typeof ui?.open === 'function') ui.open();
    }, globalName);
    const root = String(surface.rootSelector).split(',')[0].trim();
    const locator = page.locator(root).first();
    if (surface.qaHarnessRequired) {
      await expect(
        locator,
        `${surface.id} stays hidden for guests; Playwright must use FT_QA_BOOT=1 + ${JSON.stringify(surface.shellQuery || {})}`
      ).toBeVisible({ timeout: 8_000 });
    } else {
      await expect(locator).toBeVisible({ timeout: 8_000 });
    }
    return;
  }

  if (surface.openKind === 'support-fab') {
    await clickIdleSupportEntry(page);
    await expect(page.locator('#yin-support-modal.is-visible')).toBeVisible({
      timeout: 8_000
    });
    return;
  }

  if (surface.openKind === 'help-button') {
    const help = page.locator('#onboarding-hint-help');
    if (await isHomeLayoutV2Active(page)) {
      await help.evaluate((el) => {
        const prev = el.style.pointerEvents;
        el.style.pointerEvents = 'auto';
        /** @type {HTMLElement} */ (el).click();
        el.style.pointerEvents = prev;
      });
    } else {
      await help.click();
    }
    await expect(page.locator('#onboarding-app-purpose:not([hidden])')).toBeVisible({
      timeout: 8_000
    });
    return;
  }

  if (surface.openKind === 'sanctuary-nav') {
    await page.locator('#ft-sanctuary-nav-compass-fab').click();
    await expect(
      page.locator('#home-sanctuary-nav-fan-backdrop.is-visible')
    ).toBeVisible({ timeout: 8_000 });
    await expect(page.locator('#home-sanctuary-nav-fan.is-visible')).toHaveClass(
      /is-visible/
    );
    await expect(
      page.locator('#home-sanctuary-nav-fan .home-sanctuary-nav-fan__item').first()
    ).toBeVisible({ timeout: 8_000 });
    return;
  }

  const proxy = surface.menuProxy;
  if (!proxy) throw new Error(`A13 surface ${surface.id} missing menuProxy`);

  if (await openWideMoreMenuIfPresent(page)) {
    const groupKey = wideMoreMenuGroupForProxy(proxy);
    if (groupKey) await expandWideMoreMenuGroup(page, groupKey);
    const row = page.locator(`#ft-wide-more-menu [data-proxy="${proxy}"]`);
    await row.scrollIntoViewIfNeeded();
    await row.click();
  } else {
    throw new Error(`A13 ${surface.id}: wide ⋯ menu not available`);
  }

  const contract = MENU_REACHABILITY[proxy];
  const selector = contract?.resultSelector;
  expect(selector, `${surface.id} reachability`).toBeTruthy();
  await expect(page.locator(selector).first()).toBeVisible({ timeout: 12_000 });
}
