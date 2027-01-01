# T151 · macOS 桌面小组件（WidgetKit）与静心壁纸卡片 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-30`，共 6 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t151-macos-widgets-and-quiet-wisdom-wallpaper.md`
> **关联 Epic**：`待核对（macOS 原生生态线）`

---

## 1. 目标

实现 macOS WidgetKit 桌面小组件数据桥接，并在壁纸中心挂载 Quiet Wisdom 壁纸与 Apple Widget 引导卡片。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `67d290a6b`（2026-12-30）：feat(t151-k3b): mount Quiet Wisdom wallpaper and Apple Widget cards in DigitalWallpapersCardUI (#2947)
- `5bac7ab83`（2026-12-30）：feat(desktop): T151-K3a wire widget snapshot and wallpaper IPC (#2946)
- `6469d4b20`（2026-12-29）：feat(t151-k1c): add standalone Apple widget preview and sync card (#2929)
- `b0323400e`（2026-12-29）：feat(core): add offline Quiet Wisdom wallpaper PNG renderer (T151-K2d) (#2931)
- `a3e4cd18d`（2026-12-29）：feat(t151-k2c): add Quiet Wisdom wallpaper preview and settings card UI (#2930)
- `c3baaff07`（2026-12-29）：feat(desktop): add atomic Apple widget snapshot writer (T151-K1a) (#2889)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/desktopDeeplinkIpcAndTrayResilience.test.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/package.json`
- `focus-tiger/desktop/preload.js`
- `focus-tiger/desktop/widgetAndWallpaperIpc.js`
- `focus-tiger/desktop/widgetAndWallpaperIpc.test.js`
- `focus-tiger/desktop/widgetSnapshot/widgetSnapshot.js`
- `focus-tiger/desktop/widgetSnapshot/widgetSnapshot.test.js`
- `focus-tiger/docs/issue-entries/feat-t151-k1a-apple-widget-snapshot-core.md`
- `focus-tiger/docs/issue-entries/feat-t151-k1c-apple-widget-card-ui.md`
- `focus-tiger/docs/issue-entries/feat-t151-k2c-quiet-wisdom-wallpaper-card-ui.md`
- `focus-tiger/docs/issue-entries/feat-t151-k2d-quiet-wisdom-wallpaper-png-renderer.md`
- `focus-tiger/docs/issue-entries/feat-t151-k3a-desktop-widget-and-wallpaper-ipc.md`
- `focus-tiger/docs/issue-entries/feat-t151-k3b-mount-widget-and-wallpaper-cards.md`
- `focus-tiger/src/core/quietWisdomWallpaper/renderQuietWisdomWallpaperPng.js`
- `focus-tiger/src/core/quietWisdomWallpaper/renderQuietWisdomWallpaperPng.test.js`
- `focus-tiger/src/locales/slices/apple-widget-card.json`
- `focus-tiger/src/locales/slices/quiet-wisdom-wallpaper-card.json`
- `focus-tiger/src/ui/AppleWidgetCardUI.js`
- `focus-tiger/src/ui/AppleWidgetCardUI.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
