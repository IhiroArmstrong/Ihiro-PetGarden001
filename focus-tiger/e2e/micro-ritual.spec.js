/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { DAILY_COMPLETION_STORAGE_KEY } from '../src/core/DailyCompletionStore.js';
import { PRACTICE_DAYS_STORAGE_KEY } from '../src/core/PracticeDaysStore.js';
import { JOURNEY_LOG_STORAGE_KEY } from '../src/core/journeyLogGate.js';
import {
  clickBreathPracticeEntry,
  clickHonestyCheckInEntry,
  clickWideMoreProxyOrDirect,
  openFreshProductShell
} from './helpers/product-shell.js';
import { dismissReflectionViaWisdomHold } from './helpers/reflection-dismiss.js';

/**
 * Breath practice（原「一分钟呼吸」）DOM 主路径。
 * 入口 = 首页左球；用 `?microRitualMs=` 缩短墙钟；须先点时长 chip。
 */
async function openMicroRitualPicker(page) {
  await clickBreathPracticeEntry(page);
  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible({ timeout: 5_000 });
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'pick');
  await expect(ritual.locator('#focus-coins-duration-hint')).toBeVisible();
  // Locale-neutral: focus_coins.duration_hint (en/zh/ja). Align fix/idle-chrome-five-moments-membership · TEST_TRACKER 2026-09-11.
  await expect(ritual.locator('#focus-coins-duration-hint')).toContainText(
    /Focus Coins|寅币|寅コイン/i
  );
  return ritual;
}

// #2899: duration chips open the optional clarity-before prompt before breath starts.
async function passClarityBefore(page, { answer } = {}) {
  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible();
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'clarity-before');
  const prompt = ritual.locator(
    '[data-testid="before-after-reflection-prompt"][data-mode="before"]'
  );
  await expect(prompt).toHaveCount(1);
  await expect(prompt).toBeVisible();
  await expect(prompt).toHaveAttribute('data-practice-type', 'breathing');
  const label = prompt.locator('.ft-clarity-prompt__label');
  await expect(label).toBeVisible();
  await expect(label).not.toBeEmpty();
  const input = prompt.getByTestId('before-after-reflection-input');
  const skip = prompt.getByTestId('before-after-reflection-skip');
  const continueButton = prompt.getByTestId('before-after-reflection-submit');
  for (const control of [input, skip, continueButton]) {
    await expect(control).toBeVisible();
    await expect(control).toBeEnabled();
  }
  await expect(input).toHaveValue('');
  await expect(ritual.locator('[data-micro-ritual-breath-phase]')).toHaveCount(0);
  await expect(ritual.locator('[data-micro-ritual-minutes]')).toHaveCount(0);

  if (answer) {
    await input.fill(answer);
    await expect(input).toHaveValue(answer);
    await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'clarity-before');
    await continueButton.click();
  } else {
    await skip.click();
  }
  await expect(prompt).toHaveCount(0);
}

async function pickMicroRitualMinutes(page, minutes = 1, clarityOptions = {}) {
  const ritual = page.locator('#micro-ritual');
  await ritual.locator(`[data-micro-ritual-minutes="${minutes}"]`).click();
  await passClarityBefore(page, clarityOptions);
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'breath');
}

