---
ledger: T124 · 盲测评分脚本通用补齐（Reflection grounding 提取 note/answers 内容词 + 盲测聚合 dataSource/route 计数）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/t124-reflection-grounding-and-blind-agg · Relates to #639

基线：`origin/develop` `d31dc5d94`。不改 `ISSUE_LEDGER.md` 已有行。只做通用修补，未读取任何仓外盲测文件，未针对任何样本硬编码。不能标已验，待 Armstrong / Mac 侧复跑确认。

## 根因
- `localAiRelevanceRedFlags.js` 的 `hasTopicalGrounding()` 注释提到 note tokens，实际只取 `topicKeywords`、`durationMinutes` 与 `mood`，没有从 `reflectionContext.note` 或 `reflectionAnswers`（notice / emotion / nextFocus）提取内容词。没有手填 `topicKeywords` 的 Reflection 只能靠时长数字或 mood 原文命中，容易被误判为 `reflection_missing_context_grounding`。
- 盲测聚合 `summary.json` / `report.md` 没有 `dataSource` / `route` 计数，无法从聚合结果判断 Reflection 是否落到 `corpus_fallback`。

## 改法
- Reflection 场景下通用提取内容词：英文小写分词（≥3 字符，过滤停用词与 session/minutes/today/felt/sitting 等泛词），按整词匹配（允许复数 s/es），避免 `sit` 误命中套话里的 `sitting`；日文取连续汉字 ≥2、片假名 ≥2、拉丁词 ≥3，过滤 今日/時間/気持/こと 等中性泛词，单字汉字与平假名词不提取。
- 原有 `topicKeywords` / 时长 / mood 的子串匹配口径不变；`corpus_fallback` 与中性兜底句仍一律判缺 grounding。
- 盲测聚合新增 `aggregate.dataSourceCounts` / `aggregate.routeCounts`（全集）与 `routeSourceCounts`（overall + scene/lang 分组，按 trial run 计数），`report.md` 新增「2b」计数表。计数键只保留短枚举标签，其余归为 `other`，空值记 `unknown`，不输出任何原句或回复正文。

## 验证
- `node --test desktop/companion/*.test.js`
- `npm run check:bundle-prepush`
- `npm run lint:confide-original-utterance`
