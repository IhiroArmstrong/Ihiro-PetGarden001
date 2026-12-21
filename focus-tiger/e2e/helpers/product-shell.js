/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import http from 'node:http';
import { expect } from '@playwright/test';
import {
  installExternalNetworkMocks,
  installHeavyLocalMediaStubs
} from './mock-external-network.js';
import { dismissReflectionViaWisdomHold } from './reflection-dismiss.js';
import { wideMoreMenuGroupForProxy } from '../../src/core/wideMenuRadialLayout.js';
import {
  attachOpenStage,
  classifyOpenShellError,
  decideOpenShellAttempt,
  recordOpenShellEvent,
  useOpenShellReliabilityMode
} from './open-shell-metrics.js';
import {
  expectIdleSitEntryVisible,
  isHomeLayoutV2Active
} from './home-layout-v2-shell.js';

/** @type {WeakMap<import('@playwright/test').Page, true>} */
const externalMocksByPage = new WeakMap();

const PREVIEW_ORIGIN = 'http://127.0.0.1:5199';

/**
 * Local ambient audio/video are tens of MB. Chromium keeps sockets on :5199;
 * the next `openFreshProductShell` goto then times out (E′ pre-push smoke).
 * CI always stubbed; local must match so required `test:e2e:smoke` is honest.
 * @returns {boolean}
 */