test('micro ritual: entry → pick → breath → complete → record + toast + reflection', async ({
  page
}) => {
  const retentionLogs = [];
  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('[RetentionTelemetry]') && text.includes('micro_ritual_complete')) {
      retentionLogs.push(text);
    }
  });

  await openFreshProductShell(page, {
    skipColdStartOverlay: true,
    path: '/?product=1&microRitualMs=2800'
  });

  const ritual = await openMicroRitualPicker(page);
  await pickMicroRitualMinutes(page, 1, { answer: 'A busy mind before breathing' });

  await expect(
    ritual.locator('[data-micro-ritual-breath-phase]')
  ).toContainText(/Inhale|Exhale|吸气|呼气/i);

  // Sit 进行中须隐藏（与 Arrival 同契约；窄屏 focusing 布局不得只禁用仍露出）
  await expect(page.locator('#btn-focus')).toBeHidden();

  // HUD 须直播墙钟（算专注内容；仍不启 FocusSession）
  // floor 秒：须等到 ≥1s 才离开 00:00
  await expect(page.locator('#hud-state')).toContainText(/Focusing|专注中/i);
  await expect
    .poll(async () => page.locator('#hud-time').textContent(), {
      timeout: 4_000
    })
    .toMatch(/^00:0[1-9]$|^00:[1-5]\d$/);

  // F-144 让路语义：Reflection（#tiger-reflection-moment）一挂载，
  // MINDFUL_TOAST_REFLECTION_YIELD_CSS 就把中置 toast 置为 opacity:0 / visibility:hidden。
  // 在呼吸结束前挂逐帧记录器，记下 toast 触发时（Reflection 挂载前）是否可见、
  // 以及 Reflection 挂载期间 toast 是否已让路，避免事后轮询 computed opacity 偶发失败。
  await page.evaluate(() => {
    const MSG = /Today counts, too|今天，也算数|きょうも、数えられます/i;
    const rec = {
      triggered: false,
      placement: null,
      visibleBeforeReflection: false,
      peakOpacityBeforeReflection: 0,
      shownBeforeReflection: false,
      shownBeforeReflectionAt: null,
      reflectionMountedAt: null,
      boxBeforeReflection: null,
      reflectionSeen: false,
      samplesDuringReflectionWhileShown: 0,
      yieldedDuringReflection: false,
      overlapDuringReflection: false
    };
    window.__microRitualToastYield = rec;
    const overlaps = (a, b) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const now = () => Math.round(performance.now());
    const reflectionMounted = () => Boolean(document.getElementById('tiger-reflection-moment'));
    // 同步记录 Reflection 首次挂载时刻（MutationObserver 回调 / rAF 采样都会调用）
    const noteReflection = () => {
      if (reflectionMounted() && rec.reflectionMountedAt == null) {
        rec.reflectionMountedAt = now();
        rec.reflectionSeen = true;
      }
    };
    // 产品 show() 会同步写入文案、data-placement="center" 与 inline opacity:1，
    // 随后才开始 260ms 淡入。只要这一刻 Reflection 尚未挂载，即证明 toast 在
    // Reflection 之前已被触发显示；不依赖 rAF 恰好采到 computed opacity >= 0.99 的帧
    // （高负载下帧间隔 150–280ms，末次采样可能仍在淡入途中，峰值仅 0.91–0.97）。
    const noteShownBeforeReflection = () => {
      if (rec.shownBeforeReflection || reflectionMounted()) return;
      const toast = document.getElementById('mindful-acknowledge-toast');
      if (!toast || !MSG.test(toast.textContent ?? '')) return;
      if (toast.getAttribute('data-placement') !== 'center') return;
      if (toast.style.opacity !== '1') return;
      const cs = getComputedStyle(toast);
      const box = toast.getBoundingClientRect();
      if (cs.visibility === 'hidden' || !(box.width > 0 && box.height > 0)) return;
      rec.triggered = true;
      rec.placement = 'center';
      rec.shownBeforeReflection = true;
      rec.shownBeforeReflectionAt = now();
      rec.visibleBeforeReflection = true;
      if (!rec.boxBeforeReflection) {
        rec.boxBeforeReflection = { y: box.y, height: box.height, source: 'shown' };
      }
    };
    // MutationObserver 在 DOM 变更后的微任务中同步回调，不受帧率影响：
    // 观测 toast 文案/属性变化与 #tiger-reflection-moment 的挂载先后。
    rec.observer = new MutationObserver(() => {
      noteShownBeforeReflection();
      noteReflection();
    });
    rec.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
      attributeFilter: ['style', 'data-placement', 'class', 'hidden']
    });
    const sample = () => {
      const toast = document.getElementById('mindful-acknowledge-toast');
      const reflection = document.getElementById('tiger-reflection-moment');
      noteShownBeforeReflection();
      noteReflection();
      if (reflection) rec.reflectionSeen = true;
      if (toast && MSG.test(toast.textContent ?? '')) {
        rec.triggered = true;
        rec.placement = toast.getAttribute('data-placement');
        const cs = getComputedStyle(toast);
        const box = toast.getBoundingClientRect();
        if (!reflection) {
          const op = Number(cs.opacity);
          rec.peakOpacityBeforeReflection = Math.max(rec.peakOpacityBeforeReflection, op);
          if (op >= 0.99 && cs.visibility !== 'hidden' && box.width > 0 && box.height > 0) {
            rec.visibleBeforeReflection = true;
            // 淡入完成后的稳定位置优先用于位置断言
            rec.boxBeforeReflection = { y: box.y, height: box.height, source: 'settled' };
          }
        } else if (toast.style.opacity === '1') {
          // toast 仍在 4.5s 显示窗口内（inline opacity 由 show()/hide() 写入）
          rec.samplesDuringReflectionWhileShown += 1;
          const shown = cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
          if (!shown) rec.yieldedDuringReflection = true;
          if (shown && overlaps(box, reflection.getBoundingClientRect())) {
            rec.overlapDuringReflection = true;
          }
        }
      }
      rec.raf = requestAnimationFrame(sample);
    };
    rec.raf = requestAnimationFrame(sample);
  });

  // #2899 completes breath in clarity-after. The reflection panel opens above it,
  // so close the completion panel after the existing reflection flow is dismissed.
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'clarity-after', {
    timeout: 12_000
  });
  await expect(ritual).toBeVisible();
  const afterPrompt = ritual.locator(
    '[data-testid="before-after-reflection-prompt"][data-mode="after"]'
  );
  await expect(afterPrompt).toHaveCount(1);
  await expect(ritual.locator('[data-micro-ritual-breath-phase]')).toHaveCount(0);
  await page.waitForFunction(
    () => {
      const text =
        document.getElementById('mindful-acknowledge-toast')?.textContent ?? '';
      return /Today counts, too|今天，也算数|きょうも、数えられます/i.test(text);
    },
    undefined,
    { timeout: 15_000 }
  );

  await expect(page.locator('#mindful-acknowledge-toast')).toHaveAttribute(
    'data-placement',
    'center'
  );
  // toast 确实触发且以中置确认样式显示过（Reflection 挂载前逐帧记录）
  await expect
    .poll(() => page.evaluate(() => window.__microRitualToastYield?.visibleBeforeReflection), {
      timeout: 3_000
    })
    .toBe(true);
  const toastRecBefore = await page.evaluate(() => window.__microRitualToastYield);
  expect(toastRecBefore.triggered).toBe(true);
  expect(toastRecBefore.placement).toBe('center');
  // 不再要求 Reflection 前某一帧 computed opacity >= 0.99（260ms 淡入 vs ~500ms 挂载，
  // 高负载下末帧可能停在 0.91–0.97）；改为锁定 show() 在 Reflection 挂载前已同步生效。
  // peakOpacityBeforeReflection 仅保留作诊断。
  expect(toastRecBefore.shownBeforeReflection).toBe(true);
  expect(toastRecBefore.shownBeforeReflectionAt).not.toBeNull();
  if (toastRecBefore.reflectionMountedAt != null) {
    expect(toastRecBefore.shownBeforeReflectionAt).toBeLessThan(
      toastRecBefore.reflectionMountedAt
    );
  }
  const toastBox = toastRecBefore.boxBeforeReflection;
  expect(toastBox).toBeTruthy();
  // 中置偏低：胸口/蒲团一带（避开脸；非底栏夹缝）
  expect(toastBox.y).toBeGreaterThan(320);
  expect(toastBox.y + toastBox.height).toBeLessThan(700);

  await expect
    .poll(async () => {
      return page.evaluate((key) => {
        const raw = localStorage.getItem(key);
        if (!raw) return 0;
        try {
          return JSON.parse(raw).sessions?.length ?? 0;
        } catch {
          return 0;
        }
      }, DAILY_COMPLETION_STORAGE_KEY);
    }, { timeout: 5_000 })
    .toBeGreaterThan(0);

  await expect
    .poll(async () => {
      return page.evaluate((key) => {
        const raw = localStorage.getItem(key);
        if (!raw) return false;
        try {
          const days = JSON.parse(raw).days;
          return Array.isArray(days) && days.length > 0;
        } catch {
          return false;
        }
      }, PRACTICE_DAYS_STORAGE_KEY);
    }, { timeout: 5_000 })
    .toBe(true);

  await expect
    .poll(() => retentionLogs.length, { timeout: 5_000 })
    .toBeGreaterThan(0);

  // 浅接 Reflection（不等完成动画播完）
  await expect(page.locator('#tiger-reflection-moment')).toBeVisible({
    timeout: 8_000
  });

  // F-144：Reflection 挂载后，中置「Today counts, too」须让路（隐藏），不与 Reflection 叠压
  await expect
    .poll(
      () =>
        page.evaluate(
          () => window.__microRitualToastYield?.samplesDuringReflectionWhileShown ?? 0
        ),
      { timeout: 3_000 }
    )
    .toBeGreaterThan(0);
  const toastRecAfter = await page.evaluate(() => {
    const rec = window.__microRitualToastYield;
    cancelAnimationFrame(rec.raf);
    rec.observer?.disconnect();
    const toast = document.getElementById('mindful-acknowledge-toast');
    const reflection = document.getElementById('tiger-reflection-moment');
    const cs = toast ? getComputedStyle(toast) : null;
    return {
      ...rec,
      yieldStyleInjected: Boolean(document.getElementById('ft-mindful-toast-reflection-yield')),
      nowReflectionMounted: Boolean(reflection),
      nowToastShown: toast?.style.opacity === '1',
      nowVisibility: cs?.visibility ?? null,
      nowOpacity: cs ? Number(cs.opacity) : null
    };
  });
  expect(toastRecAfter.yieldStyleInjected).toBe(true);
  expect(toastRecAfter.reflectionSeen).toBe(true);
  expect(toastRecAfter.yieldedDuringReflection).toBe(true);
  expect(toastRecAfter.overlapDuringReflection).toBe(false);
  expect(toastRecAfter.nowReflectionMounted).toBe(true);
  if (toastRecAfter.nowToastShown) {
    // visibility:hidden 立即生效；opacity 带 260ms 过渡（visibility:hidden 期间过渡可能暂挂），
    // 故 visibility 立即断言，opacity 轮询等待过渡落到 0。
    expect(toastRecAfter.nowVisibility).toBe('hidden');
    await expect
      .poll(
        () =>
          page.locator('#mindful-acknowledge-toast').evaluate((el) => {
            const reflectionUp = Boolean(document.getElementById('tiger-reflection-moment'));
            // Reflection 已关闭或 toast 自身计时结束时不再要求让路态
            if (!reflectionUp || el.style.opacity !== '1') return 0;
            return Number(getComputedStyle(el).opacity);
          }),
        { timeout: 3_000 }
      )
      .toBe(0);
  }

  // Skip all → wisdom-hold → Continue commits Journey Log (arrive=false; chip minutes).
  await dismissReflectionViaWisdomHold(page);

  await expect(ritual).toBeVisible();
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'clarity-after');
  await expect(afterPrompt).toBeVisible();
  await expect(afterPrompt).toHaveAttribute('data-practice-type', 'breathing');
  const afterSkip = afterPrompt.getByTestId('before-after-reflection-skip');
  await expect(afterSkip).toBeVisible();
  await expect(afterSkip).toBeEnabled();
  await afterSkip.click();
  await expect(afterPrompt).toHaveCount(0);
  const closeCompletion = ritual.getByTestId('clarity-breath-done');
  await expect(closeCompletion).toBeVisible();
  await expect(closeCompletion).toBeEnabled();
  await closeCompletion.click();
  await expect(ritual).toBeHidden({ timeout: 12_000 });

  await expect
    .poll(async () => {
      return page.evaluate((key) => {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        try {
          const entries = JSON.parse(raw).entries;
          const last = Array.isArray(entries) ? entries[entries.length - 1] : null;
          return last
            ? { minutes: last.minutes, arrive: last.arrive, reflect: last.reflect }
            : null;
        } catch {
          return null;
        }
      }, JOURNEY_LOG_STORAGE_KEY);
    }, { timeout: 5_000 })
    .toEqual({ minutes: 1, arrive: false, reflect: false });

  await clickWideMoreProxyOrDirect(page, 'journey-log');
  await expect(page.locator('#journey-log')).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('[data-testid=journey-log-empty]')).toBeHidden();
  await expect(page.locator('[data-testid=journey-log-list]')).toContainText(
    /1 min|1 分钟|1分/i
  );
});

