---
ledger: 桌面深链分发、IPC 守卫与托盘/语言策略边界韧性加固
kind: progress
status: 跟进中
updated: 2026-12-26
---

# 桌面深链分发、IPC 守卫与托盘/语言策略边界韧性加固（fix/desktop-deeplink-ipc-and-tray-policy-resilience）

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `e5e83e7d6bbbea2e4c239bab0dea7e2520fd9b46`。审计 `focus-tiger/desktop/` 下 `practiceDeepLinkDispatch.js`、`checkoutReturnDelivery.js`、`ipcGuard.js`、`trayPolicy.js`、`productLocalePolicy.js`，只做最小加固，不改公开导出与既有契约。未标已验。

## 发现的真实漏点与修复

1. `trayPolicy.js` `resolveTrayIconPath(opts)`：注释约定「文件缺失时返回 null，调用方可优雅降级」，但 `opts` 缺省 / `undefined` / `null` / 非对象，或 `desktopDir` 缺失 / 非字符串时会抛 `TypeError`（读取 `existsSync` 或 `path.join` 参数类型错误）；选项 getter 抛错时同样向外抛。修复：整体包进 `try`，`opts` 非对象或 `desktopDir` 非字符串时返回 `null`，getter 抛错也收敛为 `null`。合法入参下 packaged / dev 路径与既有返回值完全不变。

## 审计后无需改动

- `practiceDeepLinkDispatch.js` `classifyDesktopDeepLink`：非字符串、空串、非法协议、相似 host、反斜杠、畸形百分号编码、原始控制字符 / NUL（WHATWG 解析前已剔除）、`__proto__` / `constructor`、超长 URL 均不抛错；分类纯函数、可重复，重放结果一致。`desktopPracticeLoadUrl` 未被 `main.js` 调用，仅测试使用。
- `checkoutReturnDelivery.js` `planDesktopCheckoutReturn`：未就绪 / 加载中 / about:blank / file 页面走一次 load，已展示页面走 in-page；两种模式都保留结账 query 并补 `product=1`；控制字符被百分号编码；重复调用结果一致。
- `ipcGuard.js`：`isDesktopCheckoutReturnUrl` / `desktopCheckoutReturnSearch` / `isAllowedExternalUrl` / `isAllowedCloudApiPath` / `stableCloudErrorDetail` 对非字符串、畸形 URL、路径穿越（含多重编码）、控制字符均 fail-closed 且不抛错。senderFrame / origin 校验在 `desktop/main.js`，不在本刀范围。
- `productLocalePolicy.js`：仅再导出 `trayPolicy.js`，`normalizeProductLocale` / `resolveTrayMenuLocale` / prefs 读写对 null、非字符串、大小写、地区后缀、空白、`__proto__` 均温和回落。
- 既有契约锁定、按约定不改的显式 `null` 入参：`planDesktopCheckoutReturn(null)`、`desktopPracticeLoadUrl(s, null)`、`resolveTrayMenuLocale(null)`、`shouldQuitOnWindowClose(null)` 仍抛 `TypeError`，`ipcGuardCheckoutDeepLinkLocaleTrayEdgeGuard.test.js` 明确把它们记为「caller contract 之外」并断言抛错；`main.js` 调用处均传入对象，不会触发。
- 带抛错 `toString` / `Symbol.toPrimitive` 的对象或 null 原型对象会让部分 `String()` 调用抛错，但 Electron IPC 走结构化克隆，无法传入函数或 null 原型（克隆后为普通对象），深链 URL 也总是字符串，故不视为真实漏点。
- 窗口未就绪 / 已销毁时的 pending 排队与重放、`webContents.send` 抛错，位于 `desktop/main.js`，本刀禁碰，未改。

## 变更文件

- `focus-tiger/desktop/trayPolicy.js`
- `focus-tiger/desktop/desktopDeeplinkIpcAndTrayResilience.test.js`（新增，24 条）
- `focus-tiger/docs/issue-entries/fix-desktop-deeplink-ipc-and-tray-policy-resilience.md`

## 验证记录

- `node --test desktop/*.test.js`：Node v24.24.0 371/371。
- Node v20.20.2：19 个兼容文件 328/328（另 3 个文件 `desktopHardeningTrayAndFaultTolerance.test.js`、`desktopUpdaterIpcSpeechPersistenceBoundaries.test.js`、`updaterAndDeepLinkEdgeGuard.test.js` 使用 Node 24 专有的 `node:module` `registerHooks`，仅在 Node 24 跑，均通过）。
- 新增 `desktopDeeplinkIpcAndTrayResilience.test.js`：Node 24 与 Node 20 均 24/24。
- 未跑 Playwright。
