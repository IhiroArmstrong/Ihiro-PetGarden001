# T148-K2：macOS Menu Bar 后台直启练习 + 唯一本地账本 + T139 全局静音联动 + 托盘剩余时间 + 快捷键预设

- 日期：2026-12-29（北京时间）
- 分支：`feat/t148-k2-menubar-background-practice-ledger`
- 基准：`origin/develop` = `45be6d9c30f7550a72594772ec5e676d127601b1`（含 `#2875` T148-K1）
- 范围：`desktop/main.js`、`desktop/preload.js`、`desktop/menuBarPopover/*`、`desktop/globalSitHotkey/*`、`desktop/trayTodaySat/*`、`src/core/menuBarBackgroundPracticeBridge.js`（新增）及其单测、`src/core/desktopShellDeepLinks.js`（仅挂载新桥）。不碰 `src/main.js`（B1 行数上限）、冻结主 JSON、`localeSliceModules.js`、`localStateKeys*`、`ISSUE_LEDGER.md` 已有行。

## 实现摘要

### 1. 后台直启与唯一本地账本
- Popover 的 `Just Sit` / `Breathe` / `Ground`（含 2/3/5/10 分钟）经 `desktop:menubar-practice-command` 发给主窗口，主窗口保持隐藏；`Confide` 保持 T148-K1 契约（唤起主窗口进入 Confide）。
- 主窗口侧 `src/core/menuBarBackgroundPracticeBridge.js` 以墙钟截止时间驱动计时（暂停/继续按剩余毫秒冻结/恢复），到点完成或 `End quietly` 满 1 分钟后按整分钟写入既有 `DailyCompletionStore`（`focus-tiger.daily-completions.v1`）并 `PracticeDaysStore.markToday`，不新建第二套账本、不新增存储键。
- 若窗口内已有进行中的练习（Arrival / 呼吸微仪式 / 仪式流 / 完成待确认 / Recover / 引导冥想 / HUD `data-focusing=1`），后台启动被拒绝并回报 `foreground-busy`，不打断前台会话；后台已在计时则忽略重复启动。
- 主窗口通过 `desktop:menubar-practice-state` 回报 `{ active, mode, paused, remainingSec, totalSec }`，主进程镜像到 Popover 进行中态并刷新托盘。渲染进程就绪前的命令排队，`desktop:menubar-practice-ready` 后补发。
- `Pause` / `Resume` / `End quietly` 在后台模式下只转发命令，Popover 状态以主窗口回报为准。
- 因 `src/main.js` 受 B1 行数上限约束，桥接在既有 `attachDesktopShellDeepLinks` 中挂载（仅桌面壳生效）。

### 2. T139 全局静音双向联动
- Popover 静音开关沿用 `desktop:menubar-mute-changed`，主窗口桥调用 `setOfficeGlobalMuteEnabled`。
- 主窗口内 T139 静音变化经 `subscribeYinSpeaksWithYouChange` 监听后，以 `desktop:menubar-mute-sync` 回推主进程更新 Popover；仅在静音值实际变化时回报，避免回声循环。

### 3. 托盘剩余时间与 trayTodaySat 协调
- 新增纯函数 `desktop/trayTodaySat/trayPracticeCountdown.js`：练习进行中（含暂停）托盘标题显示简洁倒计时（如 `4:32`）；练习结束立即交还既有 trayTodaySat 展示（含周末回顾装饰），不残留倒计时。

### 4. 全局快捷键预设
- 新增 `desktop/globalSitHotkey/globalSitHotkeyPresets.js`：默认 `Command+Control+Shift+S` 保持不变，新增 `Option+Shift+S` 预设；通过既有 `global-sit-hotkey.json` 偏好持久化，复用既有注册逻辑（注册失败保留原快捷键）。
- 新增 IPC `desktop:global-sit-hotkey-presets-get` / `desktop:global-sit-hotkey-preset-set`；Popover 空闲态底部提供一行预设切换，注册失败时显示简短冲突说明。文案放在 `popoverCopy.js`（EN/JA/ZH）。

## 验证
- 双 Node（v24.24.0 / v20.20.2）定向单测：menuBarPopover、globalSitHotkey、trayTodaySat、packFilesAllowlist、preload 守卫、desktopShellDeepLinks 相关及新增桥接单测。
- 仓库门禁与默认 `check:bundle-prepush` / `bundle:pack` / 隔离 `bundle:verify`。

## 状态
待合入与真机 macOS 实测确认；未标已验。