test('375 micro ritual: Sit hidden while breath + FocusHUD live', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, {
    skipColdStartOverlay: true,
    path: '/?product=1&microRitualMs=60000'
  });
  await expect(page.locator('#ft-narrow-home-quickstart')).toBeVisible({
    timeout: 15_000
  });
  // Drawer must not list Breath (home ball only).
  await page.locator('.ft-narrow-grabber').click();
  await expect(page.locator('#ft-narrow-options-drawer')).toHaveAttribute(
    'aria-hidden',
    'false'
  );
  await expect(
    page.locator('.ft-narrow-sheet__item[data-proxy="breath"]')
  ).toHaveCount(0);
  await page.locator('body').click({ position: { x: 8, y: 8 } });

  await clickBreathPracticeEntry(page);

  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible({ timeout: 5_000 });
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'pick');
  await ritual.locator('[data-micro-ritual-minutes="1"]').click();
  await passClarityBefore(page);
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'breath');
  // 图5 回归：窄屏 focusing 布局不得仍露出 Sit；HUD 仍直播
  await expect(page.locator('#btn-focus')).toBeHidden();
  await expect(page.locator('#session-start-dock')).toBeHidden();
  await expect(page.locator('#hud-state')).toContainText(/Focusing|专注中/i);
  await expect(page.locator('#focus-hud')).toBeVisible();
  // Sit chrome is gone — sit-targeting autos must not orphan over empty space.
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="idle-after-session"]')
  ).toHaveCount(0);
  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const b = document.querySelector(
          'ft-onboarding-hint-bubble[data-hint-id="sit-button"]'
        );
        if (!b || b.open === false) return 'gone';
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? 'visible' : 'gone';
      });
    })
    .toBe('gone');
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="sit-button"]')
  ).toHaveCount(0);
  // Defense: even if something tries to paint idle-after-session, no visible Sit
  // anchor → tip must not stay open over empty canvas.
  await page.evaluate(() => {
    window.__onboardingHints?.maybeShowAuto?.('idle-after-session');
  });
  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const b = document.querySelector(
          'ft-onboarding-hint-bubble[data-hint-id="idle-after-session"]'
        );
        if (!b || b.open === false) return 'gone';
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? 'visible' : 'gone';
      });
    })
    .toBe('gone');
  const orphanSitTip = await page.evaluate(() => {
    const bubbles = [
      ...document.querySelectorAll('ft-onboarding-hint-bubble')
    ].filter((b) => b.open !== false);
    return bubbles.map((b) => ({
      id: b.dataset.hintId,
      text: b.message || b.textContent?.trim() || ''
    }));
  });
  expect(
    orphanSitTip.some((b) =>
      /Sit again whenever you like|想再坐的时候/i.test(b.text)
    )
  ).toBe(false);
});

