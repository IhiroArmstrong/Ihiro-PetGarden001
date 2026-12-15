---
ledger: pre-push e2e:changed 合入后须观测映射命中与假绿
kind: progress
status: 跟进中
updated: 2026-12-12
---

## 背景

- **#2057**（`chore(husky): pre-push e2e:changed with smoke-aligned grep`）已 **2026-12-12** 合入 `develop`。
- 默认 `FT_PRE_PUSH_E2E_MODE=changed`：按 push 文件映射 **1 条** `test:e2e:changed` + smoke grep；映射不明则回退 `test:e2e:smoke`。
- **#2058**（付款契约间歇红）仅取证 issue，未改用例；与本观察项第 3 条联动。

## 预定复核日（PO 2026-12-12）

**2026-12-26**（合入后约两周；与账本里其它「10–12 日后再看」口径对齐）。

到时在任意会话发口令：**「核对 #2057 pre-push 观察」** 或 **「核对问题清单」**（会读本文件）。

## 复核清单（三项 · 须写结论再关单）

### 1. 映射命中率

在 **2026-12-12 → 复核日** 之间本机 `git push` 时，从终端 stderr 统计（pre-push 走 `log.error`）：

| 信号 | 日志片段（近似） |
|------|------------------|
| **命中 changed** | `pre-push: mapped push → e2e/….spec.js (test:e2e:changed + chromium + smoke grep)…` |
| **回退全量 smoke** | `映射不明确，改跑全量` 和/或 `pre-push: running required browser smoke (test:e2e:smoke)…` |
| **空文件列表回退** | `未能收集到 push 文件，按全量处理` |

**判据：** 若回退次数 **明显多于** 命中（PO 建议：回退占多数），**补** [`map-push-files-to-e2e-spec.js`](../scripts/map-push-files-to-e2e-spec.js) 路由表，**不要**先调钩子时序。映射 SSOT：`PUSH_E2E_SPEC_ROUTES`。

### 2. pre-push 绿、CI 红（假绿）

统计同期：**本地 pre-push 通过** 但 **同一 push 的 GitHub `test:pr-smoke` / Required checks 仍红** 的次数。

**判据：** 超过 **每 10 次 push 1 次** → 收紧映射（减少「只跑子集」覆盖面）**或** 临时设 `FT_PRE_PUSH_E2E_MODE=smoke`（全量 pre-push smoke）并在 PR 写明原因。

### 3. #2058 付款契约间歇红

查看 [issue #2058](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/2058) 与 CI 里 `payment-click-contract` 失败记录。

**判据：** #2057 端口清理（`ensureE2ePreviewPortFree` / 只杀名字匹配进程）上线后 **不再复现** → 关 #2058（注明观察窗）。仍间歇出现 → 再决定取证跟进或 Brief，**仍不**在无证据时改契约用例。

## 参考（合入说明，无需每轮重读）

- PR **#2057**：进程清理范围有单测；文档写清 **~14s**（映射路径）与 **~3.2min**（全量 smoke）量级预期。
- 等待分类表（push 慢 / Agent 转圈 / 收尾命令链）见 PO 2026-12-12 会话摘要；**本条只负责 pre-push 映射观测**。

## 完成标准

本旁路 `status` 改为 **已解决** 当且仅当：**2026-12-26 复核三项均有书面结论**（可贴在 issue #2058 或 governance PR），且无需立刻开跟进 PR；若开映射补全 PR，在本文件追加链接即可，总表一行不改。