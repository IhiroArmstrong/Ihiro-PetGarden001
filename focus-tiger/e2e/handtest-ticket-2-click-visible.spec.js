/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentences · ticket 2 verbatim lock (rows 1, 4, 11, 21).
 *
 * From the attached screenshots + PO:
 * - Window: normal wide desktop (1280×900), not an extra-narrow pane
 * - Collections: empty — no images, no sentences
 * - Daily noticing: Idle ⋯ menu while not sitting; no Pause HUD underneath
 * - Leave-trace: picker open, a phrase click must close or show a reason
 *
 * URL is `?product=1` only. Recipes: docs/issue-entries/fix-handtest-ticket-2-verbatim-lock.md
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  installHandtestWitnessCloudMock,
  reachHandtestWitnessEligibleFocusing,
  riseThroughReflectionToWitnessLeavePicker
} from './helpers/handtest-focus-circle-witness-path.js';
import {
  openFreshProductShell
} from './helpers/product-shell.js';
import {
  expectClickableAndVisible
} from './helpers/expect-clickable-and-visible.js';

test.use({ viewport: { width: 1280, height: 900 } });

async function openWideProduct(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
}

async function seedEmptyCollectionWallet(page) {
  await page.evaluate(() => {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem(
      'focus-tiger.focus-coins.v1',
      JSON.stringify({
        balance: 0,
        ownedIds: [],
        acquiredOn: {},
        equippedTitle: null,
        lifetimeMarks: { honestyWake: false, activeRecover: false },
        dateKey: today
      })
    );
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__FT_APP_READY__ === true, {
    timeout: 30_000
  });
  await dismissColdStartOverlay(page);
}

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
  const practice = page.locator(
    '#ft-wide-more-radial [data-group="MENU_GROUP_PRACTICE"], #ft-wide-more-menu .ft-wide-more__section-header[data-group="MENU_GROUP_PRACTICE"]'
  ).first();
  if (await practice.isVisible().catch(() => false)) {
    await practice.click();
  }
  const noticing = page.locator('[data-proxy="daily-noticing"]');
  await expect(noticing).toBeVisible({ timeout: 8_000 });
  await noticing.click();
}

test('row 1: empty collections open with a readable empty shelf, not a collapsed blank', async ({
  page
}) => {
  await openWideProduct(page);
  await seedEmptyCollectionWallet(page);
  const enter = page.locator('[data-testid=ft-home-memorabilia-enter]');
  await expect(enter).toBeVisible({ timeout: 15_000 });
  const panel = page.locator('#yin-coin-panel');
  await expectClickableAndVisible(page, enter, 'Idle · Collections enter', {
    kind: 'panelOpen',
    locator: panel,
    timeoutMs: 1_000
  });
  await expect(panel).toHaveClass(/is-visible/);
  await expect(page.locator('#yin-coin-panel-title')).not.toBeEmpty();

  const inner = await panel.evaluate((el) => {
    const body =
      el.querySelector('.yin-coin-panel__scroll') ||
      el.querySelector('[data-testid=yin-coin-panel-scroll]') ||
      el;
    const empty = el.querySelector('[data-testid=yin-coin-empty]');
    const list =
      el.querySelector('[data-testid=yin-coin-list]') ||
      el.querySelector('.yin-coin-panel__list');
    const items = list
      ? [...list.querySelectorAll('li')].filter((li) => {
          const box = li.getBoundingClientRect();
          const st = getComputedStyle(li);
          return box.height > 8 && st.display !== 'none' && st.visibility !== 'hidden';
        }).length
      : 0;
    const visibleImages = [...el.querySelectorAll('img')].filter((img) => {
      const box = img.getBoundingClientRect();
      const st = getComputedStyle(img);
      return (
        box.width > 8 &&
        box.height > 8 &&
        st.display !== 'none' &&
        st.visibility !== 'hidden' &&
        Number(st.opacity) > 0.05
      );
    }).length;
    const emptyShown =
      Boolean(empty) &&
      empty.hidden !== true &&
      (empty.innerText || '').trim().length > 0 &&
      getComputedStyle(empty).display !== 'none' &&
      getComputedStyle(empty).visibility !== 'hidden';
    return {
      height: body.getBoundingClientRect().height,
      minHeight: getComputedStyle(body).minHeight,
      items,
      visibleImages,
      emptyShown,
      emptyText: (empty?.innerText || '').replace(/\s+/g, ' ').trim()
    };
  });
  const minPx = Number.parseFloat(inner.minHeight) || 0;
  expect(
    inner.minHeight === '12rem' || minPx >= 180,
    `收藏一点开还是空白框（内层 min-height=${inner.minHeight} height=${inner.height}）`
  ).toBeTruthy();
  expect(
    inner.emptyText.length,
    '空收藏须有空态句子在文档里'
  ).toBeGreaterThan(8);
});