test('micro ritual: quiet leave does not record', async ({ page }) => {
  await openFreshProductShell(page, {
    skipColdStartOverlay: true,
    path: '/?product=1&microRitualMs=60000'
  });

  await openMicroRitualPicker(page);

  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('#btn-focus')).toBeHidden();
  await ritual.locator('[data-micro-ritual-leave]').click();
  await expect(ritual).toBeHidden({ timeout: 5_000 });

  const sessions = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    try {
      return JSON.parse(raw).sessions?.length ?? 0;
    } catch {
      return 0;
    }
  }, DAILY_COMPLETION_STORAGE_KEY);
  expect(sessions).toBe(0);

  const journeyEntries = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    try {
      return JSON.parse(raw).entries?.length ?? 0;
    } catch {
      return 0;
    }
  }, JOURNEY_LOG_STORAGE_KEY);
  expect(journeyEntries).toBe(0);

  await expect(page.locator('#mindful-acknowledge-toast')).not.toContainText(
    /Today counts|今天，也算数/
  );
  await expect(page.locator('#ft-wide-more-btn')).toBeVisible();
  // Home Layout v2: Breath entry is Begin Practice; legacy left ball is hidden.
  await expect(page.locator('#ft-home-begin-practice')).toBeVisible();
  await expect(page.locator('#btn-focus')).toBeVisible();
  await expect(page.locator('#btn-focus')).toBeEnabled();
  await expect(page.locator('#tiger-reflection-moment')).toHaveCount(0);
});

