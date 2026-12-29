---
ledger: "T151-K3b Quiet Wisdom 壁纸卡与 Apple Widget 卡片挂载进 DigitalWallpapersCardUI"
kind: progress
status: 待合入
updated: 2026-12-30
---

# T151-K3b 壁纸卡与 Apple Widget 卡片端到端接线并挂载（2026-12-30，Asia/Shanghai）

分支 `feat/t151-k3b-mount-widget-and-wallpaper-cards`，基线 `origin/develop` @ `2d4fe8ff221090d62c33c3b7b3b43e2b3f81d529`。未推送，未开 PR，未标已验。

## 内容

- 新增 `focus-tiger/src/ui/digitalWallpapersWidgetAndWallpaperMount.js`：
  - Quiet Wisdom 壁纸卡「设为桌面壁纸」：`renderQuietWisdomWallpaperPng` 生成 16:10 PNG → `wallpaperRendererBridge.applyQuietWisdomWallpaper`（带 `confirmed: true`、静语文案与 `dataUrl`）→ `window.desktopShell.applyQuietWisdomWallpaper`。
  - Web / 无 `desktopShell`（桥接返回 `unavailable`）：把 PNG 作为浏览器下载提供，并返回 `{ ok: false, status: 'unavailable' }`，卡片显示既有本地化提示「设置桌面壁纸需要在 Samatia 桌面应用中使用」。
  - 「在访达中显示」：调用 `desktopShell.revealQuietWisdomWallpaperInFinder`（或 `revealInFinder`），请求体保留 `action: 'reveal'` 与卡片描述字段；不可用时返回 `unavailable`。
  - 「恢复默认」：卡片自身恢复预览默认，回调返回成功，不写存储。
  - Apple Widget 卡同步：通过桌面壳适配器把 `writeWidgetSnapshot` 接到 `widgetSnapshotRendererBridge.syncWidgetSnapshot`；真实桌面壳没有该方法时适配器不暴露 writer，卡片显示既有「Widget sync is available in the Mac app」提示。卡片在快照无时段时给出 `dayPhase: null`，桥接会判为 `invalid_day_phase`，适配器去掉空时段让桥接按当前时间推导。
  - 所有异常都被吞并为温和结果，不抛出、不显示底层报错。
- `focus-tiger/src/ui/DigitalWallpapersCardUI.js`：在操作按钮之后追加 companion 容器；`open()` 挂载两张卡片，`close()` / `destroy()` 销毁两张卡片；`_refreshTexts()` 在语言变化时对两张卡片调用 `setLocale()`。卡片增加 `max-height` 与纵向滚动，companion 区域最高 `min(46vh, 460px)` 可滚动。既有壁纸选择、保存、分享逻辑不变。挂载失败不影响原卡片。
- 新增定向单测 `focus-tiger/src/ui/digitalWallpapersWidgetAndWallpaperMount.test.js`（10 例）。
- 未新增文案切片、未新增 localStorage 键、未新增 `position: fixed`、未加原生 `title`。

## 验证

- Node v24.24.0 与 v20.20.2（含 TZ=UTC）：新挂载单测 + `DigitalWallpapersCardUI.test.js` + `deskInviteWallpapersSitPromptEdgeGuard.test.js` + `QuietWisdomWallpaperCardUI.test.js` + `AppleWidgetCardUI.test.js` + `renderQuietWisdomWallpaperPng.test.js` + `wallpaperRendererBridge.test.js` + `widgetSnapshotRendererBridge.test.js` + `socialShareK3.test.js`，96/96。

## 原始需求对照

需求原文：「把两张卡片在渲染层端到端接通并挂进既有 DigitalWallpapersCardUI.js」。源码与单测已接通；1440×900 实拍尚未做，桌面端 IPC（T151-K3a）尚未合入 develop，真实 macOS 设壁纸 / Widget 写入需合入后反向核对。
