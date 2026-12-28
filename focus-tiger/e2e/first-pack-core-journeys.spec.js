/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core wide (1280×800) new-user journeys J1–J6 on /?product=1.
 * Production build only (no DEV hooks), no page.clock, no test.skip.
 * Every test asserts zero pageerror and zero console.error.
 */

import { test, expect } from '@playwright/test';
import {
  chooseReadingAndOpenCompanion,
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';
import { ensureHomeV2TopBarExpanded } from './helpers/home-layout-v2-shell.js';
import { dismissReflectionViaWisdomHold } from './helpers/reflection-dismiss.js';

test.use({ viewport: { width: 1280, height: 800 } });

const BEGIN = '#ft-home-begin-practice';
const MENU = '#ft-wide-more-menu';

/** @type {WeakMap<import('@playwright/test').Page, string[]>} */
const errorsByPage = new WeakMap();

test.beforeEach(async ({ page }) => {
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push('pageerror: ' + (err instanceof Error ? err.message : String(err)));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console.error: ' + msg.text());
  });
  errorsByPage.set(page, errors);
});

test.afterEach(async ({ page }) => {
  expect(errorsByPage.get(page) ?? [], 'no pageerror / console.error').toEqual([]);
});

async function openHome(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await expect(page.locator(BEGIN)).toBeVisible({ timeout: 15_000 });
}

async function openDrawerRow(page, proxy) {
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ drawer must open').toBe(true);
  const row = page.locator(`${MENU} [data-proxy="${proxy}"]`);
  await row.scrollIntoViewIfNeeded();
  await expect(row).toBeVisible({ timeout: 5_000 });
  await row.click();
}

/**
 * @param {import('@playwright/test').Locator[]} locators
 */
async function boxesOf(locators) {
  const boxes = [];
  for (const loc of locators) {
    await expect(loc).toBeVisible();
    const box = await loc.boundingBox();
    expect(box, 'bounding box').toBeTruthy();
    boxes.push(box);
  }
  return boxes;
}

function overlaps(a, b) {
  return (
    a.x < b.x + b.width - 1 &&
    b.x < a.x + a.width - 1 &&
    a.y < b.y + b.height - 1 &&
    b.y < a.y + a.height - 1
  );
}

function expectNoPairwiseOverlap(boxes, label) {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(overlaps(boxes[i], boxes[j]), `${label}: #${i} overlaps #${j}`).toBe(false);
    }
  }
}

test('J2 EN ↔ JA live language switch on home, Preferences language and Help Center', async ({
  page
}) => {
  await openHome(page);
  await expect(page.locator(BEGIN)).toContainText(/Begin Practice/);

  await ensureHomeV2TopBarExpanded(page);
  await page.getByTestId('ft-home-v2-topbar-language').click();
  const langPanel = page.locator('#language-preference-panel');
  await expect(langPanel).toBeVisible({ timeout: 5_000 });
  await page.locator('#language-preference-ja').check();
  await expect(page.locator(BEGIN)).toContainText(/練習をはじめる/, { timeout: 5_000 });
  await page.locator('#language-preference-close').click();
  await expect(langPanel).toBeHidden({ timeout: 5_000 });

  // Help Center in Japanese
  await ensureHomeV2TopBarExpanded(page);
  await page.getByTestId('ft-home-v2-topbar-help-center').click();
  const help = page.getByTestId('help-center');
  await expect(help).toBeVisible({ timeout: 8_000 });
  await expect(help).toContainText('ヘルプセンター');
  await page.getByTestId('help-center-close').click();
  await expect(help).toBeHidden({ timeout: 5_000 });

  // Preferences catalog in Japanese
  await page.getByTestId('ft-home-v2-topbar-settings').click();
  const menu = page.locator(MENU);
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await expect(menu.locator('.ft-wide-more__title')).toContainText(/設定|環境設定|プリファレンス/);
  await expect(menu.locator('[data-proxy="language"]')).toContainText(/言語/);
  await page.getByTestId('ft-wide-more-close').click();
  await expect(menu).toBeHidden({ timeout: 5_000 });

  // Back to English
  await ensureHomeV2TopBarExpanded(page);
  await page.getByTestId('ft-home-v2-topbar-language').click();
  await expect(langPanel).toBeVisible({ timeout: 5_000 });
  await page.locator('#language-preference-en').check();
  await expect(page.locator(BEGIN)).toContainText(/Begin Practice/, { timeout: 5_000 });
  await page.locator('#language-preference-close').click();
  await expect(langPanel).toBeHidden({ timeout: 5_000 });
  await expect(page.locator(BEGIN)).toBeVisible();
});

