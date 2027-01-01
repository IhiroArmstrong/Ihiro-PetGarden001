# T124 · Local AI 贴合度评测、安全边界与反思锚定修复 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-21` – `2026-12-30`，共 8 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t124-local-ai-relevance-and-grounding.md`
> **关联 Epic**：`Relates to #641（Local AI 陪伴）`

---

## 1. 目标

针对 Thought Drop 与反思陪伴的答非所问、JA 危机漏判、思维链/控制符泄漏及泛泛点头句问题，建立评测样本包与机制级提示词/路由修复。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `8a76b025c`（2026-12-30）：fix(local-ai): T124 Reflection grounding and on-topic anti-cliche prompt anchoring (#2966)
- `ac8afe6c8`（2026-12-23）：feat(confide): T124 Step 1 non-Local-AI relevance eval, safety & dosage boundaries (#2570)
- `437fd4522`（2026-12-22）：Merge pull request #2408 from IhiroArmstrong/fix/t124-reflection-grounding-and-blind-agg
- `6a54a7eda`（2026-12-22）：fix(t124): ground reflections on note/answers content and add blind aggregate dataSource/route counts
- `d31dc5d94`（2026-12-22）：Merge pull request #2404 from IhiroArmstrong/fix/t124-qwen3-prompt-family-inference
- `e73770ec3`（2026-12-22）：Merge pull request #2400 from IhiroArmstrong/fix/t124-local-ai-p0-p2-remediation
- `672c64bdc`（2026-12-21）：fix(local-ai): T124 Step 3 P0-P2 remediation (JA crisis, CoT/control leak, reflection grounding, eval/wave11q)
- `2243588c0`（2026-12-21）：feat(local-ai): add T124 relevance eval pack with A/B dual-track, trials pass^k and blind-file aggregate mode (#2397)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/companion/confidePassiveDespairAndEnDosageBoundary.test.js`
- `focus-tiger/desktop/companion/l1Runtime.js`
- `focus-tiger/desktop/companion/l2MedicationDosageBoundary.js`
- `focus-tiger/desktop/companion/l2Persona.js`
- `focus-tiger/desktop/companion/l2Sanitize.js`
- `focus-tiger/desktop/companion/localAiRelevanceBlindAndTrials.js`
- `focus-tiger/desktop/companion/localAiRelevanceCorpusEval.js`
- `focus-tiger/desktop/companion/localAiRelevanceCorpusEval.test.js`
- `focus-tiger/desktop/companion/localAiRelevanceEvalPack.test.js`
- `focus-tiger/desktop/companion/localAiRelevanceEvalRunner.js`
- `focus-tiger/desktop/companion/localAiRelevanceRedFlags.js`
- `focus-tiger/desktop/companion/t124ReflectionGroundingAntiCliche.test.js`
- `focus-tiger/desktop/scripts/audit-local-ai-relevance-pack.js`
- `focus-tiger/docs/GENERATION_SURFACES.md`
- `focus-tiger/docs/issue-entries/fix-t124-reflection-grounding-and-anti-cliche.md`
- `focus-tiger/docs/issue-entries/fix-t124-reflection-grounding-and-blind-agg.md`
- `focus-tiger/package.json`
- `focus-tiger/src/core/confide/confideFactFirstSpeak.js`
- `focus-tiger/src/core/confide/confideMedicationDosageBoundary.js`
- `focus-tiger/src/core/confide/confideSafetyKeywords.js`

### 既有仓库配套记录
- `focus-tiger/docs/task-entries/t124-local-ai-relevance-eval.md`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
