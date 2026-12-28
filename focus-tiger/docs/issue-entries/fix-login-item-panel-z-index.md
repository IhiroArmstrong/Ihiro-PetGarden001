# 修复 · 登录时启动详情面板被 Preferences 菜单遮挡（P1）

- 任务：修复 T138-K2 `LoginItemPreferenceUI` 详情面板被 Preferences 菜单遮挡
- 分支：`fix/login-item-panel-z-index`
- 基线：`origin/develop` `19cf76ab6`
- 状态：已实现并本地验证；未 push、未开 PR、未标已验。

## 现象

1440×900 桌面宽屏下，在 Preferences 点击「Launch at login / Off by default」后，DOM 中详情面板已打开并显示 `Available in the Samatia desktop app.`，但视觉上被 Preferences 菜单盖住，点击落点回到 Preferences 行，开关与关闭按钮无法命中。

## 根因

`src/ui/LoginItemPreferenceUI.js` 的 `.login-item-pref__panel` 使用 `z-index: ${Z.GLASS_CARD}`（18），低于宽屏 Preferences sheet（`WideIdleMoreMenu.js` 中 `Z.SUPPORT_MODAL + 1` = 27）。同一菜单打开的同类卡片 `GlobalSitHotkeyPreferenceUI.js` 与 `ThreeBreathsHotkeyPreferenceUI.js` 已使用 `Z.REMINDER_PANEL`（35）。

## 修复

- `.login-item-pref__panel` 改为 `z-index: ${Z.REMINDER_PANEL}`（35），与 Sit 快捷键 / Three Breaths 快捷键卡片同层；高于 Preferences sheet 27、窄屏壳 30，仍低于 toast 40。
- 对齐 `GlobalSitHotkeyPreferenceUI.js` 的卡片几何：`position: fixed` 写入样式规则（替代原先的 inline 赋值），补 `max-width`、`box-sizing: border-box`、`max-height`（顶部避开 48px 顶栏）、`overflow-y: auto`、`overscroll-behavior: contain`。
- 该卡片与 Sit 快捷键卡片一样直接挂在 `body`，不接入 `preferencePanelWideDock`（Sit 快捷键卡片同样未接入），因此无需改停靠逻辑。
- `docs/Z_INDEX.md` 为 `src/ui/LoginItemPreferenceUI.js` 登记 **35** 行（此前 `position: fixed` 仅以 inline 赋值出现，未被登记检查扫到）。

## 测试

- `src/ui/LoginItemPreferenceUI.test.js` 新增两条断言：面板使用 `Z.REMINDER_PANEL` 且不再使用 `Z.GLASS_CARD`、无裸数字 z-index；`Z.REMINDER_PANEL` 高于 Preferences sheet（27）、`SANCTUARY_CARD`、`NARROW_SHELL`，低于 `TOAST`；面板 `position: fixed` 且几何与 Sit 快捷键卡片一致。既有断言未改动。

## 边界

- 未触碰左栏文件、`SimpleSitUI.js`、`homeLayoutV2RightWire.js`、冻结 locale JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
