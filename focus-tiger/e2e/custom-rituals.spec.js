/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  openFreshProductShell,
  pickWideMoreRadialGroup
} from './helpers/product-shell.js';

const STARTER_IDS = [
  'crt_starter_morning',
  'crt_starter_emotional_reset',
  'crt_starter_work_transition'
];

const RECIPE_KEY = 'focus-tiger.ritual-recipe.v1';
const LIBRARY_KEY = 'focus-tiger.custom-rituals.v1';

async function openMyPracticesFromWideMenu(page) {
  await page.locator('#ft-wide-more-btn').click();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu.locator('[data-proxy="my-practices"]')).toBeVisible();
  await menu.locator('[data-proxy="my-practices"]').click();
  const panel = page.locator('[data-testid="custom-rituals-library-panel"]');
  await expect(panel).toBeVisible({ timeout: 3_000 });
  return panel;
}

async function recipeKeyPresent(page) {
  return page.evaluate((key) => {
    try {
      return Boolean(localStorage.getItem(key));
    } catch {
      return false;
    }
  }, RECIPE_KEY);
}

test.use({ viewport: { width: 1280, height: 800 } });

test('menu opens My Practices with three starters; duplicate RitualFlow rows are gone', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  await page.locator('#ft-wide-more-btn').click();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu.locator('[data-proxy="my-practices"]')).toBeVisible();
  await expect(menu.locator('[data-proxy="my-practices"]')).toHaveClass(/is-locked/);
  // T134-K3: the duplicate RitualFlow rows are no longer listed in ⋯.
  await expect(menu.locator('[data-proxy="ritual-morning"]')).toHaveCount(0);
  await expect(menu.locator('[data-proxy="ritual-emotional-reset"]')).toHaveCount(0);
  await expect(menu.locator('[data-proxy="ritual-work-transition"]')).toHaveCount(0);
  await expect(menu.locator('[data-proxy="arrival-practice"]')).toHaveCount(1);
  await menu.locator('[data-proxy="my-practices"]').click();

  const panel = page.locator('[data-testid="custom-rituals-library-panel"]');
  await expect(panel).toBeVisible({ timeout: 3_000 });
  for (const id of STARTER_IDS) {
    const title = panel.locator(`[data-testid="custom-rituals-list-item-${id}"]`);
    await expect(title).toBeVisible();
    expect(await title.evaluate((el) => el.tagName)).toBe('DIV');
    await expect(panel.locator(`[data-testid="custom-rituals-copy-${id}"]`)).toBeVisible();
  }
  expect(await recipeKeyPresent(page)).toBe(false);
});

