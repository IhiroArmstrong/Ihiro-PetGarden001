/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 handtest · rows 18 / 19 — Preferences catalog must omit these rows.
 *
 * Locked into Required test:pr-smoke via test:e2e:smoke title prefix
 * `pref-catalog-absent:`.
 *
 * Proxy names come from `listPreferenceCenterSubgroups` (product catalog),
 * not a handwritten allowlist.
 *
 * Row 18 product decision (PO 2026-12-02):
 * `focus-tiger/docs/issue-entries/docs-handtest-2026-11-27-po-2026-12-02.md`
 * 「网页目录不出现该行；禁止修成勾能留下」. Hide the row. Do not keep the
 * checkbox working on web.
 *
 * Row 19: default user mount is off while
 * `MINDFLOW_NEBULA_CHROME_SUSPENDED === true`. Do not flip a Preferences
 * switch in this spec (web mount is source-suspended; toggling would false-red).
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  expandWideMoreMenuGroup,
  openFreshProductShell,
  openWideMoreMenuIfPresent
} from './helpers/product-shell.js';
import { listPreferenceCenterSubgroups } from '../src/core/preferencesCenterCatalog.js';
import { MINDFLOW_NEBULA_CHROME_SUSPENDED } from '../src/core/mindflowNebula/mindflowNebulaStore.js';

test.use({ viewport: { width: 1280, height: 900 } });

const MENU = '#ft-wide-more-menu';

const CATALOG_VIS_BASE = {
  reminderAvailable: true,
  workEndAvailable: true,
  alwaysOnTopAvailable: true,
  windowLayoutAvailable: true,
  inputRhythmAvailable: false,
  mindflowNebulaAvailable: false,
  newsletterSubmitted: false
};

function catalogRows(visibility = {}) {
  return listPreferenceCenterSubgroups({
    ...CATALOG_VIS_BASE,
    ...visibility
  }).flatMap((group) => group.rows);
}

function proxyByTestId(testId, visibility = {}) {
  const row = catalogRows(visibility).find((entry) => entry.testId === testId);
  if (!row?.proxy) {
    throw new Error(`preferencesCenterCatalog missing testId ${testId}`);
  }
  return row.proxy;
}

const INPUT_RHYTHM_PROXY = proxyByTestId('idle-input-rhythm', {
  inputRhythmAvailable: true
});
const INPUT_RHYTHM_TEST_ID = 'idle-input-rhythm';
const MINDFLOW_PROXY = proxyByTestId('idle-mindflow-nebula', {
  mindflowNebulaAvailable: true
});
const POSITIVE_PROXY = proxyByTestId('idle-co-practice-contract');
const PRESENCE_PROXY = proxyByTestId('idle-presence-field');

function catalogRow(page, proxy) {
  return page.locator(`${MENU} [data-proxy="${proxy}"]`);
}

async function openPreferencesCatalog(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
  const opened = await openWideMoreMenuIfPresent(page);
  expect(opened, 'wide ⋯ must open').toBeTruthy();
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PREFERENCES');
  await expect(page.locator(MENU)).toBeVisible();
}

async function assertPositiveCatalogControl(page) {
  const positive = catalogRow(page, POSITIVE_PROXY);
  const presence = catalogRow(page, PRESENCE_PROXY);
  const positiveCount = await positive.count();
  const presenceCount = await presence.count();
  expect(
    positiveCount + presenceCount,
    `same-page control row must exist (${POSITIVE_PROXY} or ${PRESENCE_PROXY})`
  ).toBeGreaterThan(0);
  const control = positiveCount > 0 ? positive.first() : presence.first();
  await expect(control, 'same-page control row visible').toBeVisible();
}

async function injectCatalogRow(page, { proxy, testId }) {
  await page.evaluate(
    ({ menuSel, proxy: proxyName, testId: id }) => {
      const menu = document.querySelector(menuSel);
      if (!menu) return;
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('data-proxy', proxyName);
      if (id) row.setAttribute('data-testid', id);
      row.textContent = `injected ${proxyName}`;
      menu.appendChild(row);
    },
    { menuSel: MENU, proxy, testId }
  );
}

test('pref-catalog-absent: rows 18 and 19 omit input-rhythm and mindflow-nebula', async ({
  page
}) => {
  expect(INPUT_RHYTHM_PROXY).toBe('input-rhythm');
  expect(MINDFLOW_PROXY).toBe('mindflow-nebula');
  expect(
    MINDFLOW_NEBULA_CHROME_SUSPENDED,
    'row 19 locks default-off mount; do not flip a web switch'
  ).toBe(true);

  await openPreferencesCatalog(page);
  await assertPositiveCatalogControl(page);

  await expect(catalogRow(page, INPUT_RHYTHM_PROXY)).toHaveCount(0);
  await expect(page.locator(`${MENU} [data-testid="${INPUT_RHYTHM_TEST_ID}"]`)).toHaveCount(
    0
  );
  await expect(catalogRow(page, MINDFLOW_PROXY)).toHaveCount(0);

  await injectCatalogRow(page, {
    proxy: INPUT_RHYTHM_PROXY,
    testId: INPUT_RHYTHM_TEST_ID
  });
  let rhythmMessage = '';
  try {
    await expect(catalogRow(page, INPUT_RHYTHM_PROXY)).toHaveCount(0);
    expect(true, 'expected injected input-rhythm row to fail count=0').toBe(false);
  } catch (err) {
    rhythmMessage = err instanceof Error ? err.message : String(err);
  }
  expect(rhythmMessage).toMatch(/input-rhythm|toHaveCount|count/i);

  await injectCatalogRow(page, {
    proxy: MINDFLOW_PROXY,
    testId: 'idle-mindflow-nebula'
  });
  let nebulaMessage = '';
  try {
    await expect(catalogRow(page, MINDFLOW_PROXY)).toHaveCount(0);
    expect(true, 'expected injected mindflow-nebula row to fail count=0').toBe(
      false
    );
  } catch (err) {
    nebulaMessage = err instanceof Error ? err.message : String(err);
  }
  expect(nebulaMessage).toMatch(/mindflow-nebula|toHaveCount|count/i);
});
