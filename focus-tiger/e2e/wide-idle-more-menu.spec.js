/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import { expectOpenHintBubblesAtMost } from './helpers/hints-concurrency.js';
import {
  expandWideMoreMenuGroup,
  expectWideMoreMenuShellVisible,
  openFreshProductShell,
  pickWideMoreRadialGroup,
  quickStartFocus
} from './helpers/product-shell.js';

/**
 * Wide Idle (≥480): Begin Practice + three home balls + ⋯ labeled side nav.
 */

// Wide + tall enough that the ⋯ index is the side nav (not the short-window list).
test.use({ viewport: { width: 1280, height: 900 } });

/** Row proxy → click-hint id (Language has none by design). Breath is home ball. */
const WIDE_MORE_ROW_HINT = Object.freeze({
  companion: 'how-shall-we-sit',
  reminder: 'in-app-reminder'
});

const WIDE_MORE_ROW_GROUP = Object.freeze({
  companion: 'MENU_GROUP_PRACTICE',
  reminder: 'MENU_GROUP_PREFERENCES',
  language: 'MENU_GROUP_PREFERENCES',
  'zen-cinema': 'MENU_GROUP_INSPIRATION',
  'daily-quote': 'MENU_GROUP_INSPIRATION',
  'contemplative-inquiry': 'MENU_GROUP_PRACTICE'
});

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} [groupKey]
 */
async function openWideMoreList(page, groupKey = 'MENU_GROUP_PRACTICE') {
  await page.locator('#ft-wide-more-btn').click();
  await pickWideMoreRadialGroup(page, groupKey);
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu).toBeVisible({ timeout: 5_000 });
  return menu;
}

/**
 * Sit / idle-after-session auto tip visibility (not geometry vs menu).
 * Auto hideBubble clears `data-hint-id`; also reject `[open]` in case a shell remains.
 * @param {import('@playwright/test').Page} page
 */
async function expectSitAutoTipHidden(page) {
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="sit-button"]')
  ).toHaveCount(0);
  await expect(
    page.locator(
      'ft-onboarding-hint-bubble[data-hint-id="idle-after-session"]'
    )
  ).toHaveCount(0);
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="sit-button"][open]')
  ).toHaveCount(0);
}

test('wide Idle: resident three balls + more; secondary parked', async ({
  page
}) => {
  await openFreshProductShell(page);

  await expect(page.locator('#ft-wide-home-quickstart')).toBeVisible();
  await expect(page.locator('#ft-wide-home-sit')).toBeVisible();
  await expect(page.locator('#ft-wide-home-honesty')).toBeVisible();
  await expect(page.locator('#ft-wide-more-btn')).toBeVisible();

  // Legacy pills parked off-canvas
  await expect(page.locator('#btn-focus')).not.toBeInViewport();
  await expect(page.locator('#quick-start-focus')).not.toBeInViewport();

  // Parked off-canvas — not in the visible bottom cluster
  await expect(page.locator('.session-start-dock__hint')).not.toBeInViewport();
  await expect(page.locator('.ambient-soundscape__fab')).not.toBeInViewport();
  await expect(page.locator('#reminder-preference-toggle')).not.toBeInViewport();

  // Left ? / heatmap stay (out of declutter scope)
  await expect(page.locator('#onboarding-hint-help')).toBeVisible();
  await expect(page.locator('#weekly-practice-heatmap')).toBeVisible();
});

test('wide Idle: Sit ball opens Arrival', async ({ page }) => {
  await openFreshProductShell(page);
  await page.locator('#ft-wide-home-sit').click();
  await expect(page.locator('#arrival-practice')).toBeVisible({
    timeout: 15_000
  });
});

test('wide Idle: H2 three-zone rail and progress cluster', async ({ page }) => {
  await openFreshProductShell(page);
  const memories = page.locator('#ft-home-zone-memories');
  await expect(memories).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#ft-home-begin-practice')).toBeVisible();
  const greeting = page.locator('#ft-home-idle-greeting');
  await expect(greeting).toBeVisible();
  await expect(greeting).not.toBeEmpty();
  await expect(page.locator('#yin-support-fab')).toBeVisible();
  await expect(page.locator('#weekly-practice-heatmap-cluster')).toBeVisible();
  await page.locator('[data-testid=ft-home-preview-records]').click();
  await expect(page.locator('#ft-wide-more-menu')).toBeVisible({
    timeout: 5_000
  });
  await expect(
    page.locator('.ft-wide-more__section-header[data-group="MENU_GROUP_RECORDS"]')
  ).toBeVisible();
  await expect(memories).toBeHidden();
});