test('copy as mine, rename, reload keeps three starters and the user copy', async ({
  page
}) => {
  await openFreshProductShell(page, {
    path: '/?product=1&entitlementMock=subscription'
  });
  await dismissColdStartOverlay(page);
  const panel = await openMyPracticesFromWideMenu(page);

  await panel.locator('[data-testid="custom-rituals-copy-crt_starter_morning"]').click();
  const userTitle = panel.locator('.custom-rituals-library-panel__list-btn').first();
  await expect(userTitle).toBeVisible();
  await userTitle.click();
  const titleField = panel.locator('[data-testid="custom-rituals-editor-title"]');
  await expect(titleField).toBeVisible();
  await titleField.fill('P1f garden copy');
  await panel.locator('[data-testid="custom-rituals-editor-save"]').click();

  await expect(panel.locator('[data-testid="custom-rituals-copy-crt_starter_morning"]')).toBeVisible();
  await expect(panel.getByText('P1f garden copy')).toBeVisible();
  expect(await panel.locator('[data-testid^="custom-rituals-copy-"]').count()).toBe(3);
  expect(await recipeKeyPresent(page)).toBe(false);
  const libraryRawBefore = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
  expect(libraryRawBefore).toContain('P1f garden copy');

  await page.evaluate(() => {
    sessionStorage.setItem('__ftE2eStorageGate', '1');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__FT_APP_READY__ === true, {
    timeout: 30_000
  });
  await dismissColdStartOverlay(page);
  const again = await openMyPracticesFromWideMenu(page);
  await expect(
    again.locator('[data-testid="custom-rituals-copy-crt_starter_morning"]')
  ).toBeVisible({ timeout: 5_000 });
  expect(await again.locator('[data-testid^="custom-rituals-copy-"]').count()).toBe(3);
  await expect(again.getByText('P1f garden copy')).toBeVisible();
  expect(await recipeKeyPresent(page)).toBe(false);
  const libraryRaw = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
  expect(libraryRaw).toContain('P1f garden copy');
  expect(libraryRaw).not.toContain('moments.');
});

test('begin practice shows HUD, overlayBusy mutex, Leave exits; no recipe key', async ({
  page
}) => {
  await openFreshProductShell(page, {
    path: '/?product=1&entitlementMock=subscription'
  });
  await dismissColdStartOverlay(page);
  const panel = await openMyPracticesFromWideMenu(page);

  await panel
    .locator('[data-testid="custom-rituals-start-crt_starter_morning"]')
    .click();
  const hud = page.locator('[data-testid="custom-ritual-playback"]');
  await expect(hud).toBeVisible({ timeout: 3_000 });
  await expect(panel).not.toHaveClass(/is-visible/);
  await expect(page.locator('[data-testid="yin-support-fab"]')).toBeAttached();

  const occupancy = await page.evaluate(() => ({
    playback: window.__customRitualPlayback?.isOpen?.() === true,
    library: window.__customRitualsLibraryPanel?.isOpen?.() === true
  }));
  expect(occupancy.playback).toBe(true);
  expect(occupancy.library).toBe(false);

  await page.locator('[data-testid="custom-ritual-playback-leave"]').click();
  await expect(hud).toBeHidden({ timeout: 3_000 });
  await expect(panel).toHaveClass(/is-visible/);
  expect(await recipeKeyPresent(page)).toBe(false);
});

test('unpaid library stays readable; new/copy/start are gated to Membership', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
  const panel = await openMyPracticesFromWideMenu(page);

  for (const id of STARTER_IDS) {
    await expect(panel.locator(`[data-testid="custom-rituals-list-item-${id}"]`)).toBeVisible();
  }
  await expect(panel.locator('[data-testid="custom-rituals-unlock-membership"]')).toBeVisible();

  await panel.locator('[data-testid="custom-rituals-library-new"]').click();
  await expect(panel.locator('[data-testid="custom-rituals-editor-title"]')).toBeHidden();
  await expect(panel.locator('[data-testid="custom-rituals-unlock-membership"]')).toBeVisible();

  await panel.locator('[data-testid="custom-rituals-copy-crt_starter_morning"]').click();
  await expect(panel.locator('.custom-rituals-library-panel__list-btn')).toHaveCount(0);

  await panel.locator('[data-testid="custom-rituals-start-crt_starter_morning"]').click();
  await expect(page.locator('[data-testid="custom-ritual-playback"]')).toBeHidden();
  await expect(panel).toHaveClass(/is-visible/);

  await panel.locator('[data-testid="custom-rituals-unlock-membership"]').click();
  await expect(page.locator('[data-testid="yin-support-membership-cta"]')).toBeVisible({
    timeout: 3_000
  });
});


const SHARE_ID = 'AbCdefghij12';
const SHARE_PAYLOAD = {
  kind: 'custom-ritual-share',
  shareVersion: 1,
  ritual: {
    schemaVersion: 1,
    title: 'Shared evening close',
    locale: 'en',
    ambientSoundId: 'rain',
    steps: [
      { kind: 'bell', role: 'open' },
      { kind: 'prompt', text: 'Notice one thing you can hear.' },
      { kind: 'bell', role: 'close' }
    ]
  }
};

function installShareGetFetchStub({ status, json }) {
  const orig = window.fetch.bind(window);
  if (window.__ftShareGetFetchPatched) {
    window.__ftShareGetMock = { status, json };
    return;
  }
  window.__ftShareGetFetchPatched = true;
  window.__ftShareGetMock = { status, json };
  window.fetch = async (input, init = {}) => {
    const url = String(typeof input === 'string' ? input : input && input.url ? input.url : '');
    const method = String(init.method || 'GET').toUpperCase();
    if (method === 'GET' && /\/api\/custom-ritual-shares\//.test(url)) {
      const mock = window.__ftShareGetMock || { status, json };
      return new Response(JSON.stringify(mock.json), {
        status: mock.status,
        headers: { 'content-type': 'application/json' }
      });
    }
    return orig(input, init);
  };
}

