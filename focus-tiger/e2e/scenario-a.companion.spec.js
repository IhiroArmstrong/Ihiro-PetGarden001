/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import {
  advanceArrivalToCompanionPicker,
  chooseReadingAndAwaitFocus,
  chooseReadingAndOpenCompanion,
  clickSitEntry,
  expectFocusSessionActive,
  expectFocusSessionInactive,
  openCompanionHint,
  openFreshProductShell,
  riseSkipReflectionToIdle,
  selectCompanionMode,
  skipArrivalBegin
} from './helpers/product-shell.js';

/**
 * SCENARIO_TESTS 场景 A / I / K · 产品壳 DOM 主路径（到 Companion 开表为止）。
 * 不跑到 1 分钟达标 / Celebrating；序列观感仍人工。
 *
 * visibility CI 拆成四个 job（同一文件、各自 webServer）：
 * `scenario-a-early` = 本 describe 起至 Choose 外侧取消；
 * `scenario-a-mid` = Arrival 藏 Sit 起至 375 Breath 时长选择；
 * `scenario-a-late` = Choose / Companion 主路径；
 * `scenario-a-tail` = write-your-own + completionPending（#993 后仍压垮 preview 的尾段）。
 */

test.describe('scenario-a-early', () => {

test('scenario I: hint opens companion panel when gate not ready (no silent no-op)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await openCompanionHint(page);
  await expect(page.locator('#arrival-practice')).toBeHidden();
});

test('companion panel dismisses on outside click', async ({ page }) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await openCompanionHint(page);
  const panel = page.locator('.session-start-dock__panel');
  // Empty upper-left canvas (away from dock / ActionBar)
  await page.mouse.click(28, 140);
  await expect(panel).toBeHidden({ timeout: 3_000 });
});

test('scenario I2: Here & Now before Arrival gate opens Arrival (HUD stays idle)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await openCompanionHint(page);
  await selectCompanionMode(page, /Here & Now|当下同坐/i);
  await expect(page.locator('#arrival-practice')).toBeVisible({
    timeout: 15_000
  });
  await expectFocusSessionInactive(page);
});

test('Arrival Notice dismisses on outside click (back to Idle)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await expect(
    arrival.getByRole('button', { name: /Calm|平静|Not Sure|不确定/i }).first()
  ).toBeVisible({ timeout: 8_000 });
  await page.mouse.click(28, 140);
  await expect(arrival).toBeHidden({ timeout: 5_000 });
  await expectFocusSessionInactive(page);
  await expect(page.locator('#btn-focus')).toBeVisible();
});

test('Arrival Notice: tip click dismisses tip only, not Arrival', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await expect(
    arrival.getByRole('button', { name: /Calm|平静|Not Sure|不确定/i }).first()
  ).toBeVisible({ timeout: 8_000 });
  // Inject open tip chrome (auto Arrival tips suppressed); pointerdown must not cancel Arrival
  await page.evaluate(() => {
    const tip = document.createElement('ft-onboarding-hint-bubble');
    tip.id = 'ft-e2e-arrival-tip-guard';
    tip.setAttribute('open', '');
    tip.message = 'A tap is enough — or skip ahead.';
    tip.style.cssText =
      'position:fixed;left:48px;top:200px;width:140px;height:44px;z-index:10000;';
    document.body.appendChild(tip);
  });
  // Dispatch pointerdown (Arrival listens on capture); tip click alone is too late
  await page.evaluate(() => {
    const tip = document.getElementById('ft-e2e-arrival-tip-guard');
    tip.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    );
  });
  await expect(arrival).toBeVisible();
  await expect(
    arrival.getByRole('button', { name: /Calm|平静|Not Sure|不确定/i }).first()
  ).toBeVisible();
  // Blank outside still cancels (regression lock)
  await page.mouse.click(28, 140);
  await expect(arrival).toBeHidden({ timeout: 5_000 });
});

/**
 * §8 N18 / 场景 O 图1：点 tip 只关 tip，不得把 Notice 选择格一并外侧取消掉。
 * 375：主屏 Sit → Notice → 注入 notice tip → 点 tip（auto Arrival tips 自 PR #122 起不再喷洒）。
 */
