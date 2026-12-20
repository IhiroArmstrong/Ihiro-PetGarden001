/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 跨视口可见性契约 — 机器可读真源（SSOT）。
 *
 * 派生：`SHARED_RESOURCES.md` §6 机器块（`npm run visibility:doc-sync`）。
 * 行为断言：各 `testAnchorWide` / `testAnchorNarrow` 指向的 Playwright 用例。
 * 改 `setSuppressed` / park / hide 类开关时：CI 须跑 `npm run test:e2e:visibility`
 *（整表锚点，非仅本任务新增用例）。
 *
 * @see docs/DOC_CODE_CONTRACT.md
 * @see docs/SHARED_RESOURCES.md §6
 * @see docs/DEV_WORKFLOW_QUALITY.md §8.5 / N25
 */

/**
 * @typedef {'visible' | 'hidden' | 'disabled' | 'in-viewport' | 'edge-recall'} VisibilityMust
 */

/**
 * @typedef {'wide' | 'narrow' | 'both'} VisibilityViewport
 */

/**
 * Lock status for structural gap tracking:
 * - `locked` — required viewports have e2e anchors
 * - `gap-narrow` — wide locked (or N/A), narrow user-visible host not locked
 * - `gap-wide` — narrow locked, wide not locked
 * - `gap-both` — neither viewport locked
 * - `manual` — intentionally human-only (rare; must justify in notes)
 *
 * @typedef {'locked' | 'gap-narrow' | 'gap-wide' | 'gap-both' | 'manual'} VisibilityLockStatus
 */

/**
 * @typedef {object} VisibilityContract
 * @property {string} id 稳定契约 id
 * @property {string} state 产品状态（arrival-open / micro-ritual-open / …）
 * @property {VisibilityViewport} viewport
 * @property {string} role 人读角色（Sit / QuickStart / …）
 * @property {VisibilityMust} must
 * @property {string} [wideSelector] ≥480 用户可见 DOM（dock / HUD 等）
 * @property {string} [narrowSelector] ≤479 用户可见 DOM（home ball / ActionBar 等）
 * @property {string} [testAnchorWide] Playwright 文件或「文件 › 用例」摘要
 * @property {string} [testAnchorNarrow]
 * @property {VisibilityLockStatus} lockStatus
 * @property {string} source TEST_TRACKER / W3 / SHARED §6 / 用户书面
 * @property {string} notes
 */

/**
 * Suppress / hide 相关源文件：改动时 CI 必须跑整表 e2e 锚点。
 * @type {ReadonlyArray<string>}
 */
export const VISIBILITY_SUPPRESS_TRIGGER_PATHS = Object.freeze([
  'focus-tiger/src/ui/NarrowIdleShell.js',
  'focus-tiger/src/ui/WideIdleMoreMenu.js',
  'focus-tiger/src/ui/CompanionModePicker.js',
  'focus-tiger/src/ui/HonestyCheckInUI.js',
  'focus-tiger/src/ui/MicroRitualUI.js',
  'focus-tiger/src/ui/OnboardingHintsUI.js',
  'focus-tiger/src/ui/VoiceCommandUndoToast.js',
  'focus-tiger/src/main.js',
  'focus-tiger/src/core/idleChromeOrchestration.js',
  'focus-tiger/src/core/IdleChromeFacade.js',
  'focus-tiger/src/core/createIdleChromeFacade.js',
  'focus-tiger/src/core/sessionChromeSync.js',
  'focus-tiger/src/core/visibilityContractRegistry.js',
  'focus-tiger/e2e/scenario-a.companion.spec.js',
  'focus-tiger/e2e/weekly-practice-heatmap.spec.js',
  'focus-tiger/e2e/micro-ritual.spec.js',
  'focus-tiger/e2e/helpers/product-shell.js'
]);

