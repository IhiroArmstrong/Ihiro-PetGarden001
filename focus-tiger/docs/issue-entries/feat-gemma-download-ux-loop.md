# feat/gemma-download-ux-loop — 4.22 GB 本地 Gemma 模型开箱下载最小体验闭环

- **日期**：2026-12-25 (UTC+8)
- **分支**：`feat/gemma-download-ux-loop`
- **基线**：`origin/develop @ 39190f77ae400342bcfdb4ae2f739be63b6ba942`
- **PO 拍板**：Armstrong 2026-12-25 18:12 确认 Local AI Operating 阶段一首包前止血（维持默认 Gemma-4-E4B 4.22 GB 不变，不改模型选型）。

## 改动摘要

1. **下载前磁盘空间体检（`desktop/companion/l0DiskSpace.js` + `l0Download.js`）**
   - 默认要求剩余模型字节 + 约 1.28 GB 安全余量（Gemma-4-E4B 首次下载共需 5.50 GB）；续传时自动扣除已有 `.part` 字节。
   - 空间不足时在发起网络请求前拦截，返回结构化 `state: 'insufficient_space'` / `code: 'INSUFFICIENT_DISK_SPACE'` 与 `requiredBytes` / `availableBytes`；下载中途若遇 `ENOSPC` 同样收敛为温和结构化状态，不暴露底层堆栈。
2. **下载进度快照与暂停/断点续传控制器（`desktop/companion/l0DownloadController.js` + `l0Download.js` + `l1Ipc.js` + `desktop/preload.js`）**
   - 归一化 8 态快照：`idle | checking_disk | downloading | paused | verifying | ready | insufficient_space | error`，包含 `downloadedBytes`、`totalBytes`、`percent`、`canPause`、`canResume`、`canRetry`、`nonBlockingFallbackActive`。
   - 支持 `AbortSignal` 暂停并保留 `.part` 与 `.meta.json`；恢复时通过 `Range: bytes=<offset>-`（206 续传、200 安全重下）无损续传。
   - 通过现有 L0 companion IPC/preload 暴露 `desktop:companion-download-{status,check-disk,start,pause,resume}` 与 `onDownloadStatus`，不改 `l1Runtime.js`。
3. **无冲突独立状态横幅与固定库不阻断兜底（`src/ui/LocalModelDownloadStatusBanner.js` + `src/ui/localModelDownloadCopy.js`）**
   - 嵌入式内联横幅（无 `position: fixed`、无 `z-index`、不触碰 `ConfideToYinUI.js` 与 `localeSliceModules.js`），内置 EN/ZH/JA 三语温和文案、进度条、暂停/继续/重试按钮及「下载完成前专注/回顾/固定回应正常可用」提示。
4. **定向单测**
   - `desktop/companion/l0DownloadUxLoop.test.js`
   - `src/ui/LocalModelDownloadStatusBanner.test.js`