export function shouldInstallHeavyLocalMediaStubs() {
  return true;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * CI static :5199 can stop answering mid-suite. Probe before goto so a
 * dead socket fails fast and the next attempt waits, instead of burning
 * a 40s navigation timeout on a server that is not listening.
 * @param {number} timeoutMs
 * @returns {Promise<boolean>}
 */
function probePreviewOnce(timeoutMs) {
  return new Promise((resolve) => {
    const req = http.get(PREVIEW_ORIGIN + '/', { timeout: timeoutMs }, (res) => {
      res.resume();
      resolve(Boolean(res.statusCode && res.statusCode < 500));
    });
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
  });
}

/** @returns {Promise<boolean>} */
async function waitForPreviewHealthy() {
  const gapsMs = [0, 2_000, 4_000];
  for (const gapMs of gapsMs) {
    if (gapMs) await sleep(gapMs);
    if (await probePreviewOnce(3_000)) return true;
  }
  return false;
}

/**
 * 清 focus-tiger.* localStorage 并等待产品壳 Sit 可见。
 * CI `vite preview` 上「每个用例首次导航」常挂到 expect 超时；内部短重试，
 * 避免外层 1.1m 红 + 33s retry 把 visibility job 拖死。
 * @param {import('@playwright/test').Page} page
 * @param {{ path?: string, query?: Record<string, string | number | boolean>, skipColdStartOverlay?: boolean }} [opts]
 */
export async function openFreshProductShell(page, opts = {}) {
  // Default short Focus target + skip duration picker (product UI uses chips when
  // `sessionMinutes` is absent). Override via opts.query / opts.path as needed.
  const params = new URLSearchParams({ product: '1', sessionMinutes: '1' });
  for (const [key, value] of Object.entries(opts.query || {})) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  const path = opts.path ?? `/?${params.toString()}`;
  // Wipe focus-tiger.* once per browser context (before first paint).
  // Must NOT wipe again on later reload/goto in the same context — helpers such as
  // seedMixedPracticeDaysAndReload set storage then reload; a per-navigation wipe
  // would erase the seed and false-fail heatmap lit asserts (null→lit).
  const skipColdStart = opts.skipColdStartOverlay === true;
  await page.addInitScript((SKIP_COLD_START) => {
    try {
      if (sessionStorage.getItem('__ftE2eStorageGate') !== '1') {
        sessionStorage.setItem('__ftE2eStorageGate', '1');
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith('focus-tiger.')) localStorage.removeItem(key);
        }
      }
      // Opt-in only (opts.skipColdStartOverlay === true): Home Layout v2
      // visibility shards pre-mark cold-start Why Samatia deck (5-card group)
      // + Five Moments compass first card as seen, mirroring
      // e2e/helpers/cold-start-overlay.js, so fresh-user overlays do not cover
      // the v2 Begin Practice entry. Default keeps the real cold-start flow
      // for cold-start specs (flower-welcome, t76-cold-start-direct-sit, ...).
      if (SKIP_COLD_START) {
        try {
          localStorage.setItem('focus-tiger.cold-start-goal-seen.v1', '1');
          localStorage.setItem('focus-tiger.five-moments-compass-seen.v1', '1');
        } catch {
          /* ignore */
        }
      }
      // Auto first-run wellness card is off. Dedicated tests pass
      // ?wellnessFirst=1 to force the QA Got it card.
      if (/(?:^|[?&])wellnessFirst=1(?:&|$)/.test(location.search)) {
        localStorage.removeItem('focus-tiger.wellness-disclaimer-seen.v1');
      }
    } catch {
      /* ignore */
    }
  }, skipColdStart);

  // Static dist server + single local attempt. Do NOT about:blank between
  // retries — that raced with in-flight goto ("interrupted by about:blank").
  if (!externalMocksByPage.has(page)) {
    await installExternalNetworkMocks(page, {
      allowCloud: opts.allowCloud === true
    });
    if (shouldInstallHeavyLocalMediaStubs()) {
      await installHeavyLocalMediaStubs(page);
    }
    externalMocksByPage.set(page, true);
  }

  const useReliability = useOpenShellReliabilityMode();
  const attempts = useReliability ? 2 : 1;
  const gotoMs = useReliability ? 40_000 : 45_000;
  const readyMs = useReliability ? 35_000 : 30_000;
  const sitMs = useReliability ? 15_000 : 10_000;

  let lastErr;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const previewHealthy = useReliability
        ? await waitForPreviewHealthy()
        : true;
      if (
        decideOpenShellAttempt({ useReliability, previewHealthy }) ===
        'abort_preview'
      ) {
        throw attachOpenStage(
          new Error(':5199 did not answer before goto'),
          'preview_unhealthy'
        );
      }
      await withOpenStage('goto_timeout', () =>
        page.goto(path, {
          waitUntil: 'domcontentloaded',
          timeout: gotoMs
        })
      );
      await withOpenStage('app_ready_timeout', () =>
        page.waitForFunction(() => window.__FT_APP_READY__ === true, {
          timeout: readyMs
        })
      );
      await withOpenStage('sit_invisible', async () => {
        await expectIdleSitEntryVisible(page, sitMs);
        await expect(
          page
            .locator(
              '#ft-home-begin-practice, #ft-wide-home-sit, #ft-narrow-home-sit, #btn-focus'
            )
            .first()
        ).toBeVisible();
      });
      recordOpenShellEvent({
        stage: 'ok',
        attempt,
        ok: true,
        helperRetry: attempt > 0
      });
      return;
    } catch (err) {
      lastErr = err;
      recordOpenShellEvent({
        stage: classifyOpenShellError(err),
        attempt,
        ok: false
      });
    }
  }
  throw lastErr;
}

/**
 * @param {import('./open-shell-metrics.js').OpenShellStage} stage
 * @param {() => Promise<unknown>} fn
 */
async function withOpenStage(stage, fn) {
  try {
    return await fn();
  } catch (err) {
    throw attachOpenStage(err, stage);
  }
}

/**
 * 点 Sit：两侧首页三球已取代 dock pill（pill 被 park 到屏外，只留作代理源，
 * 直接 `.click()` 会「element is outside of the viewport」）。三球都不在才回退 pill。
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<void>}
 */
export async function clickSitEntry(page) {
  if (await isHomeLayoutV2Active(page)) {
    await page.evaluate(() => {
      const el = document.getElementById('btn-focus');
      if (!el || el.disabled || el.hidden) {
        throw new Error('btn-focus unavailable for v2 Sit proxy');
      }
      const prev = el.style.pointerEvents;
      el.style.pointerEvents = 'auto';
      el.click();
      el.style.pointerEvents = prev;
    });
    return;
  }
  for (const id of [
    '#ft-home-begin-practice',
    '#ft-wide-home-sit',
    '#ft-narrow-home-sit'
  ]) {
    const ball = page.locator(id);
    if (await ball.isVisible().catch(() => false)) {
      await ball.click();
      return;
    }
  }
  await page.locator('#btn-focus').click();
}

