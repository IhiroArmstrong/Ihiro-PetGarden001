---
ledger: Confide 中文 presence_recent 芯片路由正则补齐
kind: fix
status: 跟进中
updated: 2026-12-28
---

# fix/confide-zh-presence-recent-chip-routing

基线：`origin/develop` `ae93542f3`（`#2850` 已合入 JA 事实问句路由）。补齐 ZH 芯片 `presence_recent` 路由缺口。

## 问题

中文芯片 `presence_recent` 的填入句 `最近我的情绪看起来怎样？` 分类为 `fallback`，但 `TREND_QUESTION_RES` 只覆盖带「两周」的 `最近两周我的情绪看起来怎样`，以及「怎么样」写法，因此不执行只读事实工具。

| 芯片 | ZH 填入句 | 修复前 | 修复后 |
| --- | --- | --- | --- |
| `presence_recent` | 最近我的情绪看起来怎样？ | 无工具 | `query_presence_trend`（trend） |

说明：`presence_recent` 与 `presence_trend` 共用只读工具 `query_presence_trend`，按事实 kind `trend` 区分窗口语义；EN / JA 的 `presence_recent` 已走同一工具。

## 改动

- `src/core/confide/confidePresenceFacts.js`：`TREND_QUESTION_RES` 增补「最近（我的）情绪/心情看起来怎样/怎么样/如何」及「我最近的情绪看起来怎样」类问句。
- 新增 `src/core/confide/confideZhPresenceRecentRouting.test.js`：ZH 芯片填入句、常见变体、EN/JA/ZH 其他芯片不回归、普通 ZH 闲聊不误入、ZH 危机句仍走 `safety_redirect` 且不命中只读工具。

未改冻结 `zh.json` / `ja.json` / `en.json`、`l1Hold.js`、`GENERATION_SURFACES.md`、危机分类器、`localeSliceModules.js`。危机判定仍在分类阶段优先，事实工具仅在 `fallback` 路由上匹配。

未标已验，待人工确认。
