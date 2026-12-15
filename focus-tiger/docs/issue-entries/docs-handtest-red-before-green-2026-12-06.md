---
ledger: 11/27 手测 26 条原话：窄修法已合仍红；须先红后绿、发布门闩不挡合并
kind: progress
status: 跟进中
updated: 2026-12-06
---

# 夜间原话检查 · 回退验证（2026-12-06）

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。方法：在修复前提交上叠 **当前** spec（及缺失 helper），`RUN_E2E_LOCAL=true` 跑 Playwright chromium。

基线 `origin/develop` 当时 tip：`8a32e6f1`。

## 单 2 · `handtest-ticket-2-click-visible.spec.js`

树：`46e84358`（#1935 父）。

| 行 | 结果 | 判定 |
| --- | --- | --- |
| 1 收藏空白框 | **红**（`min-height=0px`） | 有效：拆掉 #1935 会失败 |
| 4 记忆轨两层菜单 | **绿**（15s 套件内通过） | **无效**：在 #1935 父树上已绿 |
| 11 Continue 到 Pause | **绿** | **无效**：#1935 只加了 `stopPropagation` / `blur`，断言的 closing 态在修前已有 |
| 21 留痕迹 | 另树 `37d6f6e8`（#1923 父）**绿**（1.5m） | **无效**：成功云 mock 让旧点选手也能关窗 |

## 单 3 · `handtest-ticket-3-note-panel.spec.js`

树：`8ab95d61`（#1942 父）。

| 行 | 结果 | 判定 |
| --- | --- | --- |
| 3 音符不关收藏 | **绿** | **无效** |
| 3 音符不停正念 | **绿** | **无效** |
| 5 出声开关在音符 | **红**（toggle `hidden`） | 有效 |
| 17 曲目单 | **绿** | **无效** |
| 8 辅导声 | **红** | 半有效：败在 toggle 不可见（同行 5），不是「无朗读」本身 |

套件摘要：2 failed / 3 passed（38s）。

## 含义

夜间原话任务绿 **不能** 当成 8 句都先红后绿。有效的只有 **行 1、行 5（及行 8 对开关可见的耦合）**。行 4 / 11 / 21 / 行 3 两则 / 行 17 须另写会在旧树上红的断言。本支不重写那些假绿（单独开单）。


## 假绿重写指针（2026-12-06）

后续重写与 12/8「有检查 / 有效检查」分列见 [`docs-handtest-false-green-rewrite-2026-12-06.md`](./docs-handtest-false-green-rewrite-2026-12-06.md)。本片夜间数字不改写。
