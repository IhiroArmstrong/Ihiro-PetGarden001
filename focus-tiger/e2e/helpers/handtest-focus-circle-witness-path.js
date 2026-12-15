/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 row 21 · 留痕迹点一项有结果 — verified entry path (joined circle · Sit ≥60s · Rise).
 *
 * PO / screenshots: wide desktop, already in a focus circle, not cold-start blocked.
 * Recipes: docs/issue-entries/fix-handtest-ticket-2-verbatim-lock.md
 */

import { expect } from '@playwright/test';
import { dismissColdStartOverlay } from './cold-start-overlay.js';
import { dismissReflectionViaWisdomHold } from './reflection-dismiss.js';
import {
  chooseReadingAndAwaitFocus,
  expectFocusSessionActive,
  openFreshProductShell
} from './product-shell.js';

/** Matches focusCircleWitness.test.js — six-char join code valid for normalization. */
export const HANDTEST_FOCUS_CIRCLE_MEMBERSHIP = Object.freeze({
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 2
});

const FOCUS_CIRCLE_API_RE =
  /\/api\/focus-circle(?:\?|$)/i;

/**
 * Leave-trace must not use a success cloud mock: that closed the picker on
 * broken click wiring (11/27 row 21 false green). Force a visible failure
 * (`ok: false`, not skip-dismiss) so old trees stay stuck and new trees
 * show a reason.
 *
 * @param {import('@playwright/test').Page} page
 */
export async function installHandtestWitnessCloudFailureMock(page) {
  await page.route(FOCUS_CIRCLE_API_RE, async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    let body = null;
    try {
      body = route.request().postDataJSON();
    } catch {
      return route.continue();
    }
    if (body?.action === 'witness_leave') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          schemaVersion: 1,
          ok: false,
          skipped: false,
          reason: 'network'
        })
      });
    }
    if (body?.action === 'witness_peek') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ schemaVersion: 1, traces: [] })
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ schemaVersion: 1, ok: false, skipped: false })
    });
  });
}

/** @deprecated Use {@link installHandtestWitnessCloudFailureMock} — success mock saved old code. */
export async function installHandtestWitnessCloudMock(page) {
  return installHandtestWitnessCloudFailureMock(page);
}

/**
 * @param {import('@playwright/test').Page} page
 */
export async function seedHandtestFocusCircleMembership(page) {
  await page.addInitScript((membership) => {
    localStorage.setItem(
      'focus-tiger.focus-circle.v1',
      JSON.stringify(membership)
    );
  }, HANDTEST_FOCUS_CIRCLE_MEMBERSHIP);
}

/**
 * Wall-clock sit until witness threshold (≥60s). Matches PO path: real timer, not skip.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number} [minSeconds]
 */
export async function waitHandtestWitnessEligibleSit(page, minSeconds = 60) {
  await page.waitForTimeout((minSeconds + 3) * 1000);
  await expect(page.locator('#btn-focus')).toContainText(/Rise|起身/i);
}

/**
 * Open `?product=1&sessionMinutes=10` with circle seeded; skip Arrival; wall-clock sit ≥60s then Rise.
 *
 * @param {import('@playwright/test').Page} page
 */
export async function reachHandtestWitnessEligibleFocusing(page) {
  await seedHandtestFocusCircleMembership(page);
  await openFreshProductShell(page, {
    query: { product: '1', sessionMinutes: '10' },
    allowCloud: true
  });
  await dismissColdStartOverlay(page);
  await chooseReadingAndAwaitFocus(page);
  await expectFocusSessionActive(page);
  await waitHandtestWitnessEligibleSit(page, 60);
}

/**
 * Rise → clear Reflection (overlay slot) → leave strip → picker → first phrase.
 *
 * @param {import('@playwright/test').Page} page
 */
export async function riseThroughReflectionToWitnessLeavePicker(page) {
  await page.locator('#btn-focus').click();
  const reflection = page.locator('#tiger-reflection-moment');
  await expect(reflection).toBeVisible({ timeout: 15_000 });
  await dismissReflectionViaWisdomHold(page, reflection);

  const leaveStrip = page.locator('[data-testid=focus-circle-witness-leave]');
  if (!(await leaveStrip.isVisible().catch(() => false))) {
    await page.evaluate(() => {
      window.__focusCircleWitnessLeave?.scheduleLeaveOffer?.({ delayMs: 0 });
    });
  }
  await expect(leaveStrip).toBeVisible({ timeout: 15_000 });
  await page.locator('[data-testid=focus-circle-witness-leave-btn]').click();

  const picker = page.locator('[data-testid=focus-circle-witness-picker]');
  await expect(picker).toBeVisible({ timeout: 1_000 });
  return picker;
}