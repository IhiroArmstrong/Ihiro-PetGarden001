/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';
import {
  MAIN_WINDOW_MIN_HEIGHT_PX,
  MAIN_WINDOW_MIN_WIDTH_PX
} from '../desktop/windowLayout/windowLayoutPolicy.js';

/**
 * Smallest regular Electron main window after PR-2 (520×640).
 * Must still be wide chrome: radial / group list + Sign in pin.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name === 'local-acceptance',
    'CI / smoke use the chromium project'
  );
});

test('520×640 min main window shows wide radial, group list, and Sign in', async ({
  page
}) => {
  await page.setViewportSize({
    width: MAIN_WINDOW_MIN_WIDTH_PX,
    height: MAIN_WINDOW_MIN_HEIGHT_PX
  });
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);

  const size = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight
  }));
  expect(size.innerWidth).toBe(MAIN_WINDOW_MIN_WIDTH_PX);
  expect(size.innerHeight).toBe(MAIN_WINDOW_MIN_HEIGHT_PX);

  await expect(page.locator('#ft-wide-more-btn')).toBeVisible();
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open at 520×640').toBe(true);

  const radial = page.locator('#ft-wide-more-radial:not([hidden])');
  await expect(radial.or(page.locator('#ft-wide-more-menu:not([hidden])')).first()).toBeVisible();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PRACTICE');
  await expect(page.locator('#ft-wide-more-menu')).toBeVisible();
  await expect(
    page.locator(
      '#ft-wide-more-menu .ft-wide-more__section-header[data-group="MENU_GROUP_PRACTICE"]'
    )
  ).toBeVisible();
  await expect(page.locator('#ft-wide-more-menu [data-proxy="account"]')).toBeVisible();
});
