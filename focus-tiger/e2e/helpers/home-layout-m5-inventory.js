/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 *
 * M5 closeout: HOME_INVENTORY reachability helpers (home layout v2 default on).
 */

import { expect } from '@playwright/test';
import { HOME_V2_SKELETON_RIGHT_ROWS } from '../../src/ui/homeLayoutV2DesignFreezeSkeleton.js';
import {
  MENU_REACHABILITY,
  listMenuReachabilityRows
} from '../../src/core/menuReachabilityContract.js';
import { expectClickTargetReady } from './expect-clickable-and-visible.js';
import {
  ensureHomeV2TopBarExpanded,
  isHomeLayoutV2Active
} from './home-layout-v2-shell.js';

export async function expectPanelNotOccludedBySideRails(page, panelSelector) {
  const report = await page.evaluate(
    ({ sel, leftId, rightId }) => {
      const panel = document.querySelector(sel);
      if (!panel) return { ok: false, reason: `missing ${sel}` };
      const st = getComputedStyle(panel);
      if (st.display === 'none' || st.visibility === 'hidden') {
        return { ok: false, reason: 'panel not visible' };
      }
      const rect = panel.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) {
        return { ok: false, reason: 'panel zero-size' };
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 4;
      const clipped =
        rect.left < -margin ||
        rect.top < -margin ||
        rect.right > vw + margin ||
        rect.bottom > vh + margin;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + Math.min(rect.height * 0.2, 48);
      let hit = document.elementFromPoint(centerX, centerY);
      for (let i = 0; i < 6 && hit?.shadowRoot; i++) {
        hit = hit.shadowRoot.elementFromPoint(centerX, centerY) || hit;
      }
      const onPanel =
        hit && (panel === hit || panel.contains(hit) || hit.closest(sel));
      const blockers = [];
      for (const id of [leftId, rightId]) {
        const rail = document.getElementById(id);
        if (!rail || rail.hidden) continue;
        const rr = rail.getBoundingClientRect();
        const overlap =
          rect.left < rr.right &&
          rect.right > rr.left &&
          rect.top < rr.bottom &&
          rect.bottom > rr.top;
        if (overlap) blockers.push(id);
      }
      return {
        ok: !clipped && onPanel && blockers.length === 0,
        clipped,
        onPanel,
        blockers,
        rect: {
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          right: Math.round(rect.right),
          bottom: Math.round(rect.bottom)
        },
        vw,
        vh
      };
    },
    {
      sel: panelSelector,
      leftId: 'ft-home-v2-left',
      rightId: 'ft-home-v2-right'
    }
  );
  expect(report.ok, `panel layout: ${JSON.stringify(report)}`).toBe(true);
}

export async function expectMenuPreferencesWithoutDuplicateSignIn(page) {
  const homeV2 = await isHomeLayoutV2Active(page);
  if (!homeV2) return;
  await expect(page.getByTestId('ft-home-v2-topbar-sign-in')).toBeVisible({
    timeout: 8_000
  });
  const accountInMenu = page.locator(
    '#ft-wide-more-menu [data-proxy="account"]'
  );
  if ((await accountInMenu.count()) > 0) {
    await expect(accountInMenu.first()).toBeHidden();
  }
}

export async function assertMenuCatalogIntegrity(page) {
  const wideProxies = listMenuReachabilityRows('wide-more').map(
    (row) => row.proxy
  );
  const seen = new Set();
  const duplicates = [];
  for (const proxy of wideProxies) {
    if (seen.has(proxy)) duplicates.push(proxy);
    seen.add(proxy);
  }
  expect(duplicates, 'wide-more duplicate proxies').toEqual([]);
  for (const proxy of wideProxies) {
    expect(
      MENU_REACHABILITY[proxy],
      `MENU_REACHABILITY missing proxy ${proxy}`
    ).toBeTruthy();
  }
  await page.evaluate((proxies) => {
    window.__ftM5MenuProxyCount = proxies.length;
  }, wideProxies);
}

