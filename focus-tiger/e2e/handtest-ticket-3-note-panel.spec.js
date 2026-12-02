/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentences · ticket 3 (note panel).
 * Rows: 3 keep other windows · 5 Voice in note · 17 track list reachable.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { openFreshProductShell } from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

async function readyIdle(page) {
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);
}

async function openNotePanel(page) {
  const note = page.locator('.ambient-soundscape__mute');
  await expect(note).toBeVisible({ timeout: 15_000 });
  await note.click({ force: true });
  await expect(page.locator('.ambient-soundscape__panel')).toBeVisible({
    timeout: 5_000
  });
}

test('row 3: opening the note does not close collections', async ({ page }) => {
  await readyIdle(page);
  const enter = page.locator('[data-testid=ft-home-memorabilia-enter]');
  await expect(enter).toBeVisible({ timeout: 15_000 });
  await enter.click();
  const panel = page.locator('#yin-coin-panel');
  await expect(panel).toBeVisible({ timeout: 3_000 });
  await expect(panel).not.toHaveAttribute('hidden');
  await openNotePanel(page);
  await expect(panel).toBeVisible({ timeout: 1_000 });
  await expect(panel).not.toHaveAttribute('hidden');
});

test('row 5 + 17: Voice toggle and track list are in the note panel', async ({
  page
}) => {
  await readyIdle(page);
  await openNotePanel(page);
  await expect(page.locator('.ambient-soundscape__track').first()).toBeVisible({
    timeout: 5_000
  });
  await expect(page.locator('#system-tts-announcements-toggle')).toBeVisible();
});