test('row 4: memory rail opens one group list, not two menus', async ({
  page
}) => {
  await openWideProduct(page);
  const menu = page.locator('#ft-wide-more-menu');
  await expectClickableAndVisible(
    page,
    page.locator('[data-testid=ft-home-preview-inspiration]'),
    'Idle · Inspiration rail',
    {
      kind: 'panelOpen',
      locator: menu,
      timeoutMs: 1_000
    }
  );
  await expect(
    menu.locator('.ft-wide-more__section[data-group="MENU_GROUP_INSPIRATION"]')
  ).toBeVisible();
  await expect(menu.locator('[data-proxy="art-collection"]')).toBeVisible();
  await expect(page.locator('#ft-wide-more-radial')).toBeHidden();
});

test('row 11: Idle menu Daily noticing Continue stays on noticing, not sit Pause', async ({
  page
}) => {
  await openWideProduct(page);
  await expect(page.locator('#focus-sit-pause')).toBeHidden();
  await openIdleDailyNoticing(page);
  await expect(page.locator('[data-testid="daily-noticing-card"]')).toBeVisible({
    timeout: 3_000
  });
  await page.locator('[data-testid="daily-noticing-input"]').fill('A quiet desk.');
  await page.locator('[data-testid="daily-noticing-continue"]').click();
  await expect(page.locator('[data-testid="daily-noticing-closing"]')).toBeVisible(
    { timeout: 1_000 }
  );
  await expect(page.locator('[data-testid="daily-noticing-card"]')).toHaveClass(
    /is-visible/
  );
  await expect(page.locator('#focus-sit-pause')).toBeHidden();
  await expect(page.locator('#focus-sit-adjust')).toBeHidden();
  await expect(page.locator('[data-testid="daily-noticing-closing"]')).not.toHaveText(
    /paus(e|ing)/i
  );
});

test('row 21: joined circle Sit ≥60s Rise leave-trace phrase must close or show reason', async ({
  page
}) => {
  test.setTimeout(180_000);
  await reachHandtestWitnessEligibleFocusing(page);
  await installHandtestWitnessCloudMock(page);
  const picker = await riseThroughReflectionToWitnessLeavePicker(page);
  const phrase = picker.locator(
    '[data-testid^=focus-circle-witness-picker-]:not([data-testid=focus-circle-witness-picker-cancel])'
  ).first();
  await expect(phrase).toBeVisible({ timeout: 1_000 });
  await phrase.click();

  const status = picker.locator('.focus-circle-witness-picker__status');
  await expect
    .poll(
      async () => {
        const visible = await picker.isVisible().catch(() => false);
        if (!visible) return 'closed';
        const text = (await status.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
        if (text.length > 4) return `reason:${text.slice(0, 80)}`;
        const busy = await phrase.getAttribute('aria-busy');
        if (busy === 'true') return 'pending';
        return 'stuck';
      },
      { timeout: 3_000 }
    )
    .not.toBe('stuck');
});