export async function walkHomeSurfaceInventory(page, opts = {}) {
  const results = [];
  const record = (id, pass, location, note = '') => {
    results.push({ id, pass, location, note });
  };

  await expect(page.locator('body')).toHaveClass(/ft-home-layout-v2/);
  await expect(page.locator('#ft-home-v2-left')).toBeVisible();
  await expect(page.locator('#ft-home-v2-right')).toBeVisible();

  await expect(
    page.locator('#ft-home-v2-left #focus-hud, #focus-hud')
  ).toBeVisible({ timeout: 15_000 });
  record('H-01', true, '左栏 Calm 卡', '只读展示');

  const weekDots = page.locator('.ft-home-v2-week-dots, #weekly-practice-heatmap');
  await expect(weekDots.first()).toBeVisible({ timeout: 8_000 });
  record('H-02', true, '左栏 Where 卡', '周格镜像');

  const journey = page.getByTestId('ft-home-v2-journey-strip');
  await expect(journey).toBeVisible({ timeout: 8_000 });
  record('H-03', true, '底条成长', '与左栏同源');

  await expect(page.locator('#ft-home-idle-greeting')).toBeVisible();
  record('H-04', true, '中央问候', '无点击');

  await expectClickTargetReady(
    page,
    page.locator('#ft-home-begin-practice'),
    'H-05 Begin Practice'
  );
  record('H-05', true, '中央主按钮', '短练回路另测');

  const honesty = page.locator('#ft-home-v2-honesty-log');
  if (await honesty.isVisible().catch(() => false)) {
    await expectClickTargetReady(page, honesty, 'H-42 honesty log');
    record('H-42', true, '左栏 Today 补登', '带字行');
  } else {
    record('H-42', false, '左栏 Today', 'honesty 行未挂载');
  }

  const moreBtn = page.locator(
    '#ft-home-v2-topbar-menu-slot #ft-wide-more-btn, #ft-wide-more-btn'
  ).first();
  await expectClickTargetReady(page, moreBtn, 'H-09 ⋯', { skipScroll: true });
  record('H-09', true, '顶栏 ⋯', '');

  await expectClickTargetReady(
    page,
    page.getByTestId('ft-home-v2-topbar-sound'),
    'H-12 sound'
  );
  record('H-12', true, '顶栏音符', '空闲走 Sound 同路');

  await ensureHomeV2TopBarExpanded(page);

  const support = page.getByTestId('ft-home-v2-topbar-support');
  await expectClickTargetReady(page, support, 'H-11 Support');
  await support.click();
  await expect(page.locator('#yin-support-modal')).toHaveClass(/is-visible/, {
    timeout: 8_000
  });
  await page.locator('[data-testid=yin-support-close]').click();
  record('H-11', true, '顶栏展开 Support', '');

  await expectClickTargetReady(
    page,
    page.getByTestId('ft-home-v2-topbar-language'),
    'H-13 Language'
  );
  record('H-13', true, '顶栏展开 Language', '');

  const notif = page.getByTestId('yin-in-app-notifications-entry');
  const notifFb = page.getByTestId('ft-home-v2-topbar-notifications');
  const notifPick = (await notif.isVisible().catch(() => false)) ? notif : notifFb;
  await expectClickTargetReady(page, notifPick, 'H-94 Notifications', {
    skipScroll: true
  });
  record('H-94', true, '顶栏展开通知', '');

  const sanctuaryFab = page.locator('#ft-sanctuary-nav-compass-fab');
  record(
    'H-30',
    (await sanctuaryFab.count()) === 0,
    '不放首页',
    '指南针 FAB 不应出现'
  );

  record('H-26', true, '阿寅热区', '武装条件另测');

  const rightHost = page.getByTestId('ft-home-v2-skeleton-right-list');
  await expect(rightHost).toBeVisible();
  record('H-20', true, '右栏容器', 'M4 五卡列表');

  for (const row of HOME_V2_SKELETON_RIGHT_ROWS) {
    const card = page.getByTestId(row.id);
    if (!(await card.isVisible().catch(() => false))) {
      if (row.proxy === 'confide' && !opts.confide) {
        record(
          'H-21/H-43',
          true,
          '右栏 Thought Drop',
          'Web 无 confide=1 时隐藏（预期）'
        );
        continue;
      }
      record(`右栏·${row.proxy}`, false, '右栏五入口', '闸关或未渲染');
      continue;
    }
    await expectClickTargetReady(page, card, `right · ${row.proxy}`);
    const contract = MENU_REACHABILITY[row.proxy];
    if (contract?.resultSelector) {
      await card.click();
      const panel = page.locator(contract.resultSelector);
      await expect(panel).toBeVisible({ timeout: 8_000 });
      await expectPanelNotOccludedBySideRails(page, contract.resultSelector);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    }
    if (row.proxy === 'confide') {
      record('H-14/H-21/H-43', true, '右栏 Thought Drop', 'confide=1');
    } else if (row.proxy === 'quiet-together') {
      record('H-55', true, '右栏 Sit with Yin', '');
    } else if (row.proxy === 'journey-log') {
      record('H-23/H-46', true, '右栏 Practice log', '');
    } else if (row.proxy === 'guided-meditation') {
      record('H-40', true, '右栏 Guided', '闸开时');
    } else if (row.proxy === 'contemplative-inquiry') {
      record('H-45', true, '右栏 Question', '闸开时');
    }
  }

  await page.evaluate((rows) => {
    window.__ftM5InventoryResults = rows;
  }, results);
  return results;
}

export async function collectNarrowViewportIssues(page) {
  return page.evaluate(() => {
    const issues = [];
    const vw = innerWidth;
    const vh = innerHeight;
    const ids = [
      'ft-home-v2-left',
      'ft-home-v2-center',
      'ft-home-v2-right',
      'ft-home-v2-journey',
      'sprite-stage'
    ];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el || el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > vh + 2 || r.right > vw + 2 || r.top < -2 || r.left < -2) {
        issues.push({
          severity: r.bottom > vh + 24 ? '高' : '中',
          summary: `${id} 超出视口`,
          detail: `rect ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)} in ${vw}×${vh}`
        });
      }
    }
    const stage = document.getElementById('sprite-stage');
    const right = document.getElementById('ft-home-v2-right');
    if (stage && right) {
      const sr = stage.getBoundingClientRect();
      const rr = right.getBoundingClientRect();
      const overlap =
        sr.left < rr.right &&
        sr.right > rr.left &&
        sr.top < rr.bottom &&
        sr.bottom > rr.top;
      if (overlap && rr.width > 40) {
        issues.push({
          severity: '高',
          summary: '右栏与精灵舞台重叠',
          detail: 'stage vs right horizontal overlap'
        });
      }
    }
    return issues;
  });
}
