/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 2 (Daily noticing remainder)
 * 句子应默认全部保存到本机
 * Measurable rewrite: Daily noticing Continue writes the typed line to the
 * on-device journal (`diary`), not only the day record.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

const JOURNAL_KEY = 'focus-tiger.growth-journal.v1';

async function openIdleDailyNoticing(page) {
  const more = page.locator('#ft-wide-more-btn');
  if (await more.isVisible().catch(() => false)) {
    const expanded = await more.getAttribute('aria-expanded');
    if (expanded !== 'true') await more.click();
  }
  await page.evaluate(() => {
    const menu = window.__wideIdleMoreMenu;
    menu?.setSuppressed?.(false);
    menu?.setIdle?.(true);
    menu?.openMenu?.();
  });
  const practice = page
    .locator(
      '#ft-wide-more-radial [data-group="MENU_GROUP_PRACTICE"], #ft-wide-more-menu .ft-wide-more__section-header[data-group="MENU_GROUP_PRACTICE"]'
    )
    .first();
  if (await practice.isVisible().catch(() => false)) {
    await practice.click();
  }
  const noticing = page.locator('[data-proxy="daily-noticing"]');
  await expect(noticing).toBeVisible({ timeout: 8_000 });
  await noticing.click();
}

test('row 2: Daily noticing Continue keeps the typed line on this device', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
  await openIdleDailyNoticing(page);
  await expect(page.locator('[data-testid="daily-noticing-card"]')).toBeVisible({
    timeout: 3_000
  });

  const token = `desk-quiet-${Date.now()}`;
  await page.locator('[data-testid="daily-noticing-input"]').fill(token);
  await page.locator('[data-testid="daily-noticing-continue"]').click();
  await expect(page.locator('[data-testid="daily-noticing-closing"]')).toBeVisible(
    { timeout: 1_000 }
  );

  const saved = await page.evaluate((key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      return null;
    }
  }, JOURNAL_KEY);

  const entries = Array.isArray(saved?.entries) ? saved.entries : [];
  const hit = entries.find(
    (row) => row && row.text === token && row.source === 'diary'
  );
  expect(
    hit,
    '句子应默认全部保存到本机（每日觉察临时句须进本机日记）'
  ).toBeTruthy();
});
