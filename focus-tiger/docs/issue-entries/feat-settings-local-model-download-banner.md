---
ledger: 首包任务包：把 LocalModelDownloadStatusBanner 挂进设置页（Privacy 说明页的本机 AI 分区），让 Mac 用户在设置里看到 4.22 GB Gemma 本地模型的磁盘体检、下载进度、暂停 / 断点续传与就绪状态；打开设置绝不静默开始下载
kind: progress
status: 待合入
updated: 2026-12-26
---

# 设置页挂载本地模型下载状态横幅（2026-12-26，Asia/Shanghai）

分支 `feat/settings-local-model-download-banner`，堆叠基线 `feat/settings-local-backup-visibility-and-ype-cleanup` @ `27110ae0302637f1ad2ae31e98afa75ef2ece089`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`#2596` 交付了独立内联横幅 `LocalModelDownloadStatusBanner`，`#2603`（包 1B）把它挂进了 Confide 倾诉面板，并注明「设置页挂载本轮不做，留给设置包合入之后」。本刀补上设置页挂载。

## 挂载位置

- 偏好设置目录目前没有单独的「Local AI」分区。设置里讲本机 AI 的界面是 Privacy 说明页（`OnboardingHintsUI.js` 的 privacy sheet，可从「?」用途卡 → Privacy，或从 Preferences → How Yin may speak → Privacy 打开）。
- 横幅插槽放在 Privacy 说明页正文里，紧跟第 1 节「1. How AI inference handles your input」（标题 `#ai`）的说明段之后。
- 没有新增菜单行，没有改 `preferencesCenterCatalog.js` 与 `MENU_CHROME_CENSUS.md`。

## 改动

- 新增 `src/ui/settingsLocalModelDownloadBanner.js`：`createSettingsLocalModelDownloadBannerHost({ body, getBridge, getLocale })`。
  - 默认桥接取生产路径 `getDesktopCompanionBridge()`（`window.desktopShell.companion`），不接 DEV 钩子。
  - `open()`：仅当桥接带 `getDownloadStatus` 或 `onDownloadStatus` 时创建插槽并挂载横幅。只读状态、订阅推送，不调用 `startDownload` / `resumeDownload` / 磁盘检查。重复调用不会重复挂载。
  - 与 Confide 不同：设置页显示全部状态，包括 `idle`（带用户主动点击的「开始下载」按钮）和 `ready`，方便在一处查看和管理模型。开始 / 暂停 / 继续 / 重试只在点击横幅按钮时转发到桥接。
  - `close()`：销毁横幅（退订 `onDownloadStatus`、移除按钮监听）、清空并隐藏插槽；可重复调用。
  - `refreshLocale()`：语言切换时同步横幅文案。
  - `dispose()`：销毁并移除插槽，之后不再挂载。
  - 无桌面桥接（Web）或桥接没有下载接口：不挂载、不建插槽、无报错。
- `src/ui/OnboardingHintsUI.js`：
  - `_ensurePrivacySheet()` 建好正文后创建 host。
  - `_openPrivacySheetStandalone()` 与 `_openPrivacySheetFromPurpose()` 显示后调用 `open()`。
  - `_closePrivacySheetToPurpose()` 与 `_hidePrivacySheet()` 调用 `close()`（`_dismissPrivacyAndPurpose` 与 `_showPurposeCard` 都经过 `_hidePrivacySheet`）。
  - `_refreshPrivacySheetCopy()` 调用 `refreshLocale()`。
  - `dispose()` 调用 `dispose()`。
- 文案全部复用横幅自带的 `localModelDownloadCopy.js`（EN / ZH / JA）。未改 `en.json` / `zh.json` / `ja.json` / `localeSliceModules.js`，未碰 `ConfideToYinUI.js`、`companionEntitlement.js`、`companionMainEntitlementGate.js`。
- 新增定向单测 `src/ui/settingsLocalModelDownloadBanner.test.js`（20 项）。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/settingsLocalModelDownloadBanner.js` | 新增 |
| `focus-tiger/src/ui/settingsLocalModelDownloadBanner.test.js` | 新增 |
| `focus-tiger/src/ui/OnboardingHintsUI.js` | 修改（+12 行接线） |
| `focus-tiger/docs/issue-entries/feat-settings-local-model-download-banner.md` | 新增 |