test('wide Idle: Journey log sits above its dim and hides ⋯ chrome', async ({
  page
}) => {
  await openFreshProductShell(page);
  await page.locator('[data-testid=ft-home-preview-records]').click();
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await menu.locator('[data-proxy="journey-log"]').click();
  const log = page.locator('#journey-log');
  await expect(log).toBeVisible({ timeout: 5_000 });
  await expect(log).toHaveClass(/is-visible/);
  await expect(menu).toBeHidden();
  await expect(page.locator('#ft-wide-more-radial')).toBeHidden();
  await expect(page.locator('#ft-home-zone-memories')).toBeHidden();
  const layers = await page.evaluate(() => {
    const card = document.getElementById('journey-log');
    const dim = document.querySelector('.journey-log-backdrop');
    return {
      card: Number(getComputedStyle(card).zIndex),
      dim: Number(getComputedStyle(dim).zIndex)
    };
  });
  expect(layers.card).toBeGreaterThan(layers.dim);
  expect(layers.card).toBeGreaterThan(27);
});

test('wide Idle: H3 memorabilia slot opens Yins Collections', async ({
  page
}) => {
  await openFreshProductShell(page);
  const enter = page.locator('[data-testid=ft-home-memorabilia-enter]');
  await expect(enter).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-testid=ft-home-memorabilia-count]')).toBeVisible();
  await enter.click();
  await expect(page.locator('#yin-coin-panel')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('#yin-support-fab')).toBeVisible();
});
test('wide Idle: Begin Practice opens Arrival', async ({ page }) => {
  await openFreshProductShell(page);
  const begin = page.locator('#ft-home-begin-practice');
  await expect(begin).toBeVisible({ timeout: 15_000 });
  await begin.click();
  await expect(page.locator('#arrival-practice')).toBeVisible({
    timeout: 15_000
  });
});

test('wide ⋯ sheet docks to the right and leaves the midline clear', async ({
  page
}) => {
  await openFreshProductShell(page);
  const more = page.locator('#ft-wide-more-btn');
  await expect(more).toBeVisible({ timeout: 15_000 });
  await more.click();
  await expect(page.locator('#ft-wide-more-backdrop')).toBeVisible();
  await expectWideMoreMenuShellVisible(page);
  await expect(
    page.locator('#ft-wide-more-radial:not([hidden]) .ft-wide-more-radial__icon')
  ).toHaveCount(5);
  const navBox = await page.locator('#ft-wide-more-radial').boundingBox();
  const vpNav = page.viewportSize();
  expect(navBox).toBeTruthy();
  expect(navBox.x).toBeGreaterThan((vpNav?.width || 1280) * 0.45);
  await expect(
    page.locator('#ft-wide-more-radial .ft-wide-more-radial__heading')
  ).toBeVisible();
  const radialMode = await page
    .locator('#ft-wide-more-radial')
    .isVisible()
    .catch(() => false);
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await expect(
    menu.locator('.ft-wide-more__section-header[data-group="MENU_GROUP_PRACTICE"]')
  ).toBeVisible();
  // T134-K3: the standalone ritual.menu_group section is no longer listed.
  await expect(
    menu.locator('.ft-wide-more__section-header[data-group="ritual.menu_group"]')
  ).toHaveCount(0);
  if (radialMode) {
    await expect(
      menu.locator(
        '.ft-wide-more__section-header[data-group="MENU_GROUP_INSPIRATION"]'
      )
    ).toHaveCount(0);
  }
  const box = await menu.boundingBox();
  const vp = page.viewportSize();
  expect(box).toBeTruthy();
  expect(box.x).toBeGreaterThan((vp?.width || 1280) * 0.5);
  await page.locator('#ft-wide-more-backdrop').click({ position: { x: 24, y: 80 } });
  await expect(menu).toBeHidden();
});