test('J3 Thought Drop opens composer without overlap and closes cleanly', async ({
  page
}) => {
  await openHome(page);
  await page.getByTestId('ft-home-v2-skeleton-right-thought-drop').click();

  const consent = page.getByTestId('confide-consent-modal');
  const card = page.getByTestId('confide-to-yin-card');
  await expect(card).toBeVisible({ timeout: 15_000 });
  if (await consent.isVisible().catch(() => false)) {
    for (const id of ['confide-consent-item1', 'confide-consent-item2', 'confide-consent-age']) {
      await page.getByTestId(id).check();
    }
    await page.getByTestId('confide-consent-confirm').click();
    await expect(consent).toBeHidden({ timeout: 5_000 });
  }

  const input = page.getByTestId('confide-to-yin-input');
  const send = page.getByTestId('confide-to-yin-send');
  const close = page.getByTestId('confide-to-yin-close');
  await expect(page.getByTestId('confide-to-yin-cancel')).toHaveCount(0);
  const boxes = await boxesOf([input, send, close]);
  expectNoPairwiseOverlap(boxes, 'Thought Drop composer');
  const inputBox = boxes[0];
  for (const b of boxes.slice(1)) {
    expect(b.y, 'bottom action bar sits below the input').toBeGreaterThanOrEqual(
      inputBox.y + inputBox.height - 1
    );
  }
  await input.fill('One quiet thought.');
  await expect(input).toHaveValue('One quiet thought.');

  await close.click();
  await expect(card).toBeHidden({ timeout: 5_000 });
  await expect(page.locator(BEGIN)).toBeVisible();
});

test('J4 My Practices library opens from ⋯ drawer and closes back home', async ({
  page
}) => {
  await openHome(page);
  await openDrawerRow(page, 'my-practices');
  const panel = page.locator('[data-testid="custom-rituals-library-panel"]');
  await expect(panel).toBeVisible({ timeout: 5_000 });
  await expect(panel).toContainText(/My Practices/);
  for (const id of [
    'crt_starter_morning',
    'crt_starter_emotional_reset',
    'crt_starter_work_transition'
  ]) {
    await expect(panel.locator(`[data-testid="custom-rituals-start-${id}"]`)).toBeVisible();
  }
  await panel.getByTestId('custom-rituals-library-close').click();
  await expect(panel).toBeHidden({ timeout: 5_000 });
  await expect(page.locator(BEGIN)).toBeVisible();
});

test('J5 Practice log (Journey log) and Practice marks open and close back home', async ({
  page
}) => {
  await openHome(page);
  // T133-K2: right-rail slot 5 is Grounding. Practice log stays in ⋯ → Records.
  await expect(page.getByTestId('ft-home-v2-skeleton-right-grounding')).toBeVisible({
    timeout: 8_000
  });
  await expect(page.getByTestId('ft-home-v2-skeleton-right-practice-log')).toHaveCount(0);
  const openedRecords = await openWideMoreMenuIfPresent(page);
  expect(openedRecords, 'wide ⋯ drawer must open').toBe(true);
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_RECORDS');
  const journeyRow = page.locator(MENU + ' [data-proxy="journey-log"]');
  await journeyRow.scrollIntoViewIfNeeded();
  await expect(journeyRow).toBeVisible({ timeout: 5_000 });
  await journeyRow.click();
  const log = page.locator('#journey-log');
  await expect(log).toBeVisible({ timeout: 8_000 });
  await expect(log).toContainText(/Journey log/);
  await page.getByTestId('journey-log-close').click();
  await expect(log).toBeHidden({ timeout: 5_000 });
  await expect(page.locator(BEGIN)).toBeVisible();

  await openDrawerRow(page, 'practice-marks');
  const marks = page.getByTestId('practice-marks-panel');
  await expect(marks).toBeVisible({ timeout: 8_000 });
  await expect(marks).toContainText(/Practice marks/);
  await marks.locator('.practice-marks-panel__close').click();
  await expect(marks).toBeHidden({ timeout: 5_000 });
  await expect(page.locator(BEGIN)).toBeVisible();
});

