/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentence · row 7
 * 收藏区出现不是收藏的行
 * Measurable rewrite: 收藏列表只含当前收藏
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  openFreshProductShell,
  openWideMoreMenuIfPresent,
  pickWideMoreRadialGroup
} from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

test('row 7: favorites block contains only the current favorites', async ({
  page
}) => {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);

  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, '宽屏须能打开 ⋯').toBeTruthy();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_INSPIRATION');

  const menu = page.locator('#ft-wide-more-menu');
  const heart = menu.locator('[data-testid="menu-favorite-daily-quote"]');
  await expect(heart).toBeVisible({ timeout: 10_000 });
  await heart.click();

  const favorites = menu.locator(
    '.ft-wide-more__section[data-group="MENU_GROUP_MY_FAVORITES"]'
  );
  await expect(favorites, '收藏区可见').toBeVisible();

  const proxies = await favorites.evaluate((el) =>
    [...el.querySelectorAll('[data-proxy]')]
      .map((node) => node.getAttribute('data-proxy'))
      .filter(Boolean)
  );
  expect(
    proxies,
    '收藏区出现不是收藏的行（收藏列表只含当前收藏）'
  ).toEqual(['daily-quote']);
  expect(
    proxies.includes('art-collection') || proxies.includes('zen-cinema'),
    '收藏区不得出现未点心形的灵感行'
  ).toBe(false);

  const stray = await menu.evaluate(() => {
    /** @type {{ proxy: string, group: string | null, unlabeled: boolean }[]} */
    const rows = [];
    for (const section of document.querySelectorAll(
      '#ft-wide-more-menu .ft-wide-more__section'
    )) {
      const unlabeled = !section.querySelector(
        ':scope > .ft-wide-more__section-header'
      );
      const isFav =
        section.getAttribute('data-group') === 'MENU_GROUP_MY_FAVORITES';
      if (!unlabeled && !isFav) continue;
      for (const node of section.querySelectorAll('[data-proxy]')) {
        const proxy = node.getAttribute('data-proxy');
        if (proxy) {
          rows.push({
            proxy,
            group: section.getAttribute('data-group'),
            unlabeled
          });
        }
      }
    }
    return rows;
  });
  expect(
    stray.filter((row) => row.proxy !== 'daily-quote'),
    '收藏区（含无组标题的续行）不得出现不是收藏的行'
  ).toEqual([]);
});
