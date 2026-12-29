# T148-K3：macOS 菜单栏后台轻练设置卡片

- 日期：2026-12-29（北京时间）
- 分支：`feat/t148-k3-mac-menubar-settings-card-ui`
- 基准：`origin/develop` = `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`
- 范围：纯新增独立卡片 `src/ui/MacMenuBarSettingsCardUI.js`、配套单测、EN/JA/ZH 切片 `src/locales/slices/mac-menubar-settings-card.json` 和本记录。

## 实现摘要

- 暖宣纸毛玻璃卡片，提供托盘倒计时开关、静音同步开关和快捷键预设选择。未挂载到任何现有面板，组件不读写存储。
- 快捷键沿用 #2901（T148-K2）的 `presetId`：`default` → `Command+Control+Shift+S`，`option-shift` → `Option+Shift+S`。
- #2875 / #2901 中托盘倒计时（`coordinateTrayTitle`）与静音双向同步均为默认启用，未定义单独的开关字段。本卡片为后续接入定义 `showTrayCountdown` 与 `syncMute`，默认均为 `true`。`syncMute` 表示是否同步，不代表当前是否静音（既有 `muted`）。
- 主按钮「应用菜单栏设置」使用共享暖赭金样式；次按钮「恢复默认」使用共享暖米毛玻璃样式，只恢复表单并提示用户，仍需点击应用。
- 优先调用 `onApply`，其次 `onUpdateMenuBarPreferences`，否则调用 `window.desktopShell?.updateMenuBarPreferences?.(payload)`。接口不可用或调用失败时显示本地化温和提示，不展示底层错误。
- 支持 `setLocale()`、`getPreferences()`、`refresh(next?)`、`update(next?)`、`resetToDefaults()`、`apply()`、`destroy()`。动态文字使用 `textContent`；日文按短语换行。

## 验证

- Node 24 与 Node 20 定向单测：MacMenuBarSettingsCardUI、enUiNonReligiousCopyGuard、jaCopyGuards、localStateKeyLiteralScan、glassGrowthOverlayCardRegistry。
- 默认 `check:bundle-prepush`、`bundle:pack`（含 `test:smoke`）与隔离 `bundle:verify`。

## 状态与后续

待合入；未标已验。当前桌面 preload 尚未暴露 `updateMenuBarPreferences`，后续需由桌面接线实现该接口、保存偏好并挂载卡片。卡片只提供两个既有预设；若传入既有自定义快捷键，界面会回落到默认预设。