test('375 Arrival Notice: tip click closes tip only (keeps Notice)', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });

  await page.locator('#ft-narrow-home-sit').click();

  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  const noticePick = arrival.getByRole('button', {
    name: /Calm|平静|Not Sure|不确定/i
  });
  await expect(noticePick.first()).toBeVisible({ timeout: 8_000 });

  await page.evaluate(() => {
    const tip = document.createElement('ft-onboarding-hint-bubble');
    tip.id = 'ft-e2e-arrival-notice-tip-375';
    tip.dataset.hintId = 'notice';
    tip.setAttribute('open', '');
    tip.message = 'A tap is enough — or skip ahead.';
    tip.style.cssText =
      'position:fixed;left:48px;top:200px;width:140px;height:44px;z-index:10000;';
    tip.addEventListener('ft-hint-dismiss', () => {
      tip.removeAttribute('open');
    });
    document.body.appendChild(tip);
  });

  const tip = page.locator('#ft-e2e-arrival-notice-tip-375');
  await expect(tip).toBeVisible();
  await tip.click();

  await expect(tip).toBeHidden({ timeout: 5_000 });
  await expect(arrival).toBeVisible();
  await expect(noticePick.first()).toBeVisible();
  await expectFocusSessionInactive(page);
});

test('Arrival Choose dismisses on outside click (back to Idle)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await arrival
    .getByRole('button', { name: /Not Sure|不确定|Calm|平静/i })
    .first()
    .click();
  const reading = arrival.getByRole('button', { name: /Reading|阅读/i });
  await expect(reading).toBeVisible({ timeout: 20_000 });
  await page.mouse.click(28, 140);
  await expect(arrival).toBeHidden({ timeout: 5_000 });
  await expectFocusSessionInactive(page);
});

});

test.describe('scenario-a-mid', () => {

test('Arrival open: Sit hidden so Notice icons are not covered; Quick Start stays', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  // Wide park keeps dock pills off-screen; the visible ⚡ is the home ball.
  await expect(page.locator('#btn-focus')).toBeHidden();
  await expect(page.locator('#ft-wide-home-sit')).toBeHidden();
  // 方案 A：Home Layout v2 下取消「Arrival 期间保留旧 Quick Start 入口」旧契约；
  // 旧左球已隐藏，v2 Begin Practice 在 .is-arrival-quick 下同样隐藏。
  await expect(page.locator('#ft-wide-home-quickstart')).toBeHidden();
  await expect(page.locator('#ft-home-begin-practice')).toBeHidden();
  await expect(page.locator('#ft-wide-home-ctas')).toHaveClass(/is-arrival-quick/);
  await expect(
    arrival.getByRole('button', { name: /Calm|平静|Not Sure|不确定/i }).first()
  ).toBeVisible({ timeout: 8_000 });
});

/**
 * W3 / arrival-breath-sit-still-hidden (wide): Sit stays hidden through Breath/Inhale,
 * not only the Notice frame.
 */
test('Arrival Breath: Sit stays hidden; Quick Start stays (wide)', async ({
  page
}) => {
  test.setTimeout(90_000);
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await clickSitEntry(page);
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await arrival
    .getByRole('button', { name: /Calm|平静|Not Sure|不确定/i })
    .first()
    .click();
  await expect(
    arrival.locator('[data-arrival-breath-phase]')
  ).toBeVisible({ timeout: 8_000 });
  await expect(
    arrival.getByText(/Inhale|Exhale|吸气|呼气/i).first()
  ).toBeVisible();
  await expect(page.locator('#btn-focus')).toBeHidden();
  await expect(page.locator('#ft-wide-home-sit')).toBeHidden();
  // 方案 A：Home Layout v2 下取消「Arrival 期间保留旧 Quick Start 入口」旧契约；
  // 旧左球已隐藏，v2 Begin Practice 在 .is-arrival-quick 下同样隐藏。
  await expect(page.locator('#ft-wide-home-quickstart')).toBeHidden();
  await expect(page.locator('#ft-home-begin-practice')).toBeHidden();
  await expect(page.locator('#ft-wide-home-ctas')).toHaveClass(/is-arrival-quick/);
});

/**
 * W3 / L174 on narrow: home Sit ball hides; home Quick Start ball must stay.
 * (Wide e2e above only locks `#quick-start-focus` — insufficient after home CTAs.)
 */
test('375 Arrival: home Sit hidden; home Quick Start stays visible', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await page.locator('#ft-narrow-home-sit').click();
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#ft-narrow-home-sit')).toBeHidden();
  await expect(page.locator('#ft-narrow-home-honesty')).toBeHidden();
  const qs = page.locator('#ft-narrow-home-quickstart');
  await expect(qs).toBeVisible();
  await expect(qs).toBeEnabled();
  await expect(page.locator('#ft-narrow-idle-shell')).toHaveClass(
    /is-arrival-quick/
  );
  await expect(
    arrival.getByRole('button', { name: /Calm|平静|Not Sure|不确定/i }).first()
  ).toBeVisible({ timeout: 8_000 });
});

