---
ledger: T151-K1b + T151-K2b Apple 小组件与 Quiet Wisdom 壁纸渲染端桥接
kind: progress
status: 待合入
updated: 2026-12-29
---

# T151-K1b + T151-K2b 渲染端快照组装与可选链安全桥接（2026-12-29，Asia/Shanghai）

分支 `feat/t151-widget-and-wallpaper-renderer-bridge`，基线 `origin/develop` @ `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。纯新增文件，未接入主进程或页面启动流程。未标已验。

## 内容

- `focus-tiger/src/core/appleWidget/widgetSnapshotRendererBridge.js`：按 #2889 组装仅含 `lastPracticeTitle`、`lastPracticeAt`、`quote`、`dayPhase` 的快照。标题最多 60 个字符，句子最多 140 个字符；清洗控制字符，时间转为 UTC ISO。通过 `window.desktopShell?.writeWidgetSnapshot?.(payload)` 发送。
- `focus-tiger/src/core/quietWisdomWallpaper/wallpaperRendererBridge.js`：按 #2891 组装 `data` 及可选的 `filename`、`filenameHint`。校验 PNG 签名、数据块、CRC，上限 16 MiB；拒绝不安全文件名，并去除 PNG 文本等附加元数据。壁纸须由用户明确确认，并提供绘制在图上的文字以供安全检查。通过 `window.desktopShell?.applyQuietWisdomWallpaper?.(payload)` 发送。
- 两个模块都支持注入 `desktopShell` / `windowObj`。不读写存储，不新增存储键，不反向依赖 desktop 或 UI。
- 私密日记、未确认内容和额外字段不进入载荷。危机判断复用 `isInnerMirrorCrisis` 与 `isInnerMirrorCrisisRoute`；校验抛错或返回非布尔值时拦截。
- Web 环境或桌面方法缺失时返回 `unavailable`；无效载荷、拦截和 IPC 失败均返回结构化状态，不透出底层报错或本机路径。

## 后续接线（不在本刀）

桌面主进程、preload、打包白名单和 macOS 签名权限仍需后续接线。本次仅验证渲染端模块及其与已合入桌面契约的一致性。
