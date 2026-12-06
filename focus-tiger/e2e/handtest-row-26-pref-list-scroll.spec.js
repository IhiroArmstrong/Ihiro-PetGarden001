/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 26
 * Save this journey：返回后子页还在；列表滚不到底
 * Measurable rewrite: 返回只关当前子页；列表可滚到最后一行
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';
import { expectClickTargetReady } from './helpers/expect-clickable-and-visible.js';

test.use({ viewport: { width: 1280, height: 900 } });

const MENU = '#ft-wide-more-menu';
const LIST = `${MENU} .ft-wide-more__list`;
const BACK = `${MENU} [data-testid="ft-pref-sheet-back"]`;
const SAMPLE_EMBED = 'co-practice-contract';

async function openPreferencesCatalog(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');
  await expect(page.locator(MENU)).toBeVisible();
}

async function expectLastCatalogRowReachable(page) {
  const list = page.locator(LIST);
  await expect(list).toBeVisible();
  const geom = await list.evaluate((el) => {
    const last = el.querySelector('[data-proxy]:last-of-type') || el.lastElementChild;
    last?.scrollIntoView({ block: 'nearest' });
    const st = getComputedStyle(el);
    const lastBox = last?.getBoundingClientRect();
    const listBox = el.getBoundingClientRect();
    return {
      overflowY: st.overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      lastBottom: lastBox ? lastBox.bottom : 0,
      listBottom: listBox.bottom,
      lastTop: lastBox ? lastBox.top : 0,
      listTop: listBox.top
    };
  });
  expect(
    geom.overflowY === 'auto' || geom.overflowY === 'scroll',
    `Preferences list overflow-y=${geom.overflowY} (列表须能滚)`
  ).toBeTruthy();
  const rows = list.locator('[data-proxy]');
  await expect(rows.first()).toBeVisible();
  const last = rows.last();
  await last.scrollIntoViewIfNeeded();
  const after = await list.evaluate((el) => {
    const nodes = [...el.querySelectorAll('[data-proxy]')];
    const lastEl = nodes[nodes.length - 1];
    const lastBox = lastEl.getBoundingClientRect();
    const listBox = el.getBoundingClientRect();
    return lastBox.bottom <= listBox.bottom + 2 && lastBox.top >= listBox.top - 2;
  });
  expect(after, '返回后列表须能滚到最后一行，整行落在名单视口内').toBe(true);
  await expectClickTargetReady(
    page,
    last,
    'Preferences · last catalog row after scroll'
  );
}

test('row 26: after embed back, Preferences list can reach the last row', async ({
  page
}) => {
  await openPreferencesCatalog(page);
  const row = page.locator(`${MENU} [data-proxy="${SAMPLE_EMBED}"]`);
  await expect(row).toBeVisible({ timeout: 8_000 });
  await row.click();
  await expect(page.locator(BACK)).toBeVisible({ timeout: 5_000 });
  await page.locator(BACK).click();
  await expect(page.locator(BACK)).toBeHidden({ timeout: 5_000 });
  await expect(row).toBeVisible({ timeout: 5_000 });
  await expectLastCatalogRowReachable(page);
});
