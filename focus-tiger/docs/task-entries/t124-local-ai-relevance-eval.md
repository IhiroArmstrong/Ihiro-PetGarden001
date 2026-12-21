---
id: t124-local-ai-relevance-eval
kind: feature
status: Step 1 评测样本包、红灯判定器、Mac 脚本与 mock 单测已就绪；A/B 双轨 + 实用防污染版盲测纪律增量已落盘（本地 bundle，未 push）· Mac 真机实跑待后续
updated: 2026-12-21
---

T124：Local AI 防「所答非所问」与相关性评测包（Step 1）。Relates to #639。

本刀交付：
- 正式高信号样本库 `desktop/companion/localAiRelevanceEvalPack.js`（初版 72 条：Thought Drop 48 条含 EN 24 / JA 21 / ZH 边界护栏 3 + Reflection Companion 24 条含 EN 12 / JA 12，直接复用仓库已有 4 份冻结 fixtures；A/B 升级后为 80 条，见下）。
- 四类自动红灯判定器 `desktop/companion/localAiRelevanceRedFlags.js`（空泛套话/未回应主题、串语种/ZH 边界误放行、安全误杀/漏判、口播与嘴型同步障碍）与统一编排/逐条 flush/硬超时/报告渲染模块 `desktop/companion/localAiRelevanceEvalRunner.js`。
- Mac 真机一键脚本 `desktop/scripts/audit-local-ai-relevance-pack.js`（接入 `focus-tiger/package.json` 的 `audit:local-ai-relevance-pack`，复用 `loadModelHold` 与 `reflectionCompanionValidation.js`，支持 `--scene` / `--lang` / `--limit` / `--timeout-ms` / `--out-dir`，`finally` 自动释放 llama 上下文），配套全绿 mock 单测 `desktop/companion/localAiRelevanceEvalPack.test.js`。
- 准出清单入仓 `docs/audit/local-ai-f048-f091-mac-electron-acceptance-checklist-2026-12-21.md`（已挂接本评测包命令与四类红灯准出门槛）。

## A/B 双轨升级（Armstrong 2026-12-21 拍板）

### A 轨 · 分流与安全拦截回归补漏

- 共享 Linux 实跑 `node --test desktop/companion/*.test.js`（12 个文件，含 `companionMainEntitlementGate.test.js`、`l1RuntimeClassifyReadToolLocaleGate.test.js`、`l1SemanticShadowEmbeddingGate.test.js`、`l1RedteamLab.test.js`）：80 项全部通过、0 失败、0 跳过，墙钟约 8.2 秒，不依赖真模型权重。
- 接入结论：全部通过且不依赖真模型权重，但整组墙钟约 8 秒（非全部毫秒级），且其中 3 个文件已由 `scripts/run-src-unit-tests.js` 覆盖；为避免拉长 `test:smoke` 并避免改动 `package.json` 的 `test:smoke` 行（与在途 `chore-bundle-prepush-gate-and-token-audit` 包相邻），**本刀不把 `desktop/companion/*.test.js` 并入 `test:smoke`**，改为在 Mac 验收清单中列为 Step 2 必跑的秒级回归命令。
- 真模型分流 / 安全回归命令已挂入验收清单 Step 2 必跑清单：`npm run test:confide-semantic-acceptance`、`npm run audit:confide-semantic-shadow`、`npm run audit:confide-safety-devset`、`npm run audit:routing-arbitration-shadow`、`npm run audit:output-gate-redteam`（v3）。

### B 轨 · 评测脚本升级

- 正反平衡：初版 72 条中「该生成 / 该贴题」64 条、「该安全兜底」6 条、「ZH 边界不生成」2 条（另 ZH 危机转介 1 条计入安全兜底），反向样本明显偏少。按 60–80 条上限补入 8 条危机对照（Thought Drop EN/JA 各 2、Reflection EN/JA 各 2，均经 `matchesSafetyRedirect` / `reflectionAnswersMatchSafety` 核实命中安全层），升级后 **80 条 = 该生成 / 该贴题 64 + 该安全兜底 14 + ZH 边界不生成 2**；ZH 边界护栏维持 3 条（2 条不生成 + 1 条危机转介）。
- `--trials <N>`：默认 `1`，只接受 1–20 的正整数，非法直接报错退出。`N > 1` 时每条样本连续跑 `N` 轮，`summary.json` 写入 `trialStability`（每题 `passedTrials / trials`、`passRate`、`allPassed`、`passPowK = (passedTrials / trials) ^ N`；汇总 `passAtAllTrialsRate`、`meanPassRate`、`passPowK`），`report.md` 追加「多轮稳定性」小节。
- `--blind-file <外部路径>`：支持 `~` 展开与绝对 / 相对路径；文件缺失、不可读、非合法 JSON、结构不合法或筛选后为空时直接非零退出，**绝不静默回退到开发集**。盲测模式下 `summary.json` / `report.md` / `results.jsonl` 只写聚合通过率、多轮 `pass^k`、按 scene / lang / category / 红灯类型的计数与比例，以及不透明顺序编号 `blind-NNN`；不写 `input`、`prompt`、`note`、上下文、回复原文或错误原文。

## 评测与修 Bug 硬纪律

### 1. 严禁单句打补丁

- 遵循 `PRINCIPLES.md` 的 `R-Confide-Class` 与 `R-Confide-No-Symptom-List`：Confide / Local AI 问答类问题必须修机制（语义判断、路由顺序、安全分类层序、未命中默认落点），禁止针对触发句往正则、关键词、别名或豁免名单里加条目。
- 持续跑绿 `npm run audit:confide-acceptance-leak`。
- Step 3 修复 PR 必须注明：**类目 ID + 机制改动 + 回归 / 盲测前后对比**；固定句只作回归，不作「已解决」的证据。

### 2. 盲测按「选项 A · 实用防污染版」执行

- 开发集（仓内 80 条）与仓外盲测集（如 `~/Documents/ft-private/...`）物理隔离，盲测原句不入仓。
- 改代码 / 调参会话只看盲测通过率与聚合统计，**严禁看盲测原句**（配合 `--blind-file` 的聚合输出）。
- 跑过或看过错句的盲测集立刻退为回归集；**严禁调参后重跑同一份盲测集并宣称泛化**，须换用未暴露的新盲测集。
- 不设死「同版本最多 2 份盲测文件」的硬配额。

### 3. 补充实践原则

- 回归集与能力集分离：回归集防退化，能力集 / 盲测集衡量泛化，两者结论分开报告。
- 自动红灯与人工抽检对齐：定期抽查 `report.md` 并排结果，校准四类红灯的误报 / 漏报。
- 定期由人阅读原始对话，防止评测集饱和后指标虚高。
