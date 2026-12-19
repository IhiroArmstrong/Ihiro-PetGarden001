---
ledger: 375 窄屏下 Yin's Collections 面板被底部首页按钮压住且四页签横向溢出截断
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/focus-coins-panel-375-layer-and-tabs

## 本支

- 根因核对（Wave 9-B 三端 `/?product=1` 实测摸底实证）：
  1. `375×812` 窄屏下，`FocusCoinsPanelUI` 的 `#yin-coin-panel`（`Z.GLASS_CARD` = 18）与 `#yin-coin-panel-backdrop`（`Z.OVERLAY_DIM` = 17）低于 `#ft-narrow-idle-shell`（`Z.NARROW_SHELL` = 30），导致首页底部 `#ft-narrow-home-quickstart`（Breath practice）浮在 Yin's Collections 面板上方，遮挡下部清供条目并拦截点击。
  2. 三端（`375×812`、`768×1024`、`1280×800`）下 `.yin-coin-panel__tabs` 默认不换行且 `overflow-x: auto`，4 个页签总宽（419px）超过卡片内容区宽度（309px / 366px），导致第 4 个页签 `Practice imprints` 在 375 完全裁出视口、在 768/1280 被腰斩。
- 修复（仅改 `focus-tiger/src/ui/FocusCoinsPanelUI.js`，零冲突、无裸 z-index 字面量）：
  - 在 `@media (max-width: 767px)` 下将 `#yin-coin-panel-backdrop` 提至 `Z.JOURNEY_LOG_DIM`（31，高于 `Z.NARROW_SHELL` 30 且低于 375 顶栏 `Z.NARROW_STAGE` 32），将 `.yin-coin-panel` 提至 `Z.NARROW_REMINDER`（33）并加 `max-height: min(72vh, calc(100dvh - 136px), 640px)` 确保面板上沿远离 48px 顶栏；桌面端（`>=768px`）保持原有 `Z.OVERLAY_DIM` / `Z.GLASS_CARD` 不变。
  - 将 `.yin-coin-panel__tabs` 改为 `flex-wrap: wrap; overflow-x: visible;`、`.yin-coin-panel__tab` 改为 `flex: 1 1 auto; text-align: center;`，让 4 个页签在三端均完整可见、无横向溢出与截断。
- 单测：新增 `focus-tiger/src/ui/focusCoinsPanel375LayerAndTabs.test.js`，与既有 `FocusCoinsPanelUI.test.js` 一并全过。

## 仍须

- 人工验收：真机/桌面端打开 `/?product=1` 的 Yin's Collections 面板，核对 375 下不再被底部 Breath practice 按钮盖住且四个页签完整可点，768/1280 下四个页签完整无裁切且不遮挡顶栏。
- 模拟测试不等于账本人工验收，未标已验。

## 合并 origin/develop（a766d4ca5）冲突处理

- `FocusCoinsPanelUI.js` 页签样式冲突：保留 develop（#2279 / 214c3673e）的 2 列网格（`display: grid; grid-template-columns: repeat(2, minmax(0, 1fr))`，页签 `width: 100%`、`white-space: normal`），放弃本支的 `flex-wrap: wrap`；两者目标相同（四个页签完整可见、无横向滚动），网格为已合入的更新方案。
- 保留本支有效增量：`@media (max-width: 767px)` 下 `#yin-coin-panel-backdrop` 提至 `Z.JOURNEY_LOG_DIM`、`.yin-coin-panel` 提至 `Z.NARROW_REMINDER` 并限制 `max-height`（develop 尚未覆盖）。
- 本支单测页签断言同步改为校验 2 列网格，与 `td03ClusterDCollectionsBackupPrivacySanctuary.test.js` 一致。
- 未标已验；合入后仍需浏览器复测 375 窄屏层级。
