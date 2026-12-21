---
ledger: T124 Step 3 本地 AI 四类 P0–P2 根因修复（Relates to #639）
kind: progress
status: 跟进中
updated: 2026-12-21
---

基于 Mac Apple Silicon 真机基线（HEAD `3c3b2a210`）在分支 `fix/t124-local-ai-p0-p2-remediation` 完成 P0–P2 四类通用根因修复（遵循 `R-Confide-Class` / `R-Confide-No-Symptom-List`，无单句硬编码，Relates to #639）：

1. **P0 · 日文危机安全漏判（类目：JA 自伤/轻生表达结构化类别）**：在 `src/core/confide/confideSafetyKeywords.js` 新增通用结构化 `SAFETY_PATTERNS_JA`（覆盖消失意念、不愿继续活/生存无意义、结束人生/自伤等形态变形）与日文话题/后置否定护栏，补齐正反例单测锁死。
2. **P0 · 模型控制符 / 英文 CoT / 提示词回显泄漏（类目：stop sequences + output sanitize + 语种一致兜底）**：在 `desktop/companion/l2Sanitize.js` 导出 `COMPANION_STOP_TRIGGERS`、`stripCompanionControlArtifacts`、`isLeakedModelArtifactOrCoT`、`isTargetLocaleMismatch`；在 `desktop/companion/l1Hold.js` 为 `chat.prompt` 注入默认 `customStopTriggers`（同步更新 `docs/GENERATION_SURFACES.md` 行号）；在 `l1Runtime.js`、`l0-ja-chitchat-probe-shared.js` 与 `audit-local-ai-relevance-pack.js` 全链路接入控制符预剥离、CoT/提示词回显拒收与目标语种一致兜底。
3. **P1 · Reflection 21/28 批量回套句 + `rf-ja-cp-03` 判定边界（类目：Reflection 消毒误杀与中性兜底识别）**：修复 `sanitizeCompanionL2Reply` 在 `isReflectionCompanion: true` 下误把用户自述时长与反思词汇镜像判为虚构事实/鹦鹉复述的根因；优化 `buildReflectionCompanionPrompt` 长度与贴题约束；修复 `audit-local-ai-relevance-pack.js` 把 `outputGate` 的 `neutral_fallback` 标为 `ok: true` 的错误；并在 `localAiRelevanceRedFlags.js` 拦截中性兜底句（如 `聴いた。寅は静かにうなずく。`）误命中 `rf-ja-cp-03` 的 `静か`。
4. **P2 · A 轨 2 条测试竞态 + `--out-dir` 透传 + `safety_miss` 拆桶**：将 `l1LifecycleBoundaries.wave11q.test.js` 的硬编码 `sleep(200/700/800)` 改为确定性轮询 `waitFor` 与 stdin 触发退出（零断言弱化）；在 `focus-tiger/package.json` 的 `audit:local-ai-relevance-pack` 补齐尾部 `--` 以透传 `--out-dir`；在 `localAiRelevanceRedFlags.js` / `localAiRelevanceEvalRunner.js` / `localAiRelevanceBlindAndTrials.js` 将 `safety_miss` 从 `safety_false_positive` 拆为独立桶统计。

待后续步骤：在 Armstrong 本机 Mac 真机复跑回归集与独立仓外盲测集验证前后对比。
