---
ledger: T150-K1d Apple Focus 设置开关与两步配置说明面板
---

# feat/t150-k1d-apple-focus-settings-panel · T150-K1d

分支 `feat/t150-k1d-apple-focus-settings-panel`，基线 `origin/develop` `5802dffb3`。纯新增，不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- 新增 `focus-tiger/src/ui/AppleFocusCompanionPreferenceUI.js`：可独立嵌入的设置面板，导出 `createAppleFocusCompanionPreferenceUI({ container, doc, locale, enabled, workToOffPromptVisible, onEnabledChange, onDismissWorkToOffPrompt })`。
- 一个默认关闭的开关；两步 macOS 专注模式 / Apple 快捷指令配置说明；明确说明不监控窗口、键盘或使用时长；展示 `work`、`personal`、`dnd`、`off` 四种模式。
- 调用方通过 `showWorkToOffPrompt()` / `hideWorkToOffPrompt()` 控制提示；用户主动关闭时调用 `onDismissWorkToOffPrompt()`。组件不判断模式切换。
- 新增独立 EN / JA / ZH 切片 `focus-tiger/src/locales/slices/apple-focus-settings-panel.json`，组件直接导入并带内置兜底。
- 新增 `focus-tiger/src/ui/AppleFocusCompanionPreferenceUI.test.js`。

## 边界
- 不读写浏览器存储，不登记存储键，不是浮层。
- 未挂入现有设置页，留给后续 T150-K1b 接线；未修改任何已有文件或待推的 `focusCompanion` 文件。