test('wide Idle: ⋯ opens companion + reminder panels', async ({ page }) => {
  await openFreshProductShell(page);
  const more = page.locator('#ft-wide-more-btn');
  await expect(more).toBeVisible({ timeout: 15_000 });
  await more.click();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
  await expect(page.locator('#ft-wide-more-menu')).toBeVisible({
    timeout: 5_000
  });
  await page.locator('#ft-wide-more-menu [data-proxy="companion"]').click();
  await expect(page.locator('.session-start-dock__panel')).toBeVisible({
    timeout: 5_000
  });
  await expect(page.locator('#ft-wide-more-menu')).toBeHidden();

  await page.evaluate(() => window.__companionModePicker?.hide?.());
  await expect(page.locator('.session-start-dock__panel')).toBeHidden();

  await openWideMoreList(page, 'MENU_GROUP_PREFERENCES');
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');
  await expect(page.locator('#ft-wide-more-menu .ft-pref-card')).toHaveCount(5);
  await expect(
    page.locator('#ft-wide-more-menu [data-proxy="help-center"]')
  ).toBeVisible();
  await expect(
    page.locator('#ft-wide-more-menu [data-proxy="membership"]')
  ).toHaveCount(0);
  const reminderRow = page.locator('#ft-wide-more-menu [data-proxy="reminder"]');
  await reminderRow.scrollIntoViewIfNeeded();
  // Hover first: in-app-reminder tip used to steal the row click.
  await reminderRow.hover();
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="sit-button"][open]')
  ).toHaveCount(0, { timeout: 5_000 });
  await reminderRow.click();
  const reminderPanel = page.locator('#reminder-preference-panel');
  await expect(page.locator('#ft-wide-more-menu')).toBeVisible();
  await expect(
    page.locator('#ft-wide-more-menu [data-testid="ft-pref-sheet-back"]')
  ).toBeVisible({
    timeout: 5_000
  });
  await expect(reminderPanel).toBeVisible({
    timeout: 5_000
  });
  await expect(reminderPanel).toHaveAttribute('data-pref-sheet-embed', '1');
  const box = await reminderPanel.boundingBox();
  expect(box).toBeTruthy();
  expect(box.x).toBeGreaterThan((page.viewportSize()?.width || 1280) * 0.5);
  const vp = page.viewportSize();
  expect(box.x + box.width).toBeLessThanOrEqual((vp?.width || 1280) + 2);
  expect(box.y + box.height).toBeLessThanOrEqual((vp?.height || 800) + 2);
});

test('wide Arrival: Quick Start stays; Sit and Honesty hide; ⋯ stays', async ({
  page
}) => {
  await openFreshProductShell(page);
  await page.locator('#ft-wide-home-sit').click();
  await expect(page.locator('#arrival-practice')).toBeVisible({
    timeout: 15_000
  });
  await expect(page.locator('#ft-wide-home-sit')).toBeHidden();
  await expect(page.locator('#ft-wide-home-honesty')).toBeHidden();
  // Escape hatch: ⋯ stays while Arrival is up (MENU_CHROME_CENSUS §3).
  await expect(page.locator('#ft-wide-more-btn')).toBeVisible();
  await expect(page.locator('#ft-wide-home-quickstart')).toBeVisible();
});

test('wide Focusing: more + balls hidden; top-right note stays, Sound FAB stays hidden', async ({
  page
}) => {
  await openFreshProductShell(page);
  await quickStartFocus(page);
  await expect(page.locator('#btn-focus')).toContainText(/Rise|起身/i, {
    timeout: 15_000
  });
  const more = page.locator('#ft-wide-more-btn');
  await expect(more).toBeAttached();
  await expect(more).not.toBeVisible();
  await expect(page.locator('#ft-wide-home-ctas')).toBeHidden();
  await expect(page.locator('.ambient-soundscape__mute')).toBeInViewport();
  await expect(page.locator('.ambient-soundscape__fab')).not.toBeInViewport();
});

test('wide Idle: top-right note opens Soundscape panel (same as ⋯ Sound)', async ({
  page
}) => {
  await openFreshProductShell(page);
  await expect(page.locator('.ambient-soundscape__mute')).toBeVisible({
    timeout: 15_000
  });
  await page.locator('.ambient-soundscape__mute').click();
  await expect(page.locator('.ambient-soundscape__panel')).toBeVisible({
    timeout: 5_000
  });
  await expect(page.locator('.ambient-soundscape__fab')).not.toBeInViewport();
  await expect(page.locator('.ambient-soundscape__nudge.is-blocked-tip')).toHaveCount(
    0
  );
});

