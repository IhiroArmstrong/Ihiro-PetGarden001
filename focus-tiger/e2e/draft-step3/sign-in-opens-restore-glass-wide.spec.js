/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DRAFT · automation step 3 — not in test:pr-smoke.
 * TRACKER: TEST_TRACKER.md · T93 D6 Sign in 可发现性 · tracker-entries/feature-t93-sign-in-discoverability.md
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from '../helpers/cold-start-overlay.js';
import { openFreshProductShell } from '../helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('v2 top bar Sign in opens email restore glass (step 1 email only)', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  const signInBtn = page.getByTestId('ft-home-v2-topbar-sign-in');
  await expect(signInBtn).toBeVisible({ timeout: 5_000 });
  await signInBtn.click();

  const panel = page.getByTestId('email-journey-restore-panel');
  await expect(panel).toBeVisible({ timeout: 1_000 });
  await expect(panel).toHaveAttribute('data-ft-glass-card', '1');
  await expect(page.getByTestId('email-journey-restore-email')).toBeVisible();
  await expect(page.getByTestId('email-journey-restore-send')).toBeVisible();
  await expect(page.getByTestId('email-journey-restore-code')).toBeHidden();

  const panelText = ((await panel.innerText()) || '').replace(/\s+/g, ' ');
  expect(panelText, 'no Back to Preferences on Sign in glass').not.toMatch(
    /Back to preferences/i
  );
});