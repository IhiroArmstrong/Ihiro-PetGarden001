---
ledger: "#32-K2b 只读空闲时长读取模块"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #32-K2b 只读空闲时长读取模块（2026-12-29，Asia/Shanghai）

分支 `feat/32-k2b-idle-time-reader`，基线 `origin/develop` @ `502e4abc8f1f1ce96944c36641b6abeb3f2bb8b9`。纯新增；未接入主进程，未推送，未开 PR，未标已验。

## 内容与接口

- `focus-tiger/desktop/idleTime/idleTimeReader.js`：ESM，无模块导入。提供 `readIdleTime(powerMonitor)` 和 `createIdleTimeReader({ powerMonitor }).read()`，只调用注入对象的 `getSystemIdleTime()`。
- 成功返回 `{ ok: true, idleSeconds }`。任何有限的非负数字（含 0）均有效。
- 失败返回 `{ ok: false, idleSeconds: null, reason }`。`reason` 仅为固定代码：`unavailable`（缺少读取方法）、`read-failed`（调用或读取属性抛错）、`invalid-value`（非数字、负数、NaN、Infinity）。不返回底层错误消息或堆栈。
- 只读、按需读取，不监听输入、不检查应用界面、不定时轮询、不读写存储。

## 后续接线

- 主进程 IPC 留给后续接线。本模块目前不从 `desktop/main.js` 或 `desktop/preload.js` 加载。
- `desktop/packFilesAllowlist.test.js` 只要求从主进程入口可达的模块位于打包白名单中。后续接线时需将 `idleTime/idleTimeReader.js` 加入 `desktop/package.json` 的 `build.files`。本刀未改该白名单。

## 原始需求对照

需求原文：「#32-K2b（只读空闲时长读取模块，不改 `desktop/main.js`）」。本刀仅完成读取模块与单测；主进程接线与 macOS 真机验证尚未进行，合入后仍需反向核对。