/**
 * 点首页左球 Breath practice（DOM id 仍为 quickstart / #quick-start-focus）。
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<void>}
 */
export async function clickQuickStartEntry(page) {
  // Home Layout v2: the visible Breath practice entry is Begin Practice
  // (#ft-home-begin-practice wide / #ft-narrow-home-begin-practice narrow);
  // legacy three-ball quickstart hosts are hidden under v2.
  if (await isHomeLayoutV2Active(page)) {
    for (const id of [
      '#ft-home-begin-practice',
      '#ft-narrow-home-begin-practice'
    ]) {
      const begin = page.locator(id);
      if (await begin.isVisible().catch(() => false)) {
        await begin.click();
        return;
      }
    }
  }
  for (const id of ['#ft-wide-home-quickstart', '#ft-narrow-home-quickstart']) {
    const ball = page.locator(id);
    if (await ball.isVisible().catch(() => false)) {
      await ball.click();
      return;
    }
  }
  await page.locator('#quick-start-focus').click();
}

/** @deprecated alias — home left ball opens Breath practice */
export async function clickBreathPracticeEntry(page) {
  await clickQuickStartEntry(page);
}

/** Radial or flat degenerate list — only one phase is visible at a time. */
export async function expectWideMoreMenuShellVisible(page) {
  await expect(
    page.locator(
      '#ft-wide-more-radial:not([hidden]), #ft-wide-more-menu:not([hidden])'
    ).first()
  ).toBeVisible({ timeout: 5_000 });
}

/**
 * 若宽屏 ⋯ 可见则打开 More 菜单。
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<boolean>}
 */
export async function openWideMoreMenuIfPresent(page) {
  const canOpen = await page.evaluate(() => {
    const btn = document.getElementById('ft-wide-more-btn');
    return Boolean(btn && !btn.hidden);
  });
  if (!canOpen) return false;
  const shell = page.locator(
    '#ft-wide-more-radial:not([hidden]), #ft-wide-more-menu:not([hidden])'
  ).first();
  if (await shell.isVisible().catch(() => false)) return true;
  const expanded = await page.locator('#ft-wide-more-btn').getAttribute('aria-expanded');
  if (expanded !== 'true') {
    await page.locator('#ft-wide-more-btn').click({ force: true });
  }
  if (!(await shell.isVisible().catch(() => false))) {
    await page.evaluate(() => {
      const menu = window.__wideIdleMoreMenu;
      menu?.setSuppressed?.(false);
      menu?.setIdle?.(true);
      menu?.openMenu?.();
    });
  }
  await expectWideMoreMenuShellVisible(page);
  return true;
}

/**
 * Radial index (knife 3): open a group list from the five icons.
 * @param {import('@playwright/test').Page} page
 * @param {string} groupKey
 */
export async function pickWideMoreRadialGroup(page, groupKey) {
  await expectWideMoreMenuShellVisible(page);
  const radialIcon = page.locator(
    `#ft-wide-more-radial:not([hidden]) [data-group="${groupKey}"]`
  );
  if ((await radialIcon.count()) > 0) {
    await expect(radialIcon).toBeVisible({ timeout: 5_000 });
    await radialIcon.click();
    await expect(page.locator('#ft-wide-more-menu')).toBeVisible({
      timeout: 5_000
    });
    return;
  }

  // Degenerate flat list (short innerHeight / top-clipped icons): radial hidden.
  const menu = page.locator('#ft-wide-more-menu');
  if (!(await menu.isVisible().catch(() => false))) return;
  const header = page.locator(
    `#ft-wide-more-menu .ft-wide-more__section-header[data-group="${groupKey}"]`
  );
  if (!(await header.isVisible().catch(() => false))) return;
  if ((await header.getAttribute('aria-expanded')) === 'true') return;
  await header.click();
  await expect(header).toHaveAttribute('aria-expanded', 'true', {
    timeout: 3_000
  });
}