test('wide Idle: ⋯ has no Sound row; Honesty stays in Practice', async ({
  page
}) => {
  await openFreshProductShell(page);
  await openWideMoreList(page, 'MENU_GROUP_PRACTICE');
  await expect(page.locator('#ft-wide-more-menu [data-proxy="honesty"]')).toBeVisible();
  await expect(page.locator('#ft-wide-more-menu [data-proxy="sound"]')).toHaveCount(0);
  await expect(page.locator('#ft-wide-home-honesty')).toBeVisible();
  await expect(
    page.locator('#ft-wide-more-menu .ft-secondary-menu-hint-dot').first()
  ).toBeVisible({ timeout: 5_000 });
  await page.keyboard.press('Escape');
  await page.locator('.ambient-soundscape__mute').click();
  await expect(page.locator('.ambient-soundscape__panel')).toBeVisible({
    timeout: 5_000
  });
  await expect(page.locator('.ambient-soundscape__fab')).not.toBeInViewport();
  await expect(page.locator('.ambient-soundscape__nudge.is-blocked-tip')).toHaveCount(0);
});

test('wide ⋯: unread row mint only — no floating badge double', async ({
  page
}) => {
  await openFreshProductShell(page);
  const menu = await openWideMoreList(page, 'MENU_GROUP_PRACTICE');

  // Row host mint stays (unread).
  await expect(
    menu.locator('[data-proxy="companion"] .ft-secondary-menu-hint-dot')
  ).toBeVisible({ timeout: 5_000 });
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');
  await expect(
    menu.locator('[data-proxy="reminder"] .ft-secondary-menu-hint-dot')
  ).toBeVisible();
  // Breath practice is home ball — not a ⋯ row.
  await expect(menu.locator('[data-proxy="breath"]')).toHaveCount(0);

  // No second floating mint parked on those click hints while ⋯ is open.
  await expect(
    page.locator('.onboarding-hint-badge[data-hint-id="how-shall-we-sit"]:not([hidden])')
  ).toHaveCount(0);
  await expect(
    page.locator('.onboarding-hint-badge[data-hint-id="in-app-reminder"]:not([hidden])')
  ).toHaveCount(0);

  // Language row: no first-visit mint (by design).
  await expect(
    menu.locator('[data-proxy="language"] .ft-secondary-menu-hint-dot')
  ).toHaveCount(0);
});

/**
 * Independent of row hover / geometry-vs-menu: while ⋯ is open, Sit auto tip
 * must not be visible — including immediately after open, before any hover.
 * (2026-08-02: prior e2e only checked "does not overlap menu rect" → false green.)
 */
test('wide ⋯: Sit auto tip hidden while menu open (no hover required)', async ({
  page
}) => {
  await openFreshProductShell(page);
  // Allow sit-button auto-tip to paint if scheduled; opening ⋯ must clear it.
  await page
    .locator('ft-onboarding-hint-bubble[data-hint-id="sit-button"][open]')
    .waitFor({ state: 'visible', timeout: 2_000 })
    .catch(() => {});
  const menu = await openWideMoreList(page, 'MENU_GROUP_PRACTICE');

  await expect
    .poll(
      async () => {
        await expectSitAutoTipHidden(page);
        return true;
      },
      { timeout: 2_000, intervals: [50, 100, 200, 400] }
    )
    .toBe(true);
});

/**
 * Row tip matrix + row-switch: companion/reminder show tips; Language has none;
 * Breath is not a ⋯ row; Sit auto tip must stay hidden across switches.
 */
