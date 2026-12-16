/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

async function openSoundPanel(page) {
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);
  const v2Note = page.getByTestId('ft-home-v2-topbar-sound');
  const legacyNote = page.locator('.ambient-soundscape__mute');
  if (await v2Note.isVisible().catch(() => false)) {
    await v2Note.click();
  } else {
    await expect(legacyNote).toBeVisible({ timeout: 15_000 });
    await legacyNote.click();
  }
  await expect(page.locator('.ambient-soundscape__panel')).toBeVisible({
    timeout: 5_000
  });
}

test('soundscape music list sits above the local upload row', async ({ page }) => {
  await openSoundPanel(page);
  const order = await page.evaluate(() => {
    const scroll = document.querySelector('.ambient-soundscape__panel-scroll');
    return [...(scroll?.children || [])].map((el) => el.className);
  });
  const tracks = order.findIndex((c) => c.includes('ambient-soundscape__tracks'));
  const upload = order.findIndex((c) =>
    c.includes('ambient-soundscape__upload-row')
  );
  expect(tracks).toBeGreaterThanOrEqual(0);
  expect(upload).toBeGreaterThan(tracks);
  const tracksBox = await page.evaluate(() => {
    const el = document.querySelector('.ambient-soundscape__tracks');
  return el?.getBoundingClientRect().height ?? 0;
  });
  expect(tracksBox).toBeGreaterThan(40);
  await expect(page.locator('.ambient-soundscape__track').first()).toBeVisible();
});