/**
 * Expand a collapsible wide ⋯ section before clicking a parked row.
 * @param {import('@playwright/test').Page} page
 * @param {string} groupKey
 */
export async function expandWideMoreMenuGroup(page, groupKey) {
  await pickWideMoreRadialGroup(page, groupKey);
  const header = page.locator(
    `#ft-wide-more-menu .ft-wide-more__section-header[data-group="${groupKey}"]`
  );
  if (!(await header.isVisible().catch(() => false))) return;
  if ((await header.getAttribute('aria-expanded')) === 'true') return;
  await header.click();
  await expect(header).toHaveAttribute('aria-expanded', 'true', {
    timeout: 3_000
  });
}

/**
 * Honesty Check-in：宽屏 ⋯ Practice 行 / 窄屏首页 Honesty 球 / 抽屉 Practice 行 / dock 补登。
 * Home `#ft-*-home-honesty` 走 idleChrome `onHonesty` → 时长三选一（非 Five Moments）。
 * @param {import('@playwright/test').Page} page
 */
export async function clickHonestyCheckInEntry(page) {
  if (await openWideMoreMenuIfPresent(page)) {
    await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
    const honestyRow = page.locator('#ft-wide-more-menu [data-proxy="honesty"]');
    if ((await honestyRow.count()) > 0) {
      await honestyRow.click();
      return;
    }
  }
  for (const id of ['#ft-narrow-home-honesty', '#ft-wide-home-honesty']) {
    const homeHonesty = page.locator(id);
    if (await homeHonesty.isVisible().catch(() => false)) {
      await homeHonesty.click();
      return;
    }
  }
  const grabber = page.locator(
    '.ft-narrow-grabber, #ft-narrow-options-grabber, [data-proxy="sheet"]'
  );
  if (await grabber.first().isVisible().catch(() => false)) {
    await grabber.first().click();
    const drawerHonesty = page.locator(
      '#ft-narrow-options-drawer [data-proxy="honesty"]'
    );
    if (await drawerHonesty.isVisible().catch(() => false)) {
      await drawerHonesty.click();
      return;
    }
  }
  await page.locator('#honesty-idle-entry').evaluate((el) => {
    el.style.pointerEvents = 'auto';
    /** @type {HTMLElement} */ (el).click();
  });
}

/**
 * 经宽屏 ⋯（若有）打开提醒等代理入口；Breath 走首页左球；Honesty Check-in 走菜单。
 * @param {import('@playwright/test').Page} page
 * @param {'honesty'|'breath'|'reminder'|'work-end'|'desk-start'|'sound'|'language'} proxy
 */
export async function clickWideMoreProxyOrDirect(page, proxy) {
  if (proxy === 'honesty') {
    await clickHonestyCheckInEntry(page);
    return;
  }
  if (proxy === 'breath') {
    await clickBreathPracticeEntry(page);
    return;
  }
  const direct = {
    honesty: '#honesty-idle-entry',
    breath: '#micro-ritual-idle-entry',
    reminder: '#reminder-preference-toggle',
    'work-end': '#work-end-preference-toggle',
    'desk-start': '#desk-start-preference-toggle',
    sound: '.ambient-soundscape__fab',
    language: '#language-preference-panel'
  }[proxy];
  if (await openWideMoreMenuIfPresent(page)) {
    const groupKey = wideMoreMenuGroupForProxy(proxy);
    if (groupKey) await expandWideMoreMenuGroup(page, groupKey);
    const row = page.locator(`#ft-wide-more-menu [data-proxy="${proxy}"]`);
    await row.scrollIntoViewIfNeeded();
    if (proxy === 'reminder') {
      // Hover first: in-app-reminder tip used to steal the row click.
      await row.hover();
    }
    await row.click();
    return;
  }
  if (proxy === 'work-end') {
    const opened = await page.evaluate(() => {
      const ui = window.__workEndInvite?.settings;
      if (ui?.openPanel) {
        ui.openPanel();
        return true;
      }
      return false;
    });
    if (opened) return;
  }
  if (proxy === 'reminder') {
    const opened = await page.evaluate(() => {
      const ui = window.__inAppReminder?.settings;
      if (ui?.openPanel) {
        ui.openPanel();
        return true;
      }
      return false;
    });
    if (opened) return;
  }
  if (proxy === 'language') {
    const opened = await page.evaluate(() => {
      const ui = window.__languagePreference;
      if (ui?.openPanel) {
        ui.openPanel();
        return true;
      }
      return false;
    });
    if (opened) return;
    // Narrow drawer path
    const grabber = page.locator('#ft-narrow-options-grabber, [data-proxy="sheet"]');
    if (await grabber.first().isVisible().catch(() => false)) {
      await grabber.first().click();
      await page.locator('#ft-narrow-options-drawer [data-proxy="language"]').click();
      return;
    }
  }
  if (proxy === 'language') {
    throw new Error('language preference UI not reachable');
  }
  await page.locator(direct).evaluate((el) => {
    el.style.pointerEvents = 'auto';
    /** @type {HTMLElement} */ (el).click();
  });
}