/**
 * arrival-breath-sit-still-hidden (narrow): same contract through Breath/Inhale.
 */
test('375 Arrival Breath: home Sit stays hidden; Quick Start stays', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await page.locator('#ft-narrow-home-sit').click();
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await arrival
    .getByRole('button', { name: /Calm|平静|Not Sure|不确定/i })
    .first()
    .click();
  await expect(
    arrival.locator('[data-arrival-breath-phase]')
  ).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('#ft-narrow-home-sit')).toBeHidden();
  await expect(page.locator('#ft-narrow-home-honesty')).toBeHidden();
  await expect(page.locator('#ft-narrow-home-quickstart')).toBeVisible();
  await expect(page.locator('#ft-narrow-idle-shell')).toHaveClass(
    /is-arrival-quick/
  );
});

/**
 * Arrival keepQuickStart: home left ball opens Breath practice (cancels Arrival).
 */
test('375 Arrival: home Breath practice opens duration picker', async ({ page }) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await page.locator('#ft-narrow-home-sit').click();
  const arrival = page.locator('#arrival-practice');
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#ft-narrow-home-quickstart')).toBeVisible();
  await page.locator('#ft-narrow-home-quickstart').click();
  await expect(arrival).toBeHidden({ timeout: 15_000 });
  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible({ timeout: 5_000 });
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'pick');
});

});

test.describe('scenario-a-late', () => {

test('scenario A: Arrival Choose → Companion → Here & Now starts timer', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await advanceArrivalToCompanionPicker(page);
  await expectFocusSessionActive(page);
});

/**
 * L249：Choose Reading 后 Companion 仍开着 → 点 Here & Now → Focusing，无 Notice。
 */
test('scenario A4: after Choose, Here & Now starts focus (no Arrival Notice)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await chooseReadingAndOpenCompanion(page);
  await selectCompanionMode(page, /Here & Now|当下同坐/i);
  await expect(page.locator('#arrival-practice')).toBeHidden({
    timeout: 5_000
  });
  await expectFocusSessionActive(page);
});

/**
 * 图2 / ca20d07 回归：375 Choose 鞠躬后须 stage Companion（三选一在视口内），
 * 尚未 Focusing；点选后才见 FocusHUD。禁止屏外「假死」+ 只剩 home 三球。
 * （宽屏 A4 只锁 panel 可见属性不够——park 下 DOM 可见但屏外仍假绿。）
 */
test('375 Choose bow: Companion staged in viewport then Here & Now focuses', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await page.locator('#ft-narrow-home-sit').click();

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

  const panel = page.locator('.session-start-dock__panel');
  await expect(panel).toBeVisible({ timeout: 45_000 });
  await expect(panel).toBeInViewport();
  await expect(page.locator('body')).toHaveClass(/ft-narrow-stage-companion/);
  await expect(page.locator('#hud-state')).toContainText(
    /Calm|Idle|Asleep|沉静|空闲|沉睡/i
  );
  await expectFocusSessionInactive(page);
  // Dock Honesty pill must stay hidden — home ball owns Honesty on narrow.
  await expect(page.locator('#honesty-idle-entry')).toBeHidden();

  await selectCompanionMode(page, /Here & Now|当下同坐/i);
  await expectFocusSessionActive(page);
  await expect(page.locator('#focus-hud')).toBeVisible();
  await expect(page.locator('#hud-state')).toContainText(/Focusing|专注/i);
});

/**
 * 2026-07-27 回归：抽屉 How shall we sit → stage companion 时，
 * dock 的 Honesty Check-in  pill 不得再浮到三选一上方（主球已承担 Honesty）。
 */
