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
  PRODUCT_IDLE_MENU_VISIBILITY,
  listMenuReachabilityRows as listMenuRows
} from '../../src/core/menuReachabilityContract.js';
import { expectClickTargetReady } from './expect-clickable-and-visible.js';
import { M5_INVENTORY_SPEC } from './home-layout-m5-inventory-spec.js';
import {
  expandWideMoreMenuGroup,
  openWideMoreMenuIfPresent
} from './product-shell.js';
import { listSecondaryChromeEntries } from '../../src/core/idleChromeOrchestration.js';
import {
  ensureHomeV2TopBarExpanded,
  isHomeLayoutV2Active
} from './home-layout-v2-shell.js';

const M5_MENU_SPOT_PROXIES = new Set([
  'honesty',
  'five-moments',
  'companion',
  'ground-exercise',
  'guided-meditation',
  'daily-noticing',
  'contemplative-inquiry',
  'journey-log',
  'presence-signals',
  'daily-quote',
  'zen-cinema',
  'wallpapers',
  'art-collection',
  'quiet-together',
  'focus-circle',
  'community',
  'reminder',
  'sound',
  'language',
  'help-center',
  'notifications'
]);

const M5_RITUAL_PROXIES = [
  'ritual-morning',
  'ritual-emotional-reset',
  'ritual-work-transition'
];

export function finalizeM5InventoryRow(row, spec) {
  if (row.clickOverride) row.e2eClicked = row.clickOverride;
  else if (row.e2eClicked) {
    /* keep */
  } else if (row.clicked === true) row.e2eClicked = '是';
  else if (row.clicked === false) row.e2eClicked = '否';
  else if (row.pass === false) row.e2eClicked = '否';
  else if (row.pass === true) row.e2eClicked = '否';
  else if (spec?.tier === 'absent') row.e2eClicked = '不适用';
  else if (spec?.tier?.startsWith('defer-')) row.e2eClicked = '不适用';
  else if (spec?.tier === 'menu' && M5_MENU_SPOT_PROXIES.has(spec.proxy)) {
    row.e2eClicked = '否';
  } else if (M5_RITUAL_PROXIES.includes(spec?.proxy)) {
    row.e2eClicked = '否';
  } else row.e2eClicked = '未测';

  if (row.visibleOverride) row.e2eVisible = row.visibleOverride;
  else if (row.e2eVisible) {
    /* keep */
  } else if (row.pass === false) row.e2eVisible = '否';
  else if (row.pass === null && row.id === 'H-42') row.e2eVisible = '否';
  else if (
    row.pass === null &&
    (row.id === 'H-06' || row.id === 'H-07' || row.id === 'H-08')
  ) {
    row.e2eVisible = '否';
  } else if (spec?.tier === 'absent') row.e2eVisible = '否';
  else if (spec?.tier?.startsWith('defer-')) row.e2eVisible = '不适用';
  else if (spec?.tier === 'menu' && M5_MENU_SPOT_PROXIES.has(spec.proxy)) {
    row.e2eVisible = '是';
  } else if (M5_RITUAL_PROXIES.includes(spec?.proxy)) {
    row.e2eVisible = '是';
  } else if (row.pass === null) row.e2eVisible = '未测';
  else if (row.pass === true) row.e2eVisible = '是';
  else if (spec?.tier === 'menu' || spec?.tier === 'menu-optional') {
    row.e2eVisible = '未测';
  } else row.e2eVisible = '未测';
  return row;
}

export function renderM5CloseoutReportTableLines(rows) {
  return rows.map((r) => {
    const note = (r.note || '').replace(/\|/g, '\\|');
    return `| ${r.id} | ${r.location} | ${r.e2eClicked} | ${r.e2eVisible} | ${note} |`;
  });
}

export function patchM5CloseoutReportMarkdown(markdown, rows) {
  const tableLines = renderM5CloseoutReportTableLines(rows);
  const header =
    '| ID | 新位置（v2 默认） | e2e 点到 | 看得见 | 备注 |\n|---|---|---|---|---|';
  const block = `${header}\n${tableLines.join('\n')}`;
  const re =
    /\| ID \| 新位置（v2 默认） \| e2e 点到 \| 看得见 \| 备注 \|\n\|---\|---\|---\|---\|---\|\n(?:\| H-\d+ \|[^\n]*\n){94}/;
  if (!re.test(markdown)) {
    throw new Error('home-layout-m5-closeout-report.md: table block not found');
  }
  return markdown.replace(re, block);
}