async function mockShareGet(page, { status, json }) {
  await page.addInitScript(installShareGetFetchStub, { status, json });
  try {
    await page.evaluate(installShareGetFetchStub, { status, json });
  } catch {
    // No document yet — addInitScript covers the next goto.
  }
}

async function expectPreviewOpen(page) {
  const preview = page.locator('[data-testid="custom-rituals-share-preview"]');
  try {
    await expect(preview).toBeVisible({ timeout: 5_000 });
  } catch {
    await openMyPracticesFromWideMenu(page);
    await expect(preview).toBeVisible({ timeout: 5_000 });
  }
  return preview;
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 }
]) {
  test.describe(`T119-2c share receive ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('practiceShare preview does not write until save', async ({ page }) => {
      await mockShareGet(page, { status: 200, json: SHARE_PAYLOAD });
      await openFreshProductShell(page, {
        path: `/?product=1&practiceShare=${SHARE_ID}&entitlementMock=subscription`
      });
      await dismissColdStartOverlay(page);
      const preview = await expectPreviewOpen(page);
      await expect(
        preview.locator('[data-testid="custom-rituals-share-preview-title"]')
      ).toHaveText('Shared evening close');
      const libraryBefore = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
      expect(libraryBefore || '').not.toContain('Shared evening close');

      await preview.locator('[data-testid="custom-rituals-share-preview-save"]').click();
      const panel = page.locator('[data-testid="custom-rituals-library-panel"]');
      await expect(
        panel.locator('[data-testid^="custom-rituals-list-item-"]').filter({
          hasText: 'Shared evening close'
        })
      ).toBeVisible({ timeout: 3_000 });
      const libraryAfter = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
      expect(libraryAfter).toContain('Shared evening close');
      expect(await recipeKeyPresent(page)).toBe(false);
    });

    test('revoked share shows failure and does not write', async ({ page }) => {
      await mockShareGet(page, { status: 404, json: { detail: 'Share not found' } });
      await openFreshProductShell(page, {
        path: `/?product=1&practiceShare=${SHARE_ID}&entitlementMock=subscription`
      });
      await dismissColdStartOverlay(page);
      const preview = await expectPreviewOpen(page);
      await expect(
        preview.locator('[data-testid="custom-rituals-share-preview-status"]')
      ).toBeVisible({ timeout: 5_000 });
      await expect(
        preview.locator('[data-testid="custom-rituals-share-preview-save"]')
      ).toBeHidden();
      const libraryRaw = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
      expect(libraryRaw || '').not.toContain('Shared evening close');
    });
  });
}

test('paste import from My Practices opens the same preview', async ({ page }) => {
  await mockShareGet(page, { status: 200, json: SHARE_PAYLOAD });
  await openFreshProductShell(page, {
    path: '/?product=1&entitlementMock=subscription'
  });
  await dismissColdStartOverlay(page);
  const panel = await openMyPracticesFromWideMenu(page);
  await panel.locator('[data-testid="custom-rituals-library-import"]').click();
  const preview = page.locator('[data-testid="custom-rituals-share-preview"]');
  await expect(preview).toBeVisible();
  await preview.locator('[data-testid="custom-rituals-share-import-input"]').fill(
    `http://127.0.0.1/?product=1&practiceShare=${SHARE_ID}`
  );
  await preview.locator('[data-testid="custom-rituals-share-import-open"]').click();
  await expect(
    preview.locator('[data-testid="custom-rituals-share-preview-title"]')
  ).toHaveText('Shared evening close');
  await preview.locator('[data-testid="custom-rituals-share-preview-cancel"]').click();
  const libraryRaw = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
  expect(libraryRaw || '').not.toContain('Shared evening close');
});
