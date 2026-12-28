---
ledger: T132 · macOS 桌面端「三息清屏」全局热键
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/t132-three-breaths-global-hotkey（2026-12-28，Asia/Shanghai）

分支 `feat/t132-three-breaths-global-hotkey`，基线 `origin/develop` @ `22ebfd5dd`。只出本地 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md`。

## 改动

| 文件 | 说明 |
| --- | --- |
| `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyPolicy.js` | 默认 `Command+Control+Shift+B`；复用 global sit 的规范化与安全拒绝（Control+Option、Control+Shift+Y），并拒绝与 global sit 默认键或当前已配置的 sit 键相同 |
| `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyPrefs.js` | 桌面配置存储 `userData/three-breaths-hotkey.json`，与 `global-sit-hotkey.json` 同一做法，不碰 localStorage 键 |
| `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyIpc.js` | 注册热键（仅 darwin）、get/set IPC、触发时显示主窗并通知渲染层（页面加载中则等 did-finish-load，合并重复触发）；`yieldFocusAfterThreeBreaths`：macOS 调 `app.hide()`，其他桌面平台隐藏窗口 |
| `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkey.test.js` | 桌面单测 |
| `focus-tiger/desktop/trayPolicy.js` | 新增 `threeBreathsTrayLabel`（EN Three Breaths / JA 三息 / ZH 三息清屏），不改 `trayMenuLabels` 既有 8 项合同 |
| `focus-tiger/desktop/main.js` | 薄接线：attach 运行时 + 托盘菜单加一项 |
| `focus-tiger/desktop/preload.js` | `getThreeBreathsHotkey` / `setThreeBreathsHotkey` / `onThreeBreathsTrigger` / `yieldFocusAfterThreeBreaths` |
| `focus-tiger/desktop/package.json` | `build.files` 加入 `threeBreathsHotkey/**/*.js`，保证打包后主进程能加载 |
| `focus-tiger/src/ui/threeBreathsQuickSession.js` | 渲染层独立模块：进入 #2732 清屏态（`ft-home-idle-receded`），3 息 × 9 秒 = 27 秒，计数 1/3 → 3/3；Esc 或轻点提前退出；自然结束后关闭、恢复原清屏态并请求归还焦点；重复触发不重入；`prefers-reduced-motion` 改为明暗渐变 |
| `focus-tiger/src/ui/threeBreathsQuickSessionBootstrap.js` + `focus-tiger/index.html` | 独立 bootstrap 监听桌面触发，`src/main.js` 0 改动 |
| `focus-tiger/src/locales/slices/t132-three-breaths-global-hotkey.json` | EN / ZH / JA 独立切片 |
| `focus-tiger/src/ui/threeBreathsQuickSession.test.js` | 渲染层单测 |
| `focus-tiger/docs/Z_INDEX.md` | 登记三息透明点击层（复用已登记的 `Z.LOADING` = 100，不新增层级数值） |
| `focus-tiger/docs/issue-entries/feat-t132-three-breaths-global-hotkey.md` | 本记录 |

未触碰 `localStateKeys.js`、`localBackupStorageRegistry.js`、`src/main.js`、`ConfideToYinUI.js`、`FocusCoinsPanelUI.js`、en/zh/ja 总账与 `localeSliceModules.js`。

## 说明

- 提前退出（Esc / 轻点）只关闭覆盖层并恢复界面，不把焦点交还其他应用；只有第 3 息自然结束才归还焦点。
- 会话期间若空闲清屏控制器因指针活动移除 `ft-home-idle-receded`，本模块会重新加上；自带样式在会话期间保持首页控件透明（含 hover 与 reduced-motion 情形）。
- 真实 macOS 全局热键、托盘与焦点归还留给 Electron 真机验收。
