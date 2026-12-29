# T148-K1：macOS Menu Bar（让阿寅一直在身边 · 桌面壳层）

- 日期：2026-12-29（北京时间）
- 分支：`feat/t148-k1-menubar-yin-popover`
- 基准：`origin/develop` = `dbaa3861d0b80110fb3033fae556b3297ebf1288`
- 范围：桌面菜单栏彩色 Retina 图标、独立无边框沙箱 Popover、macOS 托盘交互细节（左键 Popover / 右键原生菜单 / 单行 Tooltip / 150ms blur 防闪 / 多屏与刘海屏定位 / 全屏桌面可见）、`desktop/package.json` 白名单与桌面守卫单测。**不碰** `ISSUE_LEDGER.md` 已有行、冻结主 JSON、`localeSliceModules.js` 及其他在途线文件。

## 实现摘要

### 1. 彩色透明 Retina 菜单栏图标与头像
- 源图：`/workspace/samatia-docs-drafts/t148-yin-menubar-source.png`（638×534）。
- 抠图与裁剪：去除均匀浅底为全透明 RGBA、边缘抗锯齿与背景色去污染、去除右下角尾巴及下巴以下肩部/僧袍，仅保留居中头部轮廓。
- 导出产物（`focus-tiger/desktop/menuBarPopover/assets/`）：
  - `yin-menubar.png`（22×22 RGBA @1x）
  - `yin-menubar@2x.png`（44×44 RGBA @2x）
  - `yin-popover-avatar.png`（128×128 RGBA，供 Popover 头部展示）
- `desktop/menuBarPopover/trayIconLoader.js` 通过 `nativeImage.createEmpty()` + `addRepresentation`（`scaleFactor: 1.0` / `2.0`）加载彩色 Retina 图标，**绝不调用** `setTemplateImage(true)`；资源缺失时优雅回退至既有 `resolveTrayIconPath`。

### 2. 独立无边框沙箱 Popover（`focus-tiger/desktop/menuBarPopover/`）
- 窗口安全：`frame: false`、`transparent: true`、`resizable: false`、`movable: false`、`skipTaskbar: true`、`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`，仅通过 `popoverPreload.js` 暴露白名单 IPC，且主进程校验 `event.sender === popoverWin.webContents`；锁定 `will-navigate` / `will-redirect` / `setWindowOpenHandler`。
- 视觉与文案：采用 Samatia 宣纸暖米毛玻璃卡片与暖赭金主按钮渐变（`rgb(165, 130, 46) -> rgb(142, 110, 33)`）、暖米毛玻璃次按钮（无 `#2c1f14` 背景）；EN/JA/ZH 文案独立于 `popoverCopy.js`，不含 `Focus`/`Work`，英文不含宗教词。
- 空闲态：小阿寅头像 + `Yin` + `A little moment for yourself.` + 右上时长胶囊（默认 `3 min`，可循环切换 `2 / 3 / 5 / 10 min`）+ 2×2 四宫格（`Just Sit` / `Breathe` / `Ground` / `Confide`，直连既有 `samatia://practice?...` 深链分发与主窗口唤起）+ 底部 `Open Samatia ↗` 与全局静音开关。
- 进行中态：柔和倒计时（`MM:SS`）+ 练习标题 + `Pause`/`Resume` + `End quietly` + `Open full room ↗`。

### 3. 为 T148-K2 预留的状态接口契约
`createMenuBarPopoverStateController`（经 `menuBarPopoverRuntime.controller` 暴露）提供：
- `getState()` / `subscribe(listener)`
- `setSessionState(sessionOrNull)`（驱动空闲态 / 进行中态与倒计时展示）
- `pauseSession()` / `resumeSession()` / `togglePauseSession()` / `endSessionQuietly()`
- `setDurationMinutes(2|3|5|10)` / `cycleDurationMinutes()`
- `setMuted(bool)` / `toggleMuted()`（同步发送 `desktop:menubar-mute-changed` 给主窗口）
- `setLocale('en'|'ja'|'zh')`
- `onSessionControl(action, state)` 回调钩子，供 `T148-K2` 接入后台直启计时器与唯一账本记录。

### 4. macOS 托盘与多屏细节（`desktop/main.js` + `popoverPosition.js`）
- 移除 `tray.setContextMenu(...)`；左键 `click` 切换唯一 Popover；右键 `right-click` 通过 `tray.popUpContextMenu` 弹出原生菜单（含既有入口与 `Quit`）；悬停仅保留单行原生 `tray.setToolTip(...)`，不监听 `mouse-enter`。
- `computePopoverBounds` 结合 `tray.getBounds()` 与 `screen.getDisplayMatching(trayBounds).workArea`，自动适配刘海屏与外接副屏负坐标。
- `createBlurGuard` 在 `blur` 隐藏后约 150ms 内吞掉托盘点击重开，消除闪烁。
- 调用 `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })` 保证全屏桌面可见。
- 完整保留 `T149-K1` 的 `samatia://` 与 `focus-tiger://` 协议注册及深链分发。

## 验证
- 双 Node（Node 24 与 Node 20）跑全部 `focus-tiger/desktop/**/*.test.js`（含 `menuBarPopover/menuBarPopover.test.js` 与 `packFilesAllowlist.test.js`）
- `npm run check:test-weakening`、`npm run audit:b1-architecture-gate`、`npm run docs:check`、`npm run check:bundle-prepush`（默认参数）
- `npm run bundle:pack -- --base origin/develop`、`npm run test:smoke`、隔离 `bundle:verify`
- 无头 Chromium 渲染空闲态与进行中态双截图目视确认。

## 状态
待合入与真机 macOS 实测确认；未标已验。