export function buildM5InventoryReportRows(partialResults) {
  const byId = new Map(partialResults.map((r) => [r.id, { ...r }]));
  for (const spec of M5_INVENTORY_SPEC) {
    if (byId.has(spec.id)) {
      finalizeM5InventoryRow(byId.get(spec.id), spec);
      continue;
    }
    let note = '本 spec 宽屏未逐点该行';
    if (spec.tier === 'defer-cold') note = '冷启动；本 spec 不遍历';
    if (spec.tier === 'defer-narrow') note = '窄屏专测；本用例 1280 宽屏不点';
    if (spec.tier === 'defer-electron') note = '桌面 Electron；Web 不测';
    if (spec.tier === 'menu-optional') note = '闸关或未解锁时不强求 ⋯ 行';
    if (spec.tier === 'menu') note = `⋯ proxy=${spec.proxy || '—'}`;
    if (spec.tier === 'absent') note = '设计上不应出现在首页';
    const row = {
      id: spec.id,
      location: spec.location,
      pass: null,
      note
    };
    finalizeM5InventoryRow(row, spec);
    byId.set(spec.id, row);
  }
  const h37 = byId.get('H-37');
  if (h37) {
    h37.e2eVisible = '否';
    h37.e2eClicked = '不适用';
    h37.note =
      'v2 顶栏 Sign in；⋯ 内 account 行隐藏（子测 assertMenuPreferencesWithoutDuplicateSignIn）';
  }
  for (const id of ['H-75', 'H-76', 'H-77']) {
    const row = byId.get(id);
    if (!row) continue;
    row.e2eVisible = '否';
    row.e2eClicked = '不适用';
    row.note =
      'T134-K3：⋯ ritual.menu_group 段三行已移除（底层 RitualFlow 与深链保留）';
  }
  const h46 = byId.get('H-46');
  if (h46) {
    h46.e2eVisible = '是';
    h46.e2eClicked = '否';
  }
  const h42 = byId.get('H-42');
  if (h42) {
    h42.e2eVisible = '否';
    if (h42.pass !== true) h42.e2eClicked = '否';
  }
  for (const id of ['H-06', 'H-07', 'H-08']) {
    const row = byId.get(id);
    if (!row) continue;
    if (row.pass === null) row.e2eVisible = '否';
  }
  return M5_INVENTORY_SPEC.map((s) => byId.get(s.id));
}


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
        ok: !clipped && blockers.length === 0,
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
  const vis = { ...PRODUCT_IDLE_MENU_VISIBILITY, confideUserVisible: true };
  const wideProxies = listMenuRows('wide-more', vis).map((row) => row.proxy);
  const seen = new Set();
  const duplicates = [];
  for (const proxy of wideProxies) {
    if (seen.has(proxy)) duplicates.push(proxy);
    seen.add(proxy);
  }
  expect(duplicates, 'wide-more duplicate proxies').toEqual([]);
  for (const proxy of wideProxies) {
    expect(MENU_REACHABILITY[proxy], `missing ${proxy}`).toBeTruthy();
  }
  const ok = await openWideMoreMenuIfPresent(page);
  expect(ok, '⋯ 须能打开').toBe(true);
  const account = page.locator('#ft-wide-more-menu [data-proxy="account"]').first();
  if ((await account.count()) > 0) await expect(account).toBeHidden();
  const spot = [
    ['MENU_GROUP_PRACTICE', ['honesty', 'five-moments', 'companion', 'ground-exercise', 'guided-meditation', 'daily-noticing', 'contemplative-inquiry']],
    ['MENU_GROUP_RECORDS', ['journey-log', 'presence-signals']],
    ['MENU_GROUP_INSPIRATION', ['daily-quote', 'zen-cinema', 'wallpapers', 'art-collection']],
    ['MENU_GROUP_NOT_ALONE', ['quiet-together', 'focus-circle', 'community']],
    ['MENU_GROUP_PREFERENCES', ['reminder', 'sound', 'language', 'help-center', 'notifications']]
  ];
  for (const [groupKey, proxies] of spot) {
    await expandWideMoreMenuGroup(page, groupKey);
    for (const proxy of proxies) {
      await expect(
        page.locator(`#ft-wide-more-menu [data-proxy="${proxy}"]`).first(),
        `menu row ${proxy}`
      ).toBeVisible({ timeout: 8_000 });
    }
  }
  // T134-K3: duplicate RitualFlow rows are gone from ⋯; Arrival Practice is listed instead.
  for (const proxy of M5_RITUAL_PROXIES) {
    await expect(
      page.locator(`#ft-wide-more-menu [data-proxy="${proxy}"]`),
      `ritual row ${proxy} removed from ⋯`
    ).toHaveCount(0);
  }
  await expect(
    page.locator(
      '#ft-wide-more-menu .ft-wide-more__section-header[data-group="ritual.menu_group"]'
    ),
    'ritual.menu_group removed from ⋯'
  ).toHaveCount(0);
  await expandWideMoreMenuGroup(page, 'MENU_GROUP_PRACTICE');
  await expect(
    page.locator('#ft-wide-more-menu [data-proxy="arrival-practice"]').first(),
    'menu row arrival-practice'
  ).toBeVisible({ timeout: 8_000 });
  await page.keyboard.press('Escape');
  await page.evaluate((n) => {
    window.__ftM5MenuProxyCount = n;
  }, wideProxies.length);
}

