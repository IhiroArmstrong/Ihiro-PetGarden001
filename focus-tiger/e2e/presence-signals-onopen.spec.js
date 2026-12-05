/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  attachAppConsoleGuard,
  unexpectedAppErrors
} from './helpers/app-console-guard.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';

const ONOPEN_ERR = /Cannot read properties of undefined \(reading 'onOpen'\)/;

/**
 * Empty allow-list: this defect must fail the spec, not hide behind the
 * former presence-signals-handlers-missing exception.
 * @param {import('./helpers/app-console-guard.js').AppErrorHit[]} hits
 */
function onOpenHits(hits) {
  return unexpectedAppErrors(hits, []).filter((hit) => ONOPEN_ERR.test(hit.text));
}

test('wide: Presence signals row must not throw onOpen', async ({ page }) => {
  const hits = attachAppConsoleGuard(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);

  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBe(true);
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_RECORDS');
  await page.locator('#ft-wide-more-menu [data-proxy="presence-signals"]').click();

  await expect(page.locator('#presence-signals-panel')).toBeVisible({
    timeout: 8_000
  });
  expect(onOpenHits(hits).map((h) => h.text)).toEqual([]);
});

test('narrow: Presence signals row must not throw onOpen', async ({ page }) => {
  const hits = attachAppConsoleGuard(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);

  const grabber = page.locator(
    '.ft-narrow-grabber, #ft-narrow-options-grabber, [data-proxy="sheet"]'
  ).first();
  await expect(grabber).toBeVisible({ timeout: 8_000 });
  await grabber.click();
  await page
    .locator('#ft-narrow-options-drawer [data-proxy="presence-signals"]')
    .click();

  await expect(page.locator('#presence-signals-panel')).toBeVisible({
    timeout: 8_000
  });
  expect(onOpenHits(hits).map((h) => h.text)).toEqual([]);
});
