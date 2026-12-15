/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 *
 * E2E helpers for home layout v2 (default on PO 2026-12-12).
 * Legacy `?homeLayout=off` keeps old FAB / three-ball / menu sign-in paths.
 */

import { expect } from '@playwright/test';

/** Idle sit / begin entry selectors in preference order. */
export const IDLE_SIT_ENTRY_SELECTORS = Object.freeze([
  '#ft-home-begin-practice',
  '#ft-wide-home-sit',
  '#ft-narrow-home-sit',
  '#btn-focus'
]);

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<boolean>}
 */
export async function isHomeLayoutV2Active(page) {
  return page
    .locator('body.ft-home-layout-v2')
    .count()
    .then((n) => n > 0);
}

/**
 * Waits until product idle chrome exposes any sit/begin entry (v2 center CTA or legacy balls/pill).
 * @param {import('@playwright/test').Page} page
 * @param {number} [timeoutMs]
 */
export async function expectIdleSitEntryVisible(page, timeoutMs = 15_000) {
  await expect(async () => {
    for (const selector of IDLE_SIT_ENTRY_SELECTORS) {
      const loc = page.locator(selector);
      if (await loc.isVisible().catch(() => false)) return;
    }
    throw new Error('idle sit/begin entry not visible');
  }).toPass({ timeout: timeoutMs });
}

/**
 * Expand v2 top bar so Support / Favorites / notifications in the expand group are visible.
 * @param {import('@playwright/test').Page} page
 */
export async function ensureHomeV2TopBarExpanded(page) {
  if (!(await isHomeLayoutV2Active(page))) return;
  const expandGroup = page.getByTestId('ft-home-v2-topbar-expand-group');
  if (await expandGroup.isVisible().catch(() => false)) return;
  const toggle = page.getByTestId('ft-home-v2-topbar-toggle');
  await expect(toggle).toBeVisible({ timeout: 8_000 });
  await toggle.click();
  await expect(expandGroup).toBeVisible({ timeout: 8_000 });
}

/**
 * Locator for the user-visible Support entry (top bar chip on v2, FAB on legacy).
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<import('@playwright/test').Locator>}
 */
export async function resolveIdleSupportEntryLocator(page) {
  if (await isHomeLayoutV2Active(page)) {
    await ensureHomeV2TopBarExpanded(page);
    return page.getByTestId('ft-home-v2-topbar-support');
  }
  return page.locator('#yin-support-fab');
}

/**
 * Opens Support modal from idle home (v2 top bar or legacy FAB).
 * @param {import('@playwright/test').Page} page
 */
export async function clickIdleSupportEntry(page) {
  if (await isHomeLayoutV2Active(page)) {
    await ensureHomeV2TopBarExpanded(page);
    const support = page.getByTestId('ft-home-v2-topbar-support');
    await expect(support).toBeVisible({ timeout: 8_000 });
    await support.click();
  } else {
    await page.locator('#yin-support-fab').click();
  }
  await expect(page.locator('#yin-support-modal')).toHaveClass(/is-visible/, {
    timeout: 8_000
  });
}