test('wide ⋯: row hover tip matrix + no Sit tip flash on switch', async ({
  page
}) => {
  await openFreshProductShell(page);
  await dismissColdStartOverlay(page);
  await page.evaluate(() => {
    window.__onboardingHints?.store?.clear?.();
    window.__onboardingHints?.syncDiscoveryDots?.();
  });
  const menu = await openWideMoreList(page, 'MENU_GROUP_PRACTICE');

  const proxies = /** @type {const} */ ([
    'companion',
    'reminder',
    'language',
    'daily-quote'
  ]);

  for (let i = 0; i < proxies.length; i++) {
    const proxy = proxies[i];
    const row = menu.locator(`[data-proxy="${proxy}"]`);
    await expandWideMoreMenuGroup(page, WIDE_MORE_ROW_GROUP[proxy]);
    await page.evaluate(() => window.__onboardingHints?.syncDiscoveryDots?.());
    await row.scrollIntoViewIfNeeded();
    await row.hover();
    await row.dispatchEvent('pointerenter');

    const hintId = WIDE_MORE_ROW_HINT[proxy];
    if (hintId) {
      await expect(
        page.locator(
          `ft-onboarding-hint-bubble[data-hint-id="${hintId}"][open]`
        )
      ).toBeVisible({ timeout: 5_000 });
    } else {
      // Language / Zen Cinema / Quiet Line: no dedicated tip — prior row click tips must be closed (`[open]`).
      for (const id of Object.values(WIDE_MORE_ROW_HINT)) {
        await expect(
          page.locator(
            `ft-onboarding-hint-bubble[data-hint-id="${id}"][open]`
          )
        ).toHaveCount(0);
      }
    }

    await expectOpenHintBubblesAtMost(page);
    await expectSitAutoTipHidden(page);
  }

  // Explicit switch path: companion → reminder → language (no Sit flash).
  for (const proxy of ['companion', 'reminder', 'language']) {
    const row = menu.locator(`[data-proxy="${proxy}"]`);
    await expandWideMoreMenuGroup(page, WIDE_MORE_ROW_GROUP[proxy]);
    await page.evaluate(() => window.__onboardingHints?.syncDiscoveryDots?.());
    await row.scrollIntoViewIfNeeded();
    await row.hover();
    await row.dispatchEvent('pointerenter');
    const hintId = WIDE_MORE_ROW_HINT[proxy];
    if (hintId) {
      await expect(
        page.locator(`ft-onboarding-hint-bubble[data-hint-id="${hintId}"][open]`)
      ).toBeVisible({ timeout: 5_000 });
    }
    await expectOpenHintBubblesAtMost(page);
    await expectSitAutoTipHidden(page);
  }
});

test('wide Idle: Zen Cinema row lives in Inspiration', async ({ page }) => {
  await openFreshProductShell(page);
  const menu = await openWideMoreList(page, 'MENU_GROUP_INSPIRATION');
  await expect(menu.locator('[data-proxy="zen-cinema"]')).toBeVisible();
});

test('wide Idle: Five Moments Compass row opens card with backdrop dim', async ({
  page
}) => {
  await openFreshProductShell(page);
  await page.evaluate(() => {
    try {
      localStorage.setItem('focus-tiger.five-moments-compass-seen.v1', '1');
    } catch {
      /* ignore */
    }
  });
  const menu = await openWideMoreList(page, 'MENU_GROUP_PRACTICE');
  await expect(menu.locator('[data-proxy="five-moments"]')).toBeVisible();
  await menu.locator('[data-proxy="five-moments"]').click();
  const card = page.locator('#five-moments-compass');
  const backdrop = page.getByTestId('five-moments-compass-backdrop');
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('five-moments-compass-close')).toBeVisible();
  await backdrop.click({ position: { x: 12, y: 12 } });
  await expect(card).toBeHidden({ timeout: 5_000 });
  await expect(backdrop).toBeHidden({ timeout: 5_000 });
  await openWideMoreList(page, 'MENU_GROUP_PRACTICE');
  await menu.locator('[data-proxy="five-moments"]').click();
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
});

test('wide Idle: Compass ritual recipe edit forks user recipe on focus chip', async ({
  page
}) => {
  await openFreshProductShell(page);
  await page.evaluate(() => {
    try {
      localStorage.setItem('focus-tiger.five-moments-compass-seen.v1', '1');
    } catch {
      /* ignore */
    }
  });
  const menu = await openWideMoreList(page, 'MENU_GROUP_PRACTICE');
  await menu.locator('[data-proxy="five-moments"]').click();
  const edit = page.getByTestId('ritual-recipe-edit');
  await expect(edit).toBeVisible({ timeout: 5_000 });
  await page.getByTestId('ritual-recipe-focus-25').click();
  const authorType = await page.evaluate(() => {
    try {
      const raw = localStorage.getItem('focus-tiger.ritual-recipe.v1');
      if (!raw) return null;
      return JSON.parse(raw).authorType ?? null;
    } catch {
      return null;
    }
  });
  expect(authorType).toBe('user');
});

