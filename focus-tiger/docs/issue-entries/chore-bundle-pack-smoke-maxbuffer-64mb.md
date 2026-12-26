---
ledger: bundle:pack 子进程 maxBuffer 提升至 64 MiB，避免 test:smoke 输出超过 1 MiB 触发 ENOBUFS
kind: progress
status: 跟进中
updated: 2026-12-26
---

# chore/bundle-pack-smoke-maxbuffer-64mb

状态：**跟进中**（未标已验）。基线 `origin/develop` `839f6e0d8799cebc915501ccbfbbf13c8c3e6a3f`。分支 `chore/bundle-pack-smoke-maxbuffer-64mb`。只改 `scripts/pack-bundle.mjs`、`scripts/pack-bundle.test.js`，并新增本过程记录片；未改产品代码、`package.json`、`ISSUE_LEDGER.md` 已有行。只出本地 bundle，未 push、未开 PR。

## 问题
- Node `spawnSync` 默认 `maxBuffer` 为 1 MiB。`npm run test:smoke` 输出已增长到约 2.1 MiB，代码改动包在 `bundle:pack` 的 smoke 门禁里会因 `ENOBUFS` 被误判失败，此前只能靠预加载 hack 绕过。

## 改动
- `scripts/pack-bundle.mjs` 新增导出常量 `DEFAULT_MAX_BUFFER_BYTES = 64 * 1024 * 1024`（64 MiB）。
- 三处 `spawnSync` 显式传入 `maxBuffer: DEFAULT_MAX_BUFFER_BYTES`：smoke 替身命令（`--smoke-cmd` / `BUNDLE_PACK_SMOKE_CMD`）、真实 `npm run test:smoke`、以及 `run()` 辅助函数（git 等子命令，`bundle:verify` 也经此调用）。
- 输出摘要、退出码判定、`.gate.json` 字段与 smoke 取值（`pass` / `skipped-docs-only`）保持不变；门禁未弱化。

## 回归单测（`scripts/pack-bundle.test.js`）
- `DEFAULT_MAX_BUFFER_BYTES >= 64 MiB`。
- `pack-bundle.mjs` 中每个 `spawnSync(` 调用都带 `maxBuffer: DEFAULT_MAX_BUFFER_BYTES`。
- 代码改动包使用输出约 2.2 MiB stdout 的通过型 smoke 替身命令：打包 exit 0、无 `ENOBUFS`、回执 `smoke: "pass"`、`.bundle` 写出。

## 验证
- `node --test scripts/pack-bundle.test.js`：Node 24 与 Node 20 结果见回报。
- 原生 `npm run bundle:pack -- --base origin/develop --max-idle-branches 10`（无预加载 hack）结果见回报。本分支只改脚本与文档，按既有规则 smoke 记为 `skipped-docs-only`；另以直接调用 `runSmokeGate` 原生运行真实 `npm run test:smoke` 验证不再 `ENOBUFS`。

## 状态
待 CI 与人工确认；未标已验。
