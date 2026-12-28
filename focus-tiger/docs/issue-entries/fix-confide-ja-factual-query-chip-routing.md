---
ledger: Confide 日文事实问句 4 枚芯片路由正则补齐
kind: fix
status: 跟进中
updated: 2026-12-28
---

# fix/confide-ja-factual-query-chip-routing

基线：`origin/develop` `7457918f6`。补齐 T135-K3 发现的 JA 事实问句芯片路由缺口。

## 问题

JA 界面下，Confide 4 枚事实问句芯片的日文填入句分类为 `fallback`，但练习 / 情绪事实正则只有 EN / ZH，导致落入 fallback 而不执行只读查询工具：

| 芯片 | JA 填入句 | 修复前 | 修复后 |
| --- | --- | --- | --- |
| `practice_duration` | どれくらい坐りましたか？ | 无工具 | `query_practice_duration`（duration） |
| `presence_trend` | この2週間、気分はどうでしたか？ | 无工具 | `query_presence_trend`（trend） |
| `practice_compare` | 以前より長く坐っていますか？ | 无工具 | `query_practice_duration`（compare_volume） |
| `presence_recent` | 最近、気分はどうでしたか？ | 无工具 | `query_presence_trend`（trend） |

说明：工具注册表只有 `query_practice_duration` / `query_presence_trend` 两个只读事实工具；`practice_compare` 与 `presence_recent` 在 EN / ZH 下同样分别复用这两个工具（以事实 kind 区分），本刀与 EN / ZH 行为保持一致。

## 改动

- `src/core/confide/confidePracticeFacts.js`：`DURATION_RES` 增补 JA 时长问句（どれくらい / どのくらい / どれほど + 坐/座）；`COMPARE_VOLUME_RES` 增补「以前より長く坐っていますか」类比较问句。
- `src/core/confide/confidePresenceFacts.js`：`TREND_QUESTION_RES` 增补「この2週間、気分はどうでしたか」「最近、気分はどうでしたか」两类 JA 情绪回顾问句。
- 新增 `src/core/confide/confideJaFactualQueryRouting.test.js`：4 枚 JA 芯片、常见写法变体、EN/ZH 不回归、普通 JA 闲聊不误入、JA 危机句仍走 `safety_redirect` 且不命中只读工具、非 fallback 路由不执行工具。

未改冻结 `ja.json` / `en.json` / `zh.json`、`l1Hold.js`、`GENERATION_SURFACES.md`、危机分类器、`confideVerbalHintChips.js`、`confidePracticeBridge.js`、`ConfideToYinUI.js`。危机判定仍在分类阶段优先，事实工具仅在 `fallback` 路由上匹配。

未标已验，待人工确认。