test('micro ritual ambient is ephemeral: Focus presence still works after leave', async ({
  page
}) => {
  await openFreshProductShell(page, {
    skipColdStartOverlay: true,
    path: '/?product=1&microRitualMs=60000'
  });

  await openMicroRitualPicker(page);
  await pickMicroRitualMinutes(page, 1);

  const duringRitual = await page.evaluate(() => {
    const a = window.__ambientSoundscape;
    return {
      preferred: a?.getPreferredTrackId?.(),
      sessionBoost: a?.getPresenceBoost?.(25) ?? null,
      pref: localStorage.getItem('focus-tiger.ambient-pref.v1')
    };
  });
  // Ephemeral play must not arm Focus presence session
  expect(duringRitual.sessionBoost).toBe(0);

  await page.locator('#micro-ritual [data-micro-ritual-leave]').click();
  await expect(page.locator('#micro-ritual')).toBeHidden({ timeout: 5_000 });

  const afterLeave = await page.evaluate(async () => {
    const a = window.__ambientSoundscape;
    const pref = localStorage.getItem('focus-tiger.ambient-pref.v1');
    const preferred = a.getPreferredTrackId();
    a.startSession();
    await a.setTrack('singing-bowl');
    return {
      pref,
      preferred,
      audible: a.isAudiblePlaying(),
      boost: a.getPresenceBoost(25),
      wants: a.wantsEnabled()
    };
  });

  expect(afterLeave.preferred).toBe(duringRitual.preferred);
  expect(afterLeave.pref).toBe(duringRitual.pref);
  expect(afterLeave.audible).toBe(true);
  expect(afterLeave.boost).toBeGreaterThan(0);
  expect(afterLeave.wants).toBe(true);
});

