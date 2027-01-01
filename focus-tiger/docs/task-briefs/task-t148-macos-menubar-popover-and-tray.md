# T148 · macOS 顶部菜单栏轻量静坐弹窗（Menu Bar Popover & Tray） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t148-macos-menubar-popover-and-tray.md`
> **关联 Epic**：`待核对（macOS 原生桌面体验线）`

---

## 1. 目标

打造 macOS 菜单栏常驻阿寅图标与轻量弹窗，支持后台静坐、托盘倒计时、单一练习账本与全局静音同步。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `bc91538f4`（2026-12-29）：feat(desktop): T148-K2 menu bar background practice, single ledger, mute sync, tray countdown, hotkey presets (#2901)
- `3daf958f2`（2026-12-29）：feat(desktop): add T148-K1 macOS menu bar Yin icon and sandboxed popover (#2875)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyIpc.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyPresets.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyPresets.test.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/menuBarPopover/assets/yin-menubar.png`
- `focus-tiger/desktop/menuBarPopover/assets/yin-menubar@2x.png`
- `focus-tiger/desktop/menuBarPopover/assets/yin-popover-avatar.png`
- `focus-tiger/desktop/menuBarPopover/menuBarBackgroundPractice.js`
- `focus-tiger/desktop/menuBarPopover/menuBarBackgroundPractice.test.js`
- `focus-tiger/desktop/menuBarPopover/menuBarPopover.test.js`
- `focus-tiger/desktop/menuBarPopover/popover.css`
- `focus-tiger/desktop/menuBarPopover/popover.html`
- `focus-tiger/desktop/menuBarPopover/popover.js`
- `focus-tiger/desktop/menuBarPopover/popoverCopy.js`
- `focus-tiger/desktop/menuBarPopover/popoverPosition.js`
- `focus-tiger/desktop/menuBarPopover/popoverPreload.js`
- `focus-tiger/desktop/menuBarPopover/popoverState.js`
- `focus-tiger/desktop/menuBarPopover/popoverWindow.js`
- `focus-tiger/desktop/menuBarPopover/trayIconLoader.js`
- `focus-tiger/desktop/packFilesAllowlist.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