/**
 * 展开 Companion「How shall we sit?」：宽屏走 ⋯ 菜单，窄屏点 hint。
 * @param {import('@playwright/test').Page} page
 */
export async function openCompanionHint(page) {
  if (await openWideMoreMenuIfPresent(page)) {
    // T25 radial: ⋯ opens five group icons first; companion lives in Practice.
    await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
    await page.locator('#ft-wide-more-menu [data-proxy="companion"]').click();
  } else {
    await page.locator('.session-start-dock__hint').evaluate((el) => {
      /** @type {HTMLButtonElement} */ (el).click();
    });
  }
  await expect(page.locator('.session-start-dock__panel')).toBeVisible({
    timeout: 10_000
  });
}

/**
 * Sit → Notice 点选 → Breath → Choose → 鞠躬后 Companion → Here & Now 开表。
 * （Arrival 已无 Skip；快速开表用 `quickStartFocus`。）
 */
export async function advanceArrivalToCompanionPicker(page) {
  await chooseReadingAndAwaitFocus(page);
}

/**
 * Sit → Notice → Breath → Choose Reading → 鞠躬后 Companion 面板可见（尚未 Focusing）。
 */
export async function chooseReadingAndOpenCompanion(page) {
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });

  const noticePick = arrival.getByRole('button', {
    name: /Not Sure|不确定|Calm|平静/i
  });
  await expect(noticePick.first()).toBeVisible({ timeout: 8_000 });
  await noticePick.first().click();

  const reading = arrival.getByRole('button', { name: /Reading|阅读/i });
  await expect(reading).toBeVisible({ timeout: 20_000 });
  await reading.click();

  await expect(page.locator('.session-start-dock__panel')).toBeVisible({
    timeout: 45_000
  });
  await expectFocusSessionInactive(page);
}

/**
 * Sit → Notice → Breath → Choose Reading → Companion 点 Here & Now → Focusing。
 */
export async function chooseReadingAndAwaitFocus(page) {
  await chooseReadingAndOpenCompanion(page);
  await selectCompanionMode(page, /Here & Now|当下同坐/i);
  await expectFocusSessionActive(page);
}

/**
 * Skip Arrival → Focusing via `__arrivalPractice.skipToBegin`（产品首页左球已改为 Breath practice）。
 * @param {import('@playwright/test').Page} page
 */
export async function quickStartFocus(page) {
  const arrival = page.locator('#arrival-practice');
  if (!(await arrival.isVisible().catch(() => false))) {
    await clickSitEntry(page);
    await expect(arrival).toBeVisible({ timeout: 15_000 });
  }
  const skipped = await page.evaluate(() => {
    const ui = window.__arrivalPractice;
    if (!ui?.skipToBegin) return false;
    ui.skipToBegin();
    return true;
  });
  expect(skipped, 'window.__arrivalPractice.skipToBegin missing').toBe(true);
  await expect(arrival).toBeHidden({ timeout: 15_000 });
  await pickFocusDurationIfShown(page);
}