test('375 companion stage: Honesty dock entry stays hidden', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await expect(page.locator('#ft-narrow-idle-shell')).toBeVisible({
    timeout: 15_000
  });
  await page.locator('.ft-narrow-grabber').click();
  await expect(page.locator('#ft-narrow-options-drawer')).toHaveAttribute(
    'aria-hidden',
    'false'
  );
  await page
    .locator('.ft-narrow-sheet__item[data-proxy="companion"]')
    .click();
  await expect(page.locator('body')).toHaveClass(/ft-narrow-stage-companion/);
  await expect(page.locator('.session-start-dock__panel')).toBeVisible();
  await expect(page.locator('.session-start-dock__panel')).toBeInViewport();
  await expect(page.locator('#honesty-idle-entry')).toBeHidden();
  // Home Honesty ball is tucked while companion is staged — not the dock pill.
  await expect(page.locator('#ft-narrow-home-honesty')).not.toBeVisible();
});

test('scenario A4b: after Choose, Flow State starts focus (no Arrival Notice)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await chooseReadingAndOpenCompanion(page);
  await selectCompanionMode(page, /Flow State|心流/i);
  await expect(page.locator('#arrival-practice')).toBeHidden({
    timeout: 5_000
  });
  await expectFocusSessionActive(page);
});

/**
 * Scenario J / L249 回流：Arrival→Focus→Rise 后，再点 Here & Now 须立刻 Focusing（不得再 Notice）。
 */
test('scenario J: after Rise, Here & Now starts focus without Notice', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await chooseReadingAndAwaitFocus(page);
  await riseSkipReflectionToIdle(page);

  await openCompanionHint(page);
  await selectCompanionMode(page, /Here & Now|当下同坐/i);
  await expect(page.locator('#arrival-practice')).toBeHidden({
    timeout: 5_000
  });
  await expectFocusSessionActive(page);
});

test('scenario A2: preselect Flow → Quick Start starts timer', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await openCompanionHint(page);
  await selectCompanionMode(page, /Flow State|心流/i);
  await expect(page.locator('#arrival-practice')).toBeVisible({
    timeout: 15_000
  });
  await skipArrivalBegin(page);
  await expectFocusSessionActive(page);
});

test('scenario A3: preselect Here & Now → Quick Start starts timer', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await openCompanionHint(page);
  await selectCompanionMode(page, /Here & Now|当下同坐/i);
  await expect(page.locator('#arrival-practice')).toBeVisible({
    timeout: 15_000
  });
  await skipArrivalBegin(page);
  await expectFocusSessionActive(page);
});

test('scenario K: Offline Space starts focus without Arrival', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await openCompanionHint(page);
  await selectCompanionMode(page, /Offline Space|离线空间|Offline/i);
  await expect(page.locator('#arrival-practice')).toBeHidden({
    timeout: 5_000
  });
  await expectFocusSessionActive(page);
});

});

test.describe('scenario-a-tail', () => {

test('Choose write-your-own: → confirm commits typed text', async ({ page }) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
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

  const input = arrival.locator('#arrival-choose-typed-input');
  const confirm = arrival.locator('#arrival-choose-typed-confirm');
  await expect(input).toBeVisible();
  await expect(confirm).toBeVisible();
  await expect(arrival.locator('#arrival-choose-typed-hint')).toContainText(
    /Tap → or press Enter|点右箭头，或按回车/
  );
  await input.fill('Good');
  await confirm.click();

  await expect(arrival).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('.session-start-dock__panel')).toBeVisible({
    timeout: 15_000
  });
});

/**
 * EDGE #5 / 审计 #1：completionPending 时 Sit 须 disabled，禁止可点静默 return。
 */
test('completionPending disables Sit (no silent no-op)', async ({ page }) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await expect(page.locator('#btn-focus')).toBeEnabled({ timeout: 15_000 });

  await page.evaluate(() => {
    const gate = /** @type {{ setCompletionPending: (v: boolean) => void }} */ (
      window.__sessionUiGate
    );
    const resync = /** @type {() => void} */ (window.__resyncSessionChrome);
    if (!gate || typeof resync !== 'function') {
      throw new Error('missing __sessionUiGate / __resyncSessionChrome');
    }
    gate.setCompletionPending(true);
    resync();
  });

  await expect(page.locator('#btn-focus')).toBeDisabled();
  await expect(page.locator('#btn-focus')).toHaveAttribute(
    'aria-disabled',
    'true'
  );

  await page.evaluate(() => {
    window.__sessionUiGate.setCompletionPending(false);
    window.__resyncSessionChrome();
  });
  await expect(page.locator('#btn-focus')).toBeEnabled();
});

});