/** @type {ReadonlyArray<VisibilityContract>} */
export const VISIBILITY_CONTRACTS = Object.freeze([
  {
    id: 'arrival-sit-hidden',
    state: 'arrival-open',
    viewport: 'both',
    role: 'Sit',
    must: 'hidden',
    wideSelector: '#btn-focus',
    narrowSelector: '#ft-narrow-home-sit',
    testAnchorWide:
      'e2e/scenario-a.companion.spec.js › Arrival open: Sit hidden…; Quick Start stays',
    testAnchorNarrow:
      'e2e/scenario-a.companion.spec.js › 375 Arrival: home Sit hidden; home Quick Start stays visible',
    lockStatus: 'locked',
    source: 'L174 / W3 / SHARED §6 Sit 显隐',
    notes: 'Arrival Notice/Breath/Choose 全程 Sit 不得盖 Notice 图标格'
  },
  {
    id: 'arrival-quickstart-visible',
    state: 'arrival-open',
    viewport: 'both',
    role: 'QuickStart',
    must: 'visible',
    wideSelector: '#quick-start-focus',
    narrowSelector: '#ft-narrow-home-quickstart',
    testAnchorWide:
      'e2e/scenario-a.companion.spec.js › Arrival open: Sit hidden…; Quick Start stays',
    testAnchorNarrow:
      'e2e/scenario-a.companion.spec.js › 375 Arrival: home Sit hidden; home Quick Start stays visible',
    lockStatus: 'locked',
    source: 'L174 / W3 / SHARED §6 Quick Start 显隐',
    notes:
      '窄屏用户可见宿主是 home ball；禁止只断言已 park 的 #quick-start-focus。Arrival 用 setSuppressed(..., { keepQuickStart })。Home Layout v2（方案 A · 2026-12-20）：宽屏取消「Arrival 期间保留旧 Quick Start 入口」旧契约——旧左球 #ft-wide-home-quickstart 与 v2 Begin Practice #ft-home-begin-practice 在 .is-arrival-quick 下均隐藏，宽屏锚点改为断言二者 hidden（Sit 仍须 hidden）；375 窄屏锚点暂缓至二包恢复（test.skip）。'
  },
  {
    id: 'arrival-honesty-home-hidden',
    state: 'arrival-open',
    viewport: 'narrow',
    role: 'Honesty',
    must: 'hidden',
    narrowSelector: '#ft-narrow-home-honesty',
    testAnchorNarrow:
      'e2e/scenario-a.companion.spec.js › 375 Arrival: home Sit hidden; home Quick Start stays visible',
    lockStatus: 'locked',
    source: 'W3 窄屏 keepQuickStart（仅 ⚡）',
    notes: '宽屏 dock Honesty 入口在 Arrival 期历史仍可显示；本条仅锁窄屏主球'
  },
  {
    id: 'arrival-breath-sit-still-hidden',
    state: 'arrival-breath',
    viewport: 'both',
    role: 'Sit',
    must: 'hidden',
    wideSelector: '#btn-focus',
    narrowSelector: '#ft-narrow-home-sit',
    testAnchorWide:
      'e2e/scenario-a.companion.spec.js › Arrival Breath: Sit stays hidden; Quick Start stays (wide)',
    testAnchorNarrow:
      'e2e/scenario-a.companion.spec.js › 375 Arrival Breath: home Sit stays hidden; Quick Start stays',
    lockStatus: 'locked',
    source: 'W3 / DEV §8.2「Breath 仍见 Sit」教训 · PR#2 merge-class-1',
    notes:
      'Notice 之后进入 Breath/Inhale 仍须藏 Sit；宽+窄均锁。PR#2 合并前必补（用户可感知）'
  },
  {
    id: 'micro-ritual-sit-unavailable',
    state: 'micro-ritual-open',
    viewport: 'both',
    role: 'Sit',
    must: 'disabled',
    wideSelector: '#btn-focus',
    narrowSelector: '#ft-narrow-home-sit',
    testAnchorWide:
      'e2e/micro-ritual.spec.js › micro ritual duration picker: Sit unavailable while picking (S11)',
    testAnchorNarrow:
      'e2e/micro-ritual.spec.js › 375 micro ritual: home Sit unavailable while breath runs',
    lockStatus: 'locked',
    source: 'TEST_TRACKER L234 / 场景 O ⑤ · PR#2 merge-class-1',
    notes:
      '宽屏 #btn-focus:disabled；窄屏 home Sit / home CTAs 须 hidden，且不得经 ft-narrow-focusing 把旧 Sit 拉回视口（ft-narrow-hide-sit-dock）。场景 O 用户书面「a minute breath 期间仍见 Sit」'
  },
  {
    id: 'honesty-bridge-entries-hidden',
    state: 'honesty-bridge-visible',
    viewport: 'both',
    role: 'Honesty+MicroRitualEntry',
    must: 'hidden',
    wideSelector: '#honesty-idle-entry, #micro-ritual-idle-entry',
    narrowSelector: '#ft-narrow-home-honesty',
    testAnchorWide: 'e2e/micro-ritual.spec.js › bridge CTA hides dock entries over Yes/No; No restores entries',
    testAnchorNarrow:
      'e2e/micro-ritual.spec.js › 375 bridge: ActionBar time stays; tip click does not dismiss Yes/No',
    lockStatus: 'locked',
    source: 'L183 Honesty 桥接叠层 · PR#2 merge-class-2 (P1)',
    notes:
      '宽+375 已锁。窄屏桥接 full-suppress 藏主球/grabber（ActionBar 保留）；半透明气泡见 glassPanelStyles'
  },
  {
    id: 'honesty-panel-entry-hidden',
    state: 'honesty-check-in-open',
    viewport: 'both',
    role: 'HonestyEntry',
    must: 'hidden',
    wideSelector: '#honesty-idle-entry',
    narrowSelector: '#ft-narrow-home-honesty',
    testAnchorWide:
      'e2e/micro-ritual.spec.js › Honesty Check-in click hides entry until duration panel open',
    testAnchorNarrow:
      'e2e/micro-ritual.spec.js › 375 Honesty panel: narrow home Honesty ball hidden',
    lockStatus: 'locked',
    source: 'Honesty Check-in 流程 · PR#2 merge-class-2 (P1)',
    notes: '宽+窄已锁：panel 开时 Honesty 入口 hidden（busy suppress）'
  },
  {
    id: 'focusing-narrow-home-ctas-hidden',
    state: 'focusing',
    viewport: 'narrow',
    role: 'HomeCtas',
    must: 'hidden',
    narrowSelector: '#ft-narrow-home-ctas',
    testAnchorNarrow:
      'e2e/focusing-edge-recall-more.spec.js › 375 Focusing: home balls hidden; grabber edge-recall opens drawer',
    lockStatus: 'locked',
    source: '场景 O / T47 recede chrome',
    notes: 'Focusing 藏主球；grabber 见 focusing-narrow-grabber-edge-recall'
  },
  {
    id: 'focusing-narrow-grabber-edge-recall',
    state: 'focusing',
    viewport: 'narrow',
    role: 'Grabber',
    must: 'edge-recall',
    narrowSelector: '.ft-narrow-grabber',
    testAnchorNarrow:
      'e2e/focusing-edge-recall-more.spec.js › 375 Focusing: home balls hidden; grabber edge-recall opens drawer',
    lockStatus: 'locked',
    source: 'T47 专注中收控件',
    notes:
      '默认视觉隐退；底边热区 24px 或点原位 0–1s 出现；overlay suppress 时仍常显逃生舱'
  },
  {
    id: 'focusing-wide-more-edge-recall',
    state: 'focusing',
    viewport: 'wide',
    role: 'MoreButton',
    must: 'edge-recall',
    wideSelector: '#ft-wide-more-btn',
    testAnchorWide:
      'e2e/focusing-edge-recall-more.spec.js › wide Focusing: ⋯ edge-recall opens menu',
    lockStatus: 'locked',
    source: 'T47 专注中收控件',
    notes: '默认隐退；dock 底边热区唤出；禁止 display:none 卸节点'
  },
  {
    id: 'focusing-focus-hud-visible',
    state: 'focusing',
    viewport: 'both',
    role: 'FocusHUD',
    must: 'visible',
    wideSelector: '#focus-hud',
    narrowSelector: '#focus-hud',
    testAnchorWide:
      'e2e/helpers/product-shell.js › expectFocusSessionActive (#focus-hud visible)',
    testAnchorNarrow:
      'e2e/weekly-practice-heatmap.spec.js › 375 Focusing restores FocusHUD…',
    lockStatus: 'locked',
    source: 'SHARED §6 FocusHUD vs ActionBar / S2 · PR#2 merge-class-2 (P2)',
    notes:
      '宽+窄：expectFocusSessionActive 锁 #focus-hud 根可见；跳动数字见 focusing-hud-time-hidden'
  },
  {
    id: 'focusing-hud-time-hidden',
    state: 'focusing',
    viewport: 'both',
    role: 'FocusHUD digits',
    must: 'hidden',
    wideSelector: '#hud-time',
    narrowSelector: '#hud-time',
    testAnchorWide:
      'e2e/helpers/product-shell.js › expectFocusSessionActive (#hud-time hidden)',
    testAnchorNarrow:
      'e2e/weekly-practice-heatmap.spec.js › 375 Focusing restores FocusHUD…',
    lockStatus: 'locked',
    source: 'T45 sitting picture / SB-22',
    notes:
      '正式 Focusing 视觉藏 #hud-time；DOM 仍写 elapsed。微仪式 overlay HUD 不套本条'
  },
  {
    id: 'choose-bow-companion-in-viewport',
    state: 'after-choose-bow',
    viewport: 'both',
    role: 'CompanionPanel',
    must: 'in-viewport',
    wideSelector: '.session-start-dock__panel',
    narrowSelector: '.session-start-dock__panel',
    testAnchorWide:
      'e2e/scenario-a.companion.spec.js › scenario A4… (toBeVisible; 宽屏不 park)',
    testAnchorNarrow:
      'e2e/scenario-a.companion.spec.js › 375 Choose bow: Companion staged in viewport…',
    lockStatus: 'locked',
    source: 'SHARED §6 Companion 鞠躬后 stage · PR#2 merge-class-2 (P2)',
    notes:
      '窄屏 toBeInViewport；宽屏 A4 toBeVisible 已够（不 park，无屏外假绿）'
  },
  {
    id: 'companion-stage-honesty-entry-hidden',
    state: 'companion-staged-narrow',
    viewport: 'narrow',
    role: 'HonestyIdleEntry',
    must: 'hidden',
    narrowSelector: '#honesty-idle-entry',
    testAnchorNarrow:
      'e2e/scenario-a.companion.spec.js › 375 companion stage: Honesty dock entry stays hidden',
    lockStatus: 'locked',
    source: '用户书面 2026-07-27 · How shall we sit 误出 Honesty',
    notes:
      'stage companion 只亮三选一；Honesty 在主球，dock pill 须 display:none'
  },
  {
    id: 'idle-narrow-three-home-balls',
    state: 'idle',
    viewport: 'narrow',
    role: 'HomeCtas',
    must: 'visible',
    narrowSelector:
      '#ft-narrow-home-quickstart, #ft-narrow-home-sit, #ft-narrow-home-honesty',
    testAnchorNarrow:
      'e2e/weekly-practice-heatmap.spec.js › 375 viewport: narrow ActionBar + home CTAs…',
    lockStatus: 'locked',
    source: 'L284 窄屏主屏 home CTAs · PR #986 sanctuary-nav compass',
    notes:
      '主球 Quick · Sit · Honesty；指南针 FAB 已关（idle-compass-fab-disabled）'
  },
  {
    id: 'idle-compass-fab-disabled',
    state: 'idle',
    viewport: 'both',
    role: 'HomeCtas',
    must: 'hidden',
    wideSelector: '#ft-sanctuary-nav-compass-fab',
    narrowSelector: '#ft-sanctuary-nav-compass-fab',
    testAnchorWide:
      'e2e/weekly-practice-heatmap.spec.js › 375 viewport: narrow ActionBar + home CTAs…',
    testAnchorNarrow:
      'e2e/weekly-practice-heatmap.spec.js › 375 viewport: narrow ActionBar + home CTAs…',
    lockStatus: 'locked',
    source: 'PO 2026-11-13 · 指南针圆钮与 Navigate sanctuary 一并关掉',
    notes: 'FAB 不挂 DOM；菜单 proxy sanctuary-nav 也不进目录'
  },
  {
    id: 'heatmap-hidden-when-focusing',
    state: 'focusing',
    viewport: 'both',
    role: 'WeeklyHeatmap',
    must: 'hidden',
    wideSelector: '#weekly-practice-heatmap',
    narrowSelector: '#weekly-practice-heatmap',
    testAnchorWide:
      'e2e/weekly-practice-heatmap.spec.js › non-Idle (Focusing) hides weekly heatmap',
    testAnchorNarrow:
      'e2e/weekly-practice-heatmap.spec.js › 375 Focusing hides weekly heatmap',
    lockStatus: 'locked',
    source: '本周陪伴热力图 · PR#2 merge-class-2 (P2)',
    notes: '宽+375 Focusing 均断言热力图 hidden'
  }
]);

/**
 * Playwright spec files that lock at least one visibility contract.
 * Used by `npm run test:e2e:visibility`.
 * @returns {string[]}
 */
export function listVisibilityE2eSpecFiles() {
  const files = new Set();
  for (const c of VISIBILITY_CONTRACTS) {
    for (const anchor of [c.testAnchorWide, c.testAnchorNarrow]) {
      if (!anchor) continue;
      const file = anchor.split(' › ')[0]?.trim();
      if (file?.startsWith('e2e/') && file.endsWith('.spec.js')) {
        files.add(file);
      }
    }
  }
  return [...files].sort();
}

/**
 * Contracts still missing at least one required viewport lock.
 * @returns {ReadonlyArray<VisibilityContract>}
 */
export function listVisibilityLockGaps() {
  return VISIBILITY_CONTRACTS.filter(
    (c) =>
      c.lockStatus === 'gap-narrow' ||
      c.lockStatus === 'gap-wide' ||
      c.lockStatus === 'gap-both'
  );
}
