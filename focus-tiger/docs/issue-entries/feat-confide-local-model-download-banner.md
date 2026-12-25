---
ledger: 首包任务包 1B：把已合入的 LocalModelDownloadStatusBanner（#2596）挂进 Confide 倾诉面板；下载中 / 暂停 / 失败时显示内联横幅，未开始或已完成时不占位；打开 Confide 绝不静默开始 4.22 GB 下载
kind: progress
status: 待合入
updated: 2026-12-25
---

# Confide 挂载本地模型下载状态横幅（包 1B，2026-12-25，Asia/Shanghai）

分支 `feat/confide-local-model-download-banner`，基线 `origin/develop` @ `391963d6b77bb9d3ad96dbd0715185ed06db7dfe`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

`#2596` 交付了独立内联横幅 `LocalModelDownloadStatusBanner` 与桌面下载控制器 IPC（`getDownloadStatus` / `onDownloadStatus` / `startDownload` / `pauseDownload` / `resumeDownload`），但没有任何界面挂载它，用户在本机模型下载、暂停或失败时看不到进度与暂停 / 继续 / 重试入口。

## 改动

- `src/ui/ConfideToYinUI.js`
  - 在 Confide 正文中、桌面状态条 `statusWrap` 之后新增一个插槽 `div.confide-to-yin__local-model-banner-slot`（默认 `hidden`）。
  - `open()` 时 `_mountLocalModelDownloadBanner()`：仅当已绑定的 `window.desktopShell.companion` 桥接带有 `getDownloadStatus` 或 `onDownloadStatus` 时，才创建横幅并放进插槽。挂载只读取状态、订阅状态推送，不调用 `startDownload` / `resumeDownload` / `ensureReady`。
  - 显示规则 `confideLocalModelBannerShouldShow`：`checking_disk` / `downloading` / `paused` / `verifying` / `insufficient_space` / `error` 显示；`idle`（未开始）与 `ready`（已完成）时插槽 `hidden`，CSS 用 `display: none !important` 保证不占位（横幅自身样式是 `display: flex`，所以隐藏放在外层插槽上）。
  - 暂停 / 继续 / 重试只在用户点击横幅按钮时才转发到桥接；`idle` 状态的「开始下载」按钮因为插槽隐藏而不会出现。
  - `close()`、`destroy()`、`bindDesktopCompanion()` 重新绑定时调用 `_teardownLocalModelDownloadBanner()`：销毁横幅（退订 `onDownloadStatus`、移除按钮监听）、清空插槽并隐藏。用 epoch 计数忽略关闭之后才返回的状态读取或推送，避免关闭后插槽被重新显示。重新打开时只挂载一份。
  - 语言切换沿用已有 `onLocaleChange` → `_applyCopy()`，同步调用横幅 `setLocale(getLocale())`。
  - Web 端没有桌面桥接，或桥接没有下载接口：不挂载，插槽保持隐藏，无报错。
- 文案全部复用横幅自带的 `localModelDownloadCopy.js`（EN / ZH / JA），没有新增文案，没有改 `en.json` / `zh.json` / `ja.json` / `localeSliceModules.js`。
- 新增定向单测 `src/ui/confideLocalModelDownloadBanner.test.js`（10 项）。

## 范围说明

- 设置页挂载本轮不做，留给设置包合入之后。
- 未改 `main.js`：Confide 已在启动时通过 `bindDesktopCompanion(getDesktopCompanionBridge())` 拿到同一个桥接对象，下载接口就在该对象上。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/ConfideToYinUI.js` | 修改 |
| `focus-tiger/src/ui/confideLocalModelDownloadBanner.test.js` | 新增 |
| `focus-tiger/docs/issue-entries/feat-confide-local-model-download-banner.md` | 新增 |