/** @deprecated 使用 `quickStartFocus`；e2e 跳过 Arrival 不再点首页左球 */
export async function skipArrivalBegin(page) {
  await quickStartFocus(page);
}

/**
 * 开表前时长 chip（产品路径）；`?sessionMinutes=` 时 picker 不出现则跳过。
 * @param {import('@playwright/test').Page} page
 * @param {number} [minutes]
 */
export async function pickFocusDurationIfShown(page, minutes = 10) {
  const picker = page.locator('#focus-duration-picker');
  const visible = await picker.isVisible().catch(() => false);
  if (!visible) return;
  await picker
    .locator(`[data-focus-duration-minutes="${minutes}"]`)
    .click();
  await expect(picker).toBeHidden({ timeout: 5_000 });
}

/** @param {import('@playwright/test').Page} page @param {RegExp|string} label */
export async function selectCompanionMode(page, label) {
  const panel = page.locator('.session-start-dock__panel');
  await expect(panel).toBeVisible({ timeout: 10_000 });
  await panel
    .locator('.session-start-dock__option')
    .filter({ hasText: label })
    .click();
  await pickFocusDurationIfShown(page);
}

export async function expectFocusSessionActive(page) {
  await expect(page.locator('#btn-focus')).toContainText(/Rise|起身/i);
  await expect(page.locator('#focus-hud')).toBeVisible();
  await expect(page.locator('#hud-state')).toContainText(/Focusing|专注/i);
  await expect
    .poll(async () => page.locator('#hud-time').textContent(), {
      timeout: 8_000
    })
    .not.toBe('00:00');
  await expect(page.locator('#hud-time')).toBeHidden();
  await expect(page.locator('#focus-hud .ft-hud')).toHaveAttribute(
    'data-sitting-picture',
    '1'
  );
}

export async function expectFocusSessionInactive(page) {
  await expect(page.locator('#btn-focus')).toContainText(/Sit with Yin|与阿寅同坐/i);
  await expect(page.locator('#hud-state')).toContainText(
    /Calm|Idle|Asleep|沉静|空闲|沉睡/i
  );
  await expect(page.locator('#hud-time')).toHaveText('00:00');
}

/**
 * Focusing 中点 Rise → 等 Reflection → Skip all → 回到 Idle chrome。
 */
export async function riseSkipReflectionToIdle(page) {
  await clickSitEntry(page);
  const reflection = page.locator('#tiger-reflection-moment');
  await expect(reflection).toBeVisible({ timeout: 15_000 });
  await dismissReflectionViaWisdomHold(page, reflection);
  await expectFocusSessionInactive(page);
}

/**
 * Sit → Notice → Breath → Choose「自己写」空 Enter（chose:false）
 * → 门闩就绪并展开 Companion（不自动开表）。
 */
export async function advanceArrivalToCompanionPanel(page) {
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });

  const noticePick = arrival.getByRole('button', {
    name: /Not Sure|不确定|Calm|平静/i
  });
  await expect(noticePick.first()).toBeVisible({ timeout: 8_000 });
  await noticePick.first().click();

  const writeOwn = arrival.getByRole('button', {
    name: /Write your own|自己写/i
  });
  await expect(writeOwn).toBeVisible({ timeout: 20_000 });
  await writeOwn.click();

  const intention = arrival.locator('#arrival-choose-typed-input');
  await expect(intention).toBeVisible({ timeout: 5_000 });
  await expect(arrival.locator('#arrival-choose-typed-confirm')).toBeVisible();
  await expect(arrival.locator('#arrival-choose-typed-hint')).toContainText(
    /Tap → or press Enter|点右箭头，或按回车/
  );
  await intention.focus();
  await intention.press('Enter');

  await expect(arrival).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('.session-start-dock__panel')).toBeVisible({
    timeout: 15_000
  });
  await expectFocusSessionInactive(page);
}