test('J6 Preferences → Sound / Backup & restore back navigation, My Favorites, close', async ({
  page
}) => {
  await openHome(page);
  await page.getByTestId('ft-home-v2-topbar-settings').click();
  const menu = page.locator(MENU);
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await expect(menu.locator('.ft-wide-more__title')).toContainText(/Preferences/);

  // Sound (Soundscape) — existing overlay
  const soundRow = menu.locator('[data-proxy="sound"]');
  await soundRow.scrollIntoViewIfNeeded();
  await expect(soundRow).toBeVisible();
  await soundRow.click();
  const sound = page.locator('#ambient-soundscape-panel');
  await expect(sound).toBeVisible({ timeout: 8_000 });
  await page.keyboard.press('Escape');
  if (await sound.isVisible().catch(() => false)) {
    await page.getByTestId('ft-home-v2-topbar-sound').click();
  }
  await expect(sound).toBeHidden({ timeout: 5_000 });

  // Backup & restore (local practice data / privacy) — embedded sheet page
  await page.getByTestId('ft-home-v2-topbar-settings').click();
  await expect(menu).toBeVisible({ timeout: 5_000 });
  const backupRow = menu.locator('[data-proxy="local-backup"]');
  await backupRow.scrollIntoViewIfNeeded();
  await expect(backupRow).toBeVisible();
  await backupRow.click();
  const back = menu.getByTestId('ft-pref-sheet-back');
  await expect(back).toBeVisible({ timeout: 5_000 });
  await expect(menu.getByTestId('local-practice-data-panel')).toBeVisible({ timeout: 5_000 });
  await back.click();
  await expect(back).toBeHidden({ timeout: 5_000 });
  await expect(backupRow).toBeVisible({ timeout: 5_000 });
  await page.getByTestId('ft-wide-more-close').click();
  await expect(menu).toBeHidden({ timeout: 5_000 });

  // My Favorites from the expanded top bar
  await ensureHomeV2TopBarExpanded(page);
  await page.getByTestId('ft-home-v2-topbar-favorites').click();
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await expect(menu.locator('.ft-wide-more__title')).toContainText(/My Favorites/);
  await page.getByTestId('ft-wide-more-close').click();
  await expect(menu).toBeHidden({ timeout: 5_000 });
  await expect(page.locator(BEGIN)).toBeVisible();
});

// Known observation: in a shared headless Chromium worker, another page.goto('/?product=1')
// right after J1 exits focus times out waiting for domcontentloaded; J1 runs last while the root cause is tracked separately.
test('J1 cold start → sit duration → focus → pause/resume → Rise back home', async ({
  page
}) => {
  await openHome(page);
  await expect(page.locator(BEGIN)).toContainText(/Begin Practice/);

  await chooseReadingAndOpenCompanion(page);
  await page
    .locator('.session-start-dock__option')
    .filter({ hasText: /Here & Now/ })
    .click();

  const picker = page.locator('#focus-duration-picker');
  await expect(picker).toBeVisible({ timeout: 8_000 });
  const chips = [10, 15, 25, 45].map((m) =>
    picker.locator(`[data-focus-duration-minutes="${m}"]`)
  );
  const leave = picker.locator('[data-focus-duration-leave]');
  const title = picker.locator('#focus-duration-picker-title');
  await expect(title).toBeVisible();
  const boxes = await boxesOf([...chips, leave, title]);
  expectNoPairwiseOverlap(boxes, 'duration picker');

  await chips[3].click();
  await expect(picker).toBeHidden({ timeout: 5_000 });
  await expect(page.locator('#hud-state')).toContainText(/Focusing/, { timeout: 10_000 });
  await expect(page.locator('#btn-focus')).toContainText(/Rise/);

  const pause = page.getByTestId('focus-sit-pause');
  await expect(pause).toBeVisible({ timeout: 8_000 });
  await expect(pause).toContainText(/Pause/);
  await pause.click();
  await expect(pause).toContainText(/Resume/, { timeout: 5_000 });
  await expect(page.getByTestId('focus-sit-adjust-status')).toContainText(/Paused/);
  await pause.click();
  await expect(pause).toContainText(/Pause/, { timeout: 5_000 });
  await expect(page.locator('#hud-state')).toContainText(/Focusing/);

  await page.locator('#btn-focus').click();
  const reflection = page.locator('#tiger-reflection-moment');
  await expect(reflection).toBeVisible({ timeout: 15_000 });
  await dismissReflectionViaWisdomHold(page, reflection);
  // First completed sit may surface the Why Samatia deck cover; skip it like a user.
  const deckSkip = page.getByTestId('why-samatia-deck-skip');
  const deckShown = await deckSkip
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false);
  if (deckShown) {
    await deckSkip.click();
    await expect(page.getByTestId('why-samatia-deck-card')).toBeHidden({ timeout: 5_000 });
  }
  await expect(page.locator(BEGIN)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#hud-state')).toContainText(/Calm/);
});
