---
ledger: 坐中暂停与加 5 分钟控件（FocusSitAdjustUI）在 Home Layout v2 三端被卡片遮盖且不可点击
kind: progress
status: 跟进中
updated: 2026-12-18
---

Wave 9-E 三端（`1280×800`、`768×1024`、`375×812`）`/?product=1` 实测发现：进入真实静坐倒计时态后，`#focus-sit-adjust`（`Pause` 与 `Add 5 min`）仍沿用旧布局绝对定位（`top: 196px; left: 18px; z-index: Z.KINDNESS(11)`），层级低于 Home Layout v2 侧栏/卡片（`Z.CLUSTER(12)`）且落在左侧 `TODAY` 卡片正下方，导致三端均完全不可见且 `elementFromPoint` 无法点击。

- **修复**：仅改动 `focus-tiger/src/ui/FocusSitAdjustUI.js`，在 `body.ft-home-layout-v2` 下将 `#focus-sit-adjust` 提升至 `Z.DOCK(16)` 并水平居中置顶于中栏（`top: calc(var(--ft-home-v2-topbar-h, 48px) + 16px)`，清晰避开 48px 顶栏、左右栏及 Yin）；在 `body.ft-narrow-shell` / `@media (max-width: 599px)` 下置底于 Yin 舞台下方与全屏浮窗按钮上方（`bottom: calc(172px + env(safe-area-inset-bottom, 0px))`）。
- **单测**：新增 `focus-tiger/src/ui/focusSitAdjustHomeV2Clearance.test.js`。
- **状态**：待人工验收（本地已完成三端模拟点击与截图核查，不标已验）。

分支：`fix/focus-sit-adjust-above-home-v2`
