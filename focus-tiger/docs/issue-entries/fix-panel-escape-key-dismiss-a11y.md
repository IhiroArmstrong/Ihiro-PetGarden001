---
ledger: 声音面板与次级弹窗缺少 Escape 键盘关闭支持
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/panel-escape-key-dismiss-a11y

## 本支

- 将 5 个未接入全局 `overlayEscapeStack` 的面板统一接入 `pushOverlayEscapeLayer`，并在关闭与销毁时释放句柄：
  - `AmbientSoundscapeUI.js`（`ambient-soundscape-panel`）
  - `InAppNotificationCenterUI.js`（`in-app-notification-center`）
  - `CustomRitualsLibraryPanelUI.js`（`custom-rituals-library-panel`）
  - `LocalPracticeDataPanelUI.js`（`local-practice-data-panel`）
  - `PresenceSignalsPanelUI.js`（`presence-signals-panel`）
- 新增单测 `focus-tiger/src/ui/panelEscapeDismissA11y.test.js`，覆盖 5 个面板的 Escape 注册/清理契约及 LIFO 栈关闭行为。

## 仍须

- 人工验收：在 375/768/1280 三端实机确认打开声音面板与次级弹窗后按 `Escape` 干净关闭且不残留遮罩（模拟鼠标点击测试不等于账本人工验收已通过）。
- `EmailJourneyRestorePanelUI.js` 同样缺少 `Escape` 关闭，因位于 39 包零冲突黑名单内，留待合入后二期处理。
