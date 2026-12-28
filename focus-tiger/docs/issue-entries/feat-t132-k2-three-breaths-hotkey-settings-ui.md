---
ledger: T132-K2 ·「三息清屏」全局热键设置 UI
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/t132-k2-three-breaths-hotkey-settings-ui（2026-12-28，Asia/Shanghai）

分支 `feat/t132-k2-three-breaths-hotkey-settings-ui`，基线 `origin/develop` @ `22ebfd5dd`。只出本地 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md`。

## 改动

| 文件 | 说明 |
| --- | --- |
| `focus-tiger/src/core/threeBreathsHotkeyBridge.js` | 渲染层桥：读 `window.desktopShell`（兼容 `window.focusTigerDesktop`）上的 `getThreeBreathsHotkey` / `setThreeBreathsHotkey`；非桌面、缺方法、非 macOS（`available:false`）统一返回 unavailable；把 `sit-hotkey-conflict` / `control-option` / `t10-reserved` / `invalid` / `empty` / `register-failed` 及 `error` 字段归一成安全 reason，未知或原始异常文本一律收敛，不外露 |
| `focus-tiger/src/ui/ThreeBreathsHotkeyPreferenceUI.js` | 与 Sit shortcut 同款玻璃卡片：当前快捷键、按下新组合录制、恢复默认（`Command+Control+Shift+B`）、关闭、Esc 分层；错误走统一 `samatia-notice-box` 温和提示；Web / 非桌面显示「仅在 macOS 桌面端可用」并隐藏录制与恢复按钮。另含偏好中心入口挂载：在 Sit shortcut 行之后（该行隐藏时，如 Web，则在快捷记录行之前）克隆相邻行插入「三息清屏快捷键」入口，捕获阶段接管点击，菜单壳不会收到未知 proxy |
| `focus-tiger/src/ui/GlobalSitHotkeyPreferenceUI.js` | 仅追加一行副作用导入 + 启动挂载（try/catch），不改原有逻辑；`src/main.js`、`index.html`、菜单壳与偏好目录 0 改动 |
| `focus-tiger/src/locales/slices/t132-k2-three-breaths-hotkey-settings-ui.json` | EN / ZH / JA 独立切片，英文无宗教词 |
| `focus-tiger/src/core/threeBreathsHotkeyBridge.test.js` | 桥单测 |
| `focus-tiger/src/ui/threeBreathsHotkeyPreferenceUi.test.js` | 卡片、录制、恢复默认、错误映射、语言刷新、Web 降级、入口挂载位置单测 |
| `focus-tiger/docs/issue-entries/feat-t132-k2-three-breaths-hotkey-settings-ui.md` | 本记录 |

未触碰 `focus-tiger/desktop/*`、`index.html`、`Z_INDEX.md`、`threeBreathsQuickSession*`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`main.js`、en/zh/ja 总账与 `localeSliceModules.js`。

## 说明

- 桌面端 IPC 形状取自 T132 绿包：get 返回 `{ accelerator, registered, available }`，set 返回 `{ ok, accelerator, registered, reason, saved, available }`。
- 当前 `origin/develop` 尚未合入 T132 桌面处理函数，此时桌面端也会显示温和的「仅在 macOS 桌面端可用」，T132 合入后自动可用。
- zh 目前仍是 draft 语言，界面语言切换只在 EN / JA 间生效；ZH 文案已写入切片。
- 真实 macOS 快捷键读写留给 Electron 真机验收。
