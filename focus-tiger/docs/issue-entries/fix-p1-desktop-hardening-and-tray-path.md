---
ledger: 桌面壳加固 · 托盘图标打包路径 + 主进程/子进程容错 + IPC 错误码化与白名单收紧（P1-2 / P1-4 / P2-5~13）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p1-desktop-hardening-and-tray-path · Electron 桌面壳加固（批次 B + C + D）

基线：origin/develop 98d1a9b76。分支 fix/p1-desktop-hardening-and-tray-path。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。不碰 desktop/package.json（mac.icon / extraResources）与 focus-tiger/src/main.js。

## 改动

| 项 | 文件 | 内容 |
|---|---|---|
| P1-2 | desktop/trayPolicy.js, desktop/main.js | 新增 `resolveTrayIconPath({ desktopDir, isPackaged, existsSync })`：打包态 `__dirname/dist/icons/pwa-192.png`（build.files 把 `../dist` 放到 `dist`，dist 过滤只排除 sprites/audio，icons 保留），开发态 `__dirname/../public/icons/pwa-192.png`；文件不存在或检查抛错返回 null，`trayIconImage()` 退回空图，不崩溃。 |
| P1-4 | desktop/floatingMarker/floatingMarkerNative.js | 子进程补 `error` 监听（记录日志并清空 child）与 stdin `error` 吞掉；`spawn` 同步抛错也包 try/catch。 |
| P2-5 | desktop/main.js | 补 `process.on('uncaughtException')` / `process.on('unhandledRejection')`，只写简短日志，不弹技术错误框。 |
| P2-9 | desktop/main.js | `will-redirect` 复用 `will-navigate` 的同源/外链校验（同一 `guardNavigation`）。 |
| P2-10 | desktop/main.js | 自定义协议 `decodeURIComponent` 包 try/catch，畸形百分号编码返回 400。 |
| P2-6/7 | desktop/voiceInput/speechProvider.js, desktop/systemTts/ttsProvider.js | `userMessage` 不再拼接底层 `detail`/stderr：引擎启动失败、helper 崩溃、未知错误均返回固定产品文案；detail 仍保留在诊断字段。 |
| cloud-post | desktop/main.js, desktop/ipcGuard.js | 失败 `detail` 改为稳定码：保留服务端 snake_case 业务码（如 `wrong_passphrase`，渲染层 Email Journey 恢复流程按它分支），否则 `cloud_http_error`；网络异常固定 `cloud_network_error`（原文只写 console.warn）。字段名与 `status`/`body` 契约不变。 |
| P2-11 | desktop/guidedMeditation/guidedMeditationIpc.js | 下载前校验 URL：仅 `https:` + 主机 `media.twinsology.com`（= `GUIDED_MEDITATION_MEDIA_HOST`，目录 overlay 也限定该 origin），拒绝凭据与非 443 端口，否则返回 `guided_meditation_url_blocked`；catch 里只透出 snake_case 稳定码，其余归一为 `guided_meditation_fetch_failed` / `guided_meditation_remove_failed`。 |
| updater | desktop/updater/updaterRuntime.js | 失败快照 `error` 固定 `update_failed`，原始异常只写 console.warn。 |
| P2-12 | desktop/ipcGuard.js, desktop/main.js | `isAllowedExternalUrl(url, { allowLocalHttp })` 默认不允许 `http://127.0.0.1` / `http://localhost`；main.js 仅在 `!app.isPackaged` 时传 `allowLocalHttp: true`（3 处调用：window open、导航/重定向、open-external IPC）。 |
| P2-13 | desktop/voiceInput/macosSpeechNative.js | `startMacosSpeechTranscribe` 与 `startMacosSpeechSpeak` 的 `spawn` 包 try/catch，同步抛错返回 `child: null` 与已 settle 的失败结果（`helper_crashed`）。 |

## 测试

- 新增 desktop/desktopHardeningTrayAndFaultTolerance.test.js（18 条）。
- 同步更新：speechProvider.test.js（helper crash 断言改为 detail 不得出现在 userMessage）、ipcGuard.test.js 与 src/core/desktopPackaging.test.js（loopback http 默认拒绝、显式 allowLocalHttp 才放行）、guidedMeditationCachePathSafety.test.js（IPC 用例改用白名单域名，继续覆盖路径校验）。
- Linux 上 speechProvider.test.js 有 5 条失败，为基线既有（provider 在非 darwin 平台直接返回 platform_not_darwin），与本刀无关。
- 未跑浏览器 / Vite；模拟测试 ≠ 人工已验。