test('bridge CTA hides dock entries over Yes/No; No restores entries', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });

  const microEntry = page.locator('#micro-ritual-idle-entry');
  const honestyEntry = page.locator('#honesty-idle-entry');
  await expect(page.locator('#ft-wide-more-btn')).toBeVisible({ timeout: 15_000 });
  await expect(honestyEntry).toBeAttached();

  // Injects visible bridge (not real Honesty 补登). Requires `__honestyBridge` in
  // production builds too — CI uses vite preview where DEV hooks were missing.
  const bridgeReady = await page.evaluate(() => {
    const bridge = window.__honestyBridge;
    if (!bridge?.onHonestyCheckInComplete) return false;
    bridge.onHonestyCheckInComplete();
    return bridge.isVisible() === true;
  });
  expect(
    bridgeReady,
    'window.__honestyBridge missing or inject failed (CI preview must expose hook)'
  ).toBe(true);

  const bridge = page.locator('#honesty-bridge-cta');
  await expect(bridge).toBeVisible({ timeout: 5_000 });
  await expect(bridge).toContainText(
    /Want to sit for a bit now too|要不要现在也坐一会儿/
  );
  // 回归：Honesty / 遗留码头 Breath 行均不得叠在 Yes/No 上；⋯ 亦收起。
  // 左球 Breath 按 keepQuickStart 仍可见；码头 `#micro-ritual-idle-entry` 产品面不再挂载。
  await expect(microEntry).toBeHidden();
  await expect(honestyEntry).toBeHidden();
  await expect(page.locator('#ft-wide-more-btn')).toBeHidden();
  await expect(page.locator('#session-start-dock')).toHaveClass(
    /is-honesty-bridge-active/
  );

  await bridge.getByRole('button', { name: /^(No|先不用)$/i }).click();
  await expect(bridge).toBeHidden({ timeout: 5_000 });
  await expect(page.locator('#ft-wide-more-btn')).toBeVisible({ timeout: 10_000 });
  await expect(honestyEntry).toBeAttached();
});

