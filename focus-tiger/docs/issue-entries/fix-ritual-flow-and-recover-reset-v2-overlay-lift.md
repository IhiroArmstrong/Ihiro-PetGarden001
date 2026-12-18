---
ledger: Home Layout v2 练习与卡片浮层（RitualFlowUI / RecoverResetPracticeUI）被 #ui-overlay 层叠上下文压低导致三端遮挡与按钮不可点
kind: progress
status: 跟进中
updated: 2026-12-18
---

## 根因

`RitualFlowUI`（`#ritual-flow`）与 `RecoverResetPracticeUI`（`#recover-reset-practice`）均挂载在 `#ui-overlay`（默认 `z-index: 10`，`Z.UI_OVERLAY`）内，而 Home Layout v2 的左右栏挂在 `body` 上（`z:12`）、`#session-start-dock`（`Begin Practice`）在 `#ui-overlay` 内为 `z:16`（`Z.DOCK`）、`375×812` 的 `NarrowIdleShell` 底部操作栏在 `body` 上为 `z:30`（`Z.NARROW_SHELL`）：

- `RitualFlowUI`（自身 `z:15`）在 `375×812` 被窄屏底栏与 `Begin Practice` 完全压盖，在 `768×1024` 与 `1280×800` 被 `Begin Practice` 压盖且 `768` 左右边缘受侧栏裁切，`Continue` / `Leave` 按钮全部不可点（P0）。
- `RecoverResetPracticeUI`（宽 `400px`）在 `768×1024` 被左右栏裁切，右上角 `✕` 关闭按钮完全被右栏 `Practice log` 遮挡不可点（P0/P1）。

## 本支改动

- `focus-tiger/src/ui/RitualFlowUI.js`：注入仅在 `#ritual-flow` 挂载期间生效的 `:has(#ritual-flow)` 规则——桌面/平板将 `#ui-overlay` 抬升至 `Z.GLASS_CARD_FRONT`（19）、手机将 `#ui-overlay` 抬升至 `Z.JOURNEY_LOG_DIM`（31），同时将 `#ritual-flow` 在 Home Layout v2 下抬升至 `Z.GLASS_CARD`（18）以高于 `#session-start-dock`（16），并加 `max-height: calc(100vh - 160px); overflow-y: auto;`；关闭卸载后自动回落至 `z:10`。
- `focus-tiger/src/ui/RecoverResetPracticeUI.js`：注入仅在 `#recover-reset-practice` 挂载期间生效的 `:has(#recover-reset-practice)` 规则，桌面/平板将 `#ui-overlay` 抬升至 `Z.GLASS_CARD_FRONT`（19），关闭卸载后自动回落至 `z:10`。
- `focus-tiger/src/ui/ritualFlowAndRecoverResetV2OverlayLift.test.js`：补充层叠顺序与零裸 z-index 字面量单测。

## 验证状态

- 相关单测（7/7）、`check:z-index*`、`audit:entry-signal-lint`、`docs:check`、`npm run build` 均通过。
- `/?product=1` 三端（`375×812`、`768×1024`、`1280×800`）模拟鼠标点击与 Read 核图通过（0 console/pageerror）；模拟测试不等于账本人工验收「已验」，状态保持「跟进中」。