test('wide Idle: Yin Collections row opens panel with backdrop dim', async ({
  page
}) => {
  await openFreshProductShell(page);
  await page.evaluate(() => {
    try {
      localStorage.setItem('focus-tiger.five-moments-compass-seen.v1', '1');
    } catch {
      /* ignore */
    }
  });
  const menu = await openWideMoreList(page, 'MENU_GROUP_RECORDS');
  await expect(menu.locator('[data-proxy="yin-coin"]')).toBeVisible();
  await menu.locator('[data-proxy="yin-coin"]').click();
  const panel = page.locator('#yin-coin-panel');
  const backdrop = page.getByTestId('yin-coin-panel-backdrop');
  await expect(panel).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('yin-coin-list')).toBeVisible();
  await expect(page.getByTestId('yin-coin-wave-play')).toBeVisible();
  await backdrop.click({ position: { x: 12, y: 12 } });
  await expect(panel).toBeHidden({ timeout: 5_000 });
  await expect(backdrop).toBeHidden({ timeout: 5_000 });
  await openWideMoreList(page, 'MENU_GROUP_RECORDS');
  await menu.locator('[data-proxy="yin-coin"]').click();
  await expect(panel).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
});

test('wide Idle: Quiet Line row opens quote card and save stays available', async ({
  page
}) => {
  await openFreshProductShell(page);
  const menu = await openWideMoreList(page, 'MENU_GROUP_INSPIRATION');
  await expect(menu.locator('[data-proxy="daily-quote"]')).toBeVisible();
  await menu.locator('[data-proxy="daily-quote"]').click();
  const card = page.locator('#daily-zen-quote-card');
  const backdrop = page.getByTestId('daily-zen-quote-backdrop');
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('daily-zen-quote-text')).not.toBeEmpty();
  await expect(page.getByTestId('daily-zen-quote-save')).toBeVisible();
  await backdrop.click();
  await expect(card).toBeHidden({ timeout: 5_000 });
  await expect(backdrop).toBeHidden({ timeout: 5_000 });
  // Reflow: reopen menu → card again
  await openWideMoreList(page, 'MENU_GROUP_INSPIRATION');
  await menu.locator('[data-proxy="daily-quote"]').click();
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
});

test('wide Idle: Wallpapers row opens card with backdrop dim and blank dismiss', async ({
  page
}) => {
  await openFreshProductShell(page);
  const menu = await openWideMoreList(page, 'MENU_GROUP_INSPIRATION');
  await expect(menu.locator('[data-proxy="wallpapers"]')).toBeVisible();
  await menu.locator('[data-proxy="wallpapers"]').click();
  const card = page.locator('#digital-wallpapers-card');
  const backdrop = page.getByTestId('digital-wallpapers-backdrop');
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('digital-wallpapers-grid')).toBeVisible();
  await expect(page.getByTestId('digital-wallpapers-save')).toBeVisible();
  await backdrop.click({ position: { x: 12, y: 12 } });
  await expect(card).toBeHidden({ timeout: 5_000 });
  await expect(backdrop).toBeHidden({ timeout: 5_000 });
  await openWideMoreList(page, 'MENU_GROUP_INSPIRATION');
  await menu.locator('[data-proxy="wallpapers"]').click();
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
});

test('wide Idle: no ambient autoplay on boot', async ({ page }) => {
  await openFreshProductShell(page);
  const playing = await page.evaluate(() => {
    const audios = [...document.querySelectorAll('audio')];
    const anyAudible = audios.some(
      (a) => !a.paused && !a.muted && a.volume > 0 && a.currentSrc
    );
    const nudge = document.querySelector('.ambient-soundscape__nudge');
    const nudgeText = (nudge && !nudge.hidden ? nudge.textContent : '') || '';
    const ctrl = window.__ambientSoundscape;
    return {
      anyAudible,
      nudgeSuggestsOn: /Music is on|音乐已开/i.test(nudgeText),
      want: ctrl?.wantsEnabled?.() ?? false,
      audible: ctrl?.isAudiblePlaying?.() ?? false
    };
  });
  expect(playing.anyAudible).toBe(false);
  expect(playing.nudgeSuggestsOn).toBe(false);
  expect(playing.want).toBe(false);
  expect(playing.audible).toBe(false);
});

test('wide park: ? opens purpose only (no remedy tip spray)', async ({ page }) => {
  await openFreshProductShell(page);
  const more = page.locator('#ft-wide-more-btn');
  await expect(more).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/ft-wide-park-secondary/);
  // Home left ball has no mint pulse (2026-08-11); ? still opens purpose only.
  await page.locator('#onboarding-hint-help').click();
  await expect(page.locator('#onboarding-app-purpose:not([hidden])')).toBeVisible({
    timeout: 8_000
  });
  await expect(page.locator('ft-onboarding-hint-bubble[data-remedy="1"]')).toHaveCount(
    0
  );
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="sit-button"]')
  ).toHaveCount(0);
  await expect(page.locator('#ft-hint-catalog-chip')).toBeHidden();
});
