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

/**
 * Wide ⋯ pin: Sign in must render when any radial group opens.
 * A later `const storage` in the same loop used to shadow the pin's binding.
 */
test('wide sign-in pin is visible without a render error', async ({ page }) => {
  /** @type {string[]} */
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  const guardHits = attachAppConsoleGuard(page);

  await page.setViewportSize({ width: 1280, height: 900 });
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);

  if (await page.locator('body.ft-home-layout-v2').count()) {
    const signIn = page.getByTestId('ft-home-v2-topbar-sign-in');
    await expect(signIn).toBeVisible({ timeout: 8_000 });
    const pinFailures = consoleErrors.filter((line) =>
      line.includes('sign-in pin render failed')
    );
    expect({
      pinFailures,
      unexpected: unexpectedAppErrors(guardHits).map((hit) => hit.text)
    }).toEqual({
      pinFailures: [],
      unexpected: []
    });
    return;
  }

  /** @type {number[]} */
  const counts = [];
  /** @type {boolean[]} */
  const visible = [];
  for (const groupKey of ['MENU_GROUP_PRACTICE', 'MENU_GROUP_RECORDS']) {
    const opened = await openWideMoreMenuIfPresent(page);
    expect(opened, 'wide ⋯ must open').toBe(true);
    await expandWideMoreMenuGroup(page, groupKey);
    const row = page.locator('#ft-wide-more-menu [data-proxy="account"]');
    counts.push(await row.count());
    visible.push(await row.first().isVisible().catch(() => false));
    await page.evaluate(() => {
      window.__wideIdleMoreMenu?.closeMenu?.();
    });
  }

  const pinFailures = consoleErrors.filter((line) =>
    line.includes('sign-in pin render failed')
  );
  expect({
    counts,
    visible,
    pinFailures,
    unexpected: unexpectedAppErrors(guardHits).map((hit) => hit.text)
  }).toEqual({
    counts: [1, 1],
    visible: [true, true],
    pinFailures: [],
    unexpected: []
  });
});