test('375 bridge real path: grabber hidden during Yes/No (not inject)', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true, query: { honestyBreathMs: 1500 } });
  await expect(page.locator('.ft-narrow-action-bar')).toBeVisible({
    timeout: 15_000
  });

  await clickHonestyCheckInEntry(page);
  const checkIn = page.locator('#honesty-check-in');
  await expect(checkIn).toBeVisible({ timeout: 5_000 });
  await checkIn
    .getByRole('button', { name: /brief moment|片刻清静|~10m|约 10/i })
    .click();
  await expect(checkIn).toContainText(/Inhale|Exhale|吸气|呼气/i, {
    timeout: 8_000
  });
  await expect(checkIn).toBeHidden({ timeout: 16_000 });

  const bridge = page.locator('#honesty-bridge-cta');
  await expect(bridge).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('.ft-narrow-action-bar')).toBeVisible();
  await expect(page.locator('.ft-narrow-action-bar__time')).toBeVisible();
  await expect(page.locator('#ft-narrow-home-ctas')).toBeHidden();
  await expect(page.locator('.ft-narrow-grabber')).toBeHidden();
  await expect(page.locator('#ft-narrow-home-honesty')).toBeHidden();
});

test('375 bridge: ActionBar time stays; tip click does not dismiss Yes/No', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await expect(page.locator('.ft-narrow-action-bar')).toBeVisible({
    timeout: 15_000
  });

  const bridgeReady = await page.evaluate(() => {
    const bridge = window.__honestyBridge;
    if (!bridge?.onHonestyCheckInComplete) return false;
    bridge.onHonestyCheckInComplete();
    return bridge.isVisible() === true;
  });
  expect(
    bridgeReady,
    'window.__honestyBridge missing or inject failed (CI preview must expose hook)'
  ).toBe(true);

  const bridge = page.locator('#honesty-bridge-cta');
  await expect(bridge).toBeVisible({ timeout: 5_000 });
  // 图4：桥接时 ActionBar 时间仍可见（勿 suppress）
  await expect(page.locator('.ft-narrow-action-bar')).toBeVisible();
  await expect(page.locator('.ft-narrow-action-bar__time')).toBeVisible();
  // 窄屏三球 / grabber 不得盖住 Yes/No（z30 高于桥接 z18）
  await expect(page.locator('#ft-narrow-home-ctas')).toBeHidden();
  await expect(page.locator('.ft-narrow-grabber')).toBeHidden();
  await expect(page.locator('#ft-narrow-home-honesty')).toBeHidden();
  // 不自动出 honesty-bridge tip
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="honesty-bridge"]')
  ).toHaveCount(0);

  // 点「?」只出产品简介，不得喷 tip，也不得关掉 Yes/No
  await page.locator('#ft-narrow-help-btn').click();
  await expect(page.locator('#onboarding-app-purpose:not([hidden])')).toBeVisible({
    timeout: 8_000
  });
  await expect(
    page.locator('ft-onboarding-hint-bubble[data-hint-id="honesty-bridge"]')
  ).toHaveCount(0);
  await expect(bridge).toBeVisible();
  await expect(bridge.getByRole('button', { name: /^(Yes|好啊)$/i })).toBeVisible();
});