export async function walkHomeSurfaceInventory(page, opts = {}) {
  const results = [];
  const record = (
    id,
    pass,
    location,
    note = '',
    clicked = false,
    visibleOverride
  ) => {
    results.push({ id, pass, location, note, clicked, visibleOverride });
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
  record('H-03', true, '底条 Your journey（与 Where 同源）', '与左栏同源', false);

  await expect(page.locator('#ft-home-idle-greeting')).toBeVisible();
  record('H-04', true, '中央问候', '无点击');

  await expectClickTargetReady(
    page,
    page.locator('#ft-home-begin-practice'),
    'H-05 Begin Practice'
  );
  record('H-05', true, '中央 Begin Practice', 'inventory 主测已点', true);

  const honesty = page.locator('#ft-home-v2-honesty-log');
  if (await honesty.isVisible().catch(() => false)) {
    await expectClickTargetReady(page, honesty, 'H-42 honesty log');
    record('H-42', true, '左栏 Today 补登', '带字行');
  } else {
    record(
      'H-42',
      null,
      '左栏 Today 补登带字行',
      '未能自动化：v2 隐藏带字行；补登走 ⋯ honesty（开放项·本刀不修布局）'
    );
  }

  const qsHidden = await page.evaluate(() => {
    const hidden = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return true;
      const st = getComputedStyle(el);
      return (
        st.display === 'none' ||
        st.visibility === 'hidden' ||
        el.hidden ||
        el.getBoundingClientRect().width < 2
      );
    };
    return {
      quick: hidden('#ft-wide-home-quickstart'),
      sit: hidden('#ft-wide-home-sit'),
      honestyBall: hidden('#ft-wide-home-honesty')
    };
  });
  record(
    'H-06',
    qsHidden.quick ? null : true,
    '主按钮下方 Quick Start（v2 宽屏三球行隐藏）',
    qsHidden.quick
      ? 'v2 宽屏隐藏三球行；走 ⋯ companion / 右栏代理'
      : '三球行可见',
    false,
    qsHidden.quick ? '否' : '是'
  );
  record(
    'H-07',
    qsHidden.sit ? null : true,
    '主按钮下方 Sit（v2 宽屏三球行隐藏）',
    qsHidden.sit ? 'v2 宽屏隐藏三球行' : '三球行可见',
    false,
    qsHidden.sit ? '否' : '是'
  );
  record(
    'H-08',
    qsHidden.honestyBall ? null : true,
    '主按钮下方 Five Moments（v2 宽屏三球行隐藏）',
    qsHidden.honestyBall ? 'v2 宽屏隐藏；走 ⋯ five-moments' : '三球行可见',
    false,
    qsHidden.honestyBall ? '否' : '是'
  );

  const moreBtn = page.locator(
    '#ft-home-v2-topbar-menu-slot #ft-wide-more-btn, #ft-wide-more-btn'
  ).first();
  await expectClickTargetReady(page, moreBtn, 'H-09 ⋯', { skipScroll: true });
  record('H-09', true, '顶栏 ⋯', 'inventory 主测已开菜单', true);

  await expectClickTargetReady(
    page,
    page.getByTestId('ft-home-v2-topbar-sound'),
    'H-12 sound'
  );
  record('H-12', true, '顶栏音符 → 菜单 Sound 同路', 'inventory 主测已点', true);

  await ensureHomeV2TopBarExpanded(page);

  const support = page.getByTestId('ft-home-v2-topbar-support');
  await expectClickTargetReady(page, support, 'H-11 Support');
  await support.click();
  await expect(page.locator('#yin-support-modal')).toHaveClass(/is-visible/, {
    timeout: 8_000
  });
  await page.locator('[data-testid=yin-support-close]').click();
  record('H-11', true, '顶栏展开 Support Yin', '点开 Support 模态', true);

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
  record('H-94', true, '顶栏展开 Notifications', 'inventory 主测已点', true);

  const sanctuaryFab = page.locator('#ft-sanctuary-nav-compass-fab');
  record(
    'H-30',
    (await sanctuaryFab.count()) === 0,
    '不放首页',
    '指南针 FAB 不应出现'
  );

  const tapAnchor = page.locator('#idle-yin-tap-anchor');
  const tapPresent = (await tapAnchor.count()) > 0;
  record(
    'H-26',
    tapPresent ? true : null,
    '阿寅摸头热区',
    tapPresent ? 'DOM 在；武装/表现另测' : '未武装未渲染'
  );

  const ear = page.locator('#confide-ear-chrome');
  const earVis = opts.confide && (await ear.isVisible().catch(() => false));
  record(
    'H-14',
    earVis ? true : null,
    '宽屏倾听耳（Web 仅 confide=1；Electron 首包）',
    opts.confide
      ? earVis
        ? 'confide=1 可见'
        : '本跑未见倾听耳节点可见'
      : '本 spec 用 confide=1'
  );

  const rightHost = page.getByTestId('ft-home-v2-skeleton-right-list');
  await expect(rightHost).toBeVisible();
  record('H-20', true, '右栏容器', 'M4 五卡列表');

  for (const row of HOME_V2_SKELETON_RIGHT_ROWS) {
    const card = page.getByTestId(row.id);
    if (!(await card.isVisible().catch(() => false))) {
      if (row.proxy === 'confide') {
        record(
          'H-21',
          false,
          '右栏 Thought Drop',
          '右栏五卡之一应可见可点',
          false
        );
      }
      continue;
    }
    await expectClickTargetReady(page, card, `right · ${row.proxy}`);
    const contract =
      row.proxy === 'quiet-together'
        ? // T134-K5: right-rail Sit with Yin opens the five-step SimpleSitUI.
          { resultSelector: '#simple-sit-overlay' }
        : MENU_REACHABILITY[row.proxy];
    if (contract?.resultSelector) {
      await card.click();
      const panel = page.locator(contract.resultSelector);
      await expect(panel).toBeVisible({ timeout: 8_000 });
      await expectPanelNotOccludedBySideRails(page, contract.resultSelector);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    }
    if (row.proxy === 'confide') {
      record(
        'H-21',
        true,
        '右栏 Thought Drop',
        '右栏卡点开倾诉面',
        true
      );
      record(
        'H-43',
        null,
        '右栏 + ⋯ 倾诉',
        '⋯ confide 行本 spec 分组 spot 未点；catalog 含 proxy'
      );
    } else if (row.proxy === 'quiet-together') {
      record('H-55', true, '右栏 Sit with Yin', '右栏卡可点', true);
    } else if (row.proxy === 'ground-exercise') {
      record('H-23', true, '右栏 Grounding（v2 第 5 槽，替换 Practice log）', '右栏卡可点', true);
    } else if (row.proxy === 'journey-log') {
      record('H-23', true, '右栏 Records（v2 以 Practice log 卡代表）', '右栏卡可点', true);
      record(
        'H-46',
        null,
        '右栏 Practice log / ⋯ 旅程',
        '⋯ journey-log 行 spot 可见未点'
      );
    } else if (row.proxy === 'guided-meditation') {
      record('H-40', true, '右栏 Guided / ⋯ 冥想', '右栏卡可点', true);
    } else if (row.proxy === 'my-practices') {
      // T134-K5: slot 4 is My Personal Rituals; Sit with a question stays in ⋯.
      record('H-45', true, '⋯ 静观（Sit with a question 保留在 ⋯ 菜单）', '右栏第 4 槽改为 My Personal Rituals', true);
    }
  }


  const full = buildM5InventoryReportRows(results);
  for (const row of full) {
    if (!row.location && row.id) {
      const spec = M5_INVENTORY_SPEC.find((s) => s.id === row.id);
      if (spec) row.location = spec.location;
    }
  }
  expect(full.filter((r) => r.pass === false).map((r) => r.id)).toEqual([]);
  await page.evaluate((rows) => {
    window.__ftM5InventoryResults = rows;
  }, full);
  return full;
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
