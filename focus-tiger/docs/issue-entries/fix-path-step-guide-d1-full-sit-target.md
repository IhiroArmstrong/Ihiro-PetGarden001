---
ledger: '走查回归 · D1「How Shall We Sit?」步骤说明找不到挂载宿主'
kind: progress
status: 跟进中
updated: 2026-12-25
---

# fix/path-step-guide-d1-full-sit-target

状态：**跟进中**（未标已验；未做人工验收）。基线 `origin/develop` `391963d6b`。只改 `PathStepGuideDisclosure.js`、对应定向单测，以及 1 处测试夹具宿主 id；未动 `ISSUE_LEDGER.md`。

## 根因
- `d1-full-sit` 的 `targetIds` 写的是 `companion-mode-picker` / `focus-duration-picker`。`companion-mode-picker` 只是 Esc 层的 id（`pushOverlayEscapeLayer`），从来不是 DOM id；`d1-full-sit` 打开的是 `#session-start-dock` 里的「How Shall We Sit?」三选一面板，也不会出现 `#focus-duration-picker`。因此 `mountPathStepGuideForSecondaryItem('d1-full-sit')` 找不到宿主，步骤说明不出现。

## 全表核查（itemId → targetIds）
| itemId | 原 targetIds | 核查结果 |
| --- | --- | --- |
| d1-full-sit | companion-mode-picker, focus-duration-picker | 修复 → session-start-dock（挂载时再落到内部 `.session-start-dock__panel`） |
| d1-direct-sit | focus-controls, session-status-bar, ui-overlay | 前两个不存在；靠 ui-overlay 兜底仍能挂。清理 → ui-overlay |
| d1-focus-space | wide-more-menu, ft-wide-more-menu | wide-more-menu 只是 Esc 层 / 提示注册 id；清理 → ft-wide-more-menu |
| d1-desktop-shortcuts | wide-more-menu, ft-wide-more-menu | 同上 → ft-wide-more-menu |
| d2-micro-ritual | micro-ritual | 真实 id |
| d2-grounding | ground-exercise-choice | 真实 id |
| d2-transition-ritual | ritual-flow | 真实 id |
| d2-five-moments | five-moments-compass | 真实 id |
| d2-my-practices | custom-rituals-library-panel | 真实 id |
| d3-arrival | arrival-practice | 真实 id |
| d3-guided-meditation | guided-meditation | 真实 id |
| d3-inquiry | contemplative-inquiry-card | 真实 id（经 ROOT_ID 常量赋值） |
| d3-daily-noticing | daily-noticing-card | 真实 id（经 ROOT_ID 常量赋值） |
| d3-zen-gifts | wide-more-menu, ft-wide-more-menu, daily-zen-quote-card | 清理 → ft-wide-more-menu, daily-zen-quote-card |
| d4-thought-drop | confide-to-yin-card | 真实 id |
| d4-inner-mirror | yin-personal-memory, confide-to-yin-card | 真实 id |
| d4-yin-memory | yin-personal-memory | 真实 id |
| d4-quiet-together | quiet-together-panel, focus-circle-panel | 真实 id |
| d4-co-practice | co-practice-contract-panel | 真实 id |
| d5-marks-and-lotus | ft-home-v2-journey-explain, practice-imprint-card, growth-journey-detail, ft-home-v2-journey-strip | 真实；explain 与 strip 为 data-testid，挂载逻辑有 testid 兜底 |
| d5-seven-day-paper | growth-journey-detail, ft-home-v2-journey-strip | 真实 |
| d5-log-elsewhere | honesty-check-in, ft-home-v2-journey-strip | 真实 |
| d5-five-themes | ft-home-v2-your-focus | 真实 id（经 YOUR_FOCUS_ROOT_ID 常量赋值） |

## 改动
- `d1-full-sit` → `session-start-dock`；新增 `resolvePathStepGuideMountHost()`：宿主是 `#session-start-dock` 时改挂到内部 `.session-start-dock__panel`，步骤说明位于卡片内部、排在三选项之后；面板 `hidden` 收起时随之隐藏，不会落到 Sit / 提示按钮下方。面板缺失时退回挂在 dock 本身。
- 面板在语言切换 / 选项状态变化时会 `replaceChildren()` 重建子节点。为此在宿主是该面板时挂一个 MutationObserver：面板仍展开时把同一个步骤说明节点放回（保留展开/收起状态）；面板已收起或步骤说明已销毁时不放回，关闭后清理干净。
- 面板内步骤说明样式：`width: 100%`，去掉外边距。
- 清理 `d1-direct-sit` 的两个不存在 id，以及 3 处 `wide-more-menu` 非 DOM 别名；`coldStartGoalOrientationWiring.test.js` 夹具宿主改为真实 id `ft-wide-more-menu`。
- 定向单测：d1-full-sit 挂进面板、展开/收起、关闭后清理、面板缺失兜底；全表 targetIds 必须能在产品源码中找到真实 id 或 data-testid 的守卫。

## 验证
- 见提交说明与回报；本记录不代表人工验收通过。