test('Honesty Check-in click hides entry until duration panel open', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true });

  const honestyEntry = page.locator('#honesty-idle-entry');
  await expect(honestyEntry).toBeAttached({ timeout: 15_000 });
  await clickWideMoreProxyOrDirect(page, 'honesty');

  await expect(page.locator('#honesty-check-in')).toBeVisible({ timeout: 5_000 });
  await expect(honestyEntry).toBeHidden();
});

test('375 Honesty panel: narrow home Honesty ball hidden', async ({ page }) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, { skipColdStartOverlay: true });
  await expect(page.locator('#ft-narrow-home-honesty')).toBeVisible({
    timeout: 15_000
  });
  await page.locator('#ft-narrow-home-honesty').click();
  await expect(page.locator('#honesty-check-in')).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('#ft-narrow-home-honesty')).toBeHidden();
});

/**
 * micro-ritual-sit-unavailable (S11): M1 duration picker open — Sit must stay
 * hidden/disabled before breath starts (no competing overlay with pick chips).
 */
test('micro ritual duration picker: Sit unavailable while picking (S11)', async ({
  page
}) => {
  await openFreshProductShell(page, { skipColdStartOverlay: true, path: '/?product=1' });
  await clickBreathPracticeEntry(page);
  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible({ timeout: 5_000 });
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'pick');
  await expect(page.locator('#btn-focus')).toBeHidden();
  await expect(page.locator('#btn-focus')).toBeDisabled();
});

/**
 * micro-ritual-sit-unavailable (narrow): during Breath practice,
 * home Sit ball must not remain clickable/visible (shell Focusing hides home CTAs;
 * legacy #btn-focus stays disabled).
 */
test('375 micro ritual: home Sit unavailable while breath runs', async ({
  page
}) => {
  // 首包聚焦 Mac 宽屏：375 窄屏断言暂缓至二包恢复（方案 A · visibility e2e 对齐 Home Layout v2）。
  test.skip(true, '首包聚焦 Mac 宽屏，375 窄屏断言暂缓至二包恢复');
  await page.setViewportSize({ width: 375, height: 667 });
  await openFreshProductShell(page, {
    skipColdStartOverlay: true,
    path: '/?product=1&microRitualMs=60000'
  });
  await expect(page.locator('#ft-narrow-idle-shell')).toBeVisible({
    timeout: 15_000
  });
  await expect(page.locator('#ft-narrow-home-sit')).toBeVisible();
  await expect(page.locator('#ft-narrow-home-quickstart')).toBeVisible();

  await clickBreathPracticeEntry(page);

  const ritual = page.locator('#micro-ritual');
  await expect(ritual).toBeVisible({ timeout: 5_000 });
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'pick');
  await expect(page.locator('#ft-narrow-home-sit')).toBeHidden();
  await expect(page.locator('#btn-focus')).toBeDisabled();
  await ritual.locator('[data-micro-ritual-minutes="1"]').click();
  await passClarityBefore(page);
  await expect(ritual).toHaveAttribute('data-micro-ritual-phase', 'breath');
  await expect(
    ritual.locator('[data-micro-ritual-breath-phase]')
  ).toContainText(/Inhale|Exhale|吸气|呼气/i);

  await expect(page.locator('#ft-narrow-home-sit')).toBeHidden();
  await expect(page.locator('#ft-narrow-home-ctas')).toBeHidden();
  await expect(page.locator('#btn-focus')).toBeDisabled();
  // Legacy dock Sit must not resurface via ft-narrow-focusing CSS (O⑤)
  await expect(page.locator('#btn-focus')).not.toBeInViewport();
  await expect(page.locator('body')).toHaveClass(/ft-narrow-hide-sit-dock/);
});
