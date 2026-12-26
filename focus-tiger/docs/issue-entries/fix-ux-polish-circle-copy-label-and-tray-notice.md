---
ledger: 首包体验轻打磨 · Focus Circle 邀请复制按钮文案对齐与托盘「今日已坐」保存失败提示样式对齐
kind: progress
status: 待合入
updated: 2026-12-26
---

# fix/ux-polish-circle-copy-label-and-tray-notice

分支 `fix/ux-polish-circle-copy-label-and-tray-notice`，基线 `origin/develop` @ `11391cbb5`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

1. Focus Circle 邀请复制按钮（`FocusCircleControlsUI.js` 的 `copyBtn`，文案键 `PRIVACY_SHEET_FOCUS_CIRCLE_COPY`）点击后已复制带温和说明与链接的完整邀请文案（`formatFocusCircleInviteCopy`），但按钮文字仍是 `Copy invite code` / `复制暗号` / `合言葉をコピー`，与实际行为不一致。该键原先只在基础字典里，没有任何切片占用。
2. 托盘「今日已坐」设置卡 `TrayTodaySatPreferenceUI.js` 保存失败时，状态行只切到 `data-state="save-failed"` 并沿用普通状态文字样式，没有接入全产品统一的温和提示框（`samatia-notice-box.css` / `uiNoticeBox.js` 的 `applyNoticeBoxState`）。文案本身已是产品文案（`TRAY_TODAY_SAT_SAVE_FAILED`），不透出原始错误。

## 本支修法

- 新增切片 `focus-tiger/src/locales/slices/focus-circle-copy-invite-label.json`，覆盖 `PRIVACY_SHEET_FOCUS_CIRCLE_COPY`：
  - en：`Copy invite`
  - zh：`复制邀请`
  - ja：`招待をコピー`
- 未改 `en.json` / `zh.json` / `ja.json`。`localeSliceModules.js` 由脚本本地生成，不提交。
- `TrayTodaySatPreferenceUI.js` 的 `_render()`：保存失败时调用 `applyNoticeBoxState(statusEl, { tone: 'error' })`（`samatia-notice-box` + `samatia-notice-error`，`role="alert"`）；正常 On/Off 状态调用 `applyNoticeBoxState(statusEl, { tone: 'none' })` 去掉提示框样式，并把 `role` 恢复为 `status`。状态文字仍只来自 `TRAY_TODAY_SAT_*` 产品文案。
- 组件自带样式里状态行没有自定义红色，也没有覆盖统一提示框的背景/边框/颜色，未改样式。

## 测试

- 新增 `focus-tiger/src/locales/focusCircleCopyInviteLabel.test.js`：切片只拥有该键；全量切片合并无冲突且只有本切片覆盖该键；真实 locale 加载器在 en / zh / ja 解析为新文案，且不再是旧的纯暗号文案。
- 新增 `focus-tiger/src/ui/trayTodaySatPreferenceNoticeBox.test.js`：存储写入失败后状态行带统一提示框 error 样式与 `role="alert"`，文字为产品文案且不含原始错误；语言重绘后提示仍在；下一次保存成功后提示框样式清除、`role` 回到 `status`；组件样式无裸红。
- 现有测试没有锁定旧按钮文案，未改任何既有断言。

## 本地验证

- 定向单测（上述新测试、`TrayTodaySatPreferenceUI`、`FocusCircleControlsUI`、`focusCircleInviteLinkCopyAndParse`、`trayTodaySat*`、`uiNoticeBox`、`uiRawErrorCopyAndTokenGuard`、`jaCopyGuards`、`jaLocaleSlicesParityGuard`、`samatiaUserFacingResidualScan`、`gentleOfflineErrorCopy`、`audit-kb-live-gap`）：Node 24 与 Node 20.20.2 均 86/86。
- `check-locale-slices.js` OK（121 片）；`docs:check`、`rules:doc-check`、`copyright:header-check` 通过。
- 未做浏览器模拟点击；单测 ≠ 人工已验。
