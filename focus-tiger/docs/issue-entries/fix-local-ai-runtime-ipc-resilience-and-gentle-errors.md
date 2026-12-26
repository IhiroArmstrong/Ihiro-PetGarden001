---
ledger: Local AI 运行时与 IPC 边界韧性加固
kind: progress
status: 跟进中
updated: 2026-12-26
---

# Local AI 运行时与 IPC 边界韧性加固（fix/local-ai-runtime-ipc-resilience-and-gentle-errors）

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `e5e83e7d6bbbea2e4c239bab0dea7e2520fd9b46`。审计 `focus-tiger/desktop/companion/` 下 `l1Runtime.js`、`l1Child.js`、`l1Ipc.js`、`l1Status.js`、`l0DiskSpace.js`，只做最小加固，不改公开 IPC 通道名与契约。未标已验。

## 发现的真实漏点与修复

1. `l1Runtime.js` `dispose()`：先 `kill()` 再把 `this.child = null`，随后 `close` 回调因 `this.child === child` 不成立而跳过 `_settleAfterChildGone()`，挂起中的 `unload()`（无超时）永久不 settle。修复：dispose 末尾主动调用 `_settleAfterChildGone()`。
2. `dispose()` 只发 SIGTERM，忽略 SIGTERM 的子进程会带着模型常驻。修复：2 秒宽限后若仍未退出则 `SIGKILL`，定时器 `unref()`。
3. 子进程 stdin 已关闭但仍存活时，`_write` 抛 `companion_child_unavailable`：`unload()` 的 waiter 已登记且无超时 → 永久挂起并 reject；`generate()` / `classifyReadTool()` 直接 reject 到 IPC。修复：捕获写失败，移除对应 waiter，以受控结果 settle（unload 返回快照；generate / classify 走 `generate_error` / `classify_error` + `companion_child_unavailable`；observe cliché / product-knowledge / crisis 写入失败返回对应 error 事件；shadow classify 捕获后清掉 waiter）。
4. 渲染层可见的 `snapshot().error`（`desktop:companion-status` 推送与 `desktop:companion-status` 查询）原样透传子进程 `err.message`，实测出现 `ENOENT: ... open '/Users/.../x.gguf'`。`classifyReadTool` 的 `reason`、semantic shadow / product-knowledge / crisis 的 `reason`、generate 失败 `reason` 同样可能透传原文。修复：新增 `toCompanionPublicErrorCode()`，仅放行短 snake_case 产品码（如 `native_llama_unavailable`、`companion_child_exited`），其余收敛为 `companion_error` / `embed_unavailable` / `embed_failed`。`l1Status.js` reducer 保持原契约（既有单测锁定 `42` / `[object Object]` 字符串化），只在对外 snapshot 边界收敛。
5. `l0DiskSpace.js`：显式传入 `null` 选项时 `computeRequiredDownloadBytes` / `probeAvailableDiskBytes` / `checkDownloadDiskSpace` / `assertDownloadDiskSpace` 抛 `TypeError`。修复：null / 非对象选项回落默认值。statfs 失败与不存在路径原本已温和降级（skipped ok），未改。

## 审计后无需改动

- `l1Child.js`：stdout/stdin `error` 已吞 EPIPE；父进程关闭 stdin 后子进程自行退出（实测无孤儿）；错误文本由父进程出口统一收敛。
- `l1Ipc.js`：通道名不变，返回值来自 runtime，出口收敛后不再携带原始错误。
- `l1Status.js`：未知 phase 已忽略，契约被既有测试锁定，不改。

## 变更文件

- `focus-tiger/desktop/companion/l1Runtime.js`
- `focus-tiger/desktop/companion/l0DiskSpace.js`
- `focus-tiger/desktop/companion/localAiRuntimeIpcResilience.test.js`（新增，10 条）
- `focus-tiger/docs/issue-entries/fix-local-ai-runtime-ipc-resilience-and-gentle-errors.md`

## 验证记录

- `node --test desktop/companion/*.test.js`：Node v24.24.0 756/756；Node v20.20.2 756/756。
- 未跑 Playwright。
