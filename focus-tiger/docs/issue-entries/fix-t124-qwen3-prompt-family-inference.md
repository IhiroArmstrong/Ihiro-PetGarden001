---
ledger: T124 · Local AI 评测 --model 指向 Qwen3 时 promptFamily 误用 gemma
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/t124-qwen3-prompt-family-inference · Relates to #639

基线：`origin/develop` `3d3e5e5f4`。不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 在 Mac 真模型上复跑确认。

## 根因

- `L0_PROMPT_FAMILY` 只看 `FT_COMPANION_L0_MODEL`（默认 gemma4-e4b），不看实际加载的 GGUF。
- `l1Hold.js` 创建 chat sequence 时固定传 `promptFamily: L0_PROMPT_FAMILY`，`--model .../Qwen3-1.7B-Q4_K_M.gguf` 仍套 Gemma4 chatWrapper。
- `buildReflectionCompanionPrompt` / `buildCompanionL2Prompt` 默认 `promptFamily = L0_PROMPT_FAMILY`，Qwen3 拿不到 `/no_think`，48 token 烧在英文 CoT 上，被 `isLeakedModelArtifactOrCoT` 清空后落回 corpus_fallback。

## 改法

| 文件 | 改动 |
|---|---|
| `desktop/companion/l2PromptAdapter.js` | 新增 `resolvePromptFamilyForModelPath(modelPath, fallback = L0_PROMPT_FAMILY)`（basename 优先，再看整条路径，不区分大小写）与 `resolveHoldPromptFamily(opts)`（显式合法 `promptFamily` 优先）。 |
| `desktop/companion/l1Hold.js` | chat sequence 的 `promptFamily` 改为 `resolveHoldPromptFamily(opts)`；返回的 hold 暴露 `promptFamily`。`chat.prompt` 仍在第 117 行，`GENERATION_SURFACES.md` 无需改。 |
| `desktop/scripts/audit-local-ai-relevance-pack.js` | 按实际 `modelPath` 推断 `promptFamily`，传给 `loadModelHold`、`buildReflectionCompanionPrompt`、Thought Drop 的 `processChitchatSend`；日志与 `summary.json` / `report.md` 记录 `promptFamily`。默认找模型时，默认 Gemma 不存在则在同目录回退到其他已配置 profile 的现存文件（如 Qwen3-1.7B）；显式 `--model` 仍优先。 |
| `desktop/scripts/l0-ja-chitchat-probe-shared.js` | `runChitchatL2Generate` 用 `ctx.promptFamily` 或 `hold.promptFamily` 组 L2 提示。 |
| `desktop/companion/localAiRelevanceEvalRunner.js`、`localAiRelevanceBlindAndTrials.js` | summary 与 report 增加 `promptFamily` 字段（盲测模式同样只写聚合信息）。 |
| `desktop/companion/promptFamilyForModelPath.test.js` | 新增定向单测（15 条）。 |
| `src/core/desktopCompanionL2Route.test.js` | 原源码锁断言要求 `l1Hold.js` 写 `promptFamily: L0_PROMPT_FAMILY`，与修复目标冲突；改为锁 `promptFamily: resolveHoldPromptFamily(opts)` 并断言不再直接用 `L0_PROMPT_FAMILY`（未放宽）。 |
| `docs/GENERATION_SURFACES.md` | 插入行导致两处实验脚本 `hold.generate` 行号下移，同步 337→340、96→138。 |

`l1Runtime.js` 不接受动态 `modelPath`：子进程 `l1Child.js` 固定加载 `companion-l0/<L0_MODEL_FILENAME>`，文件名与 `L0_PROMPT_FAMILY` 来自同一 profile，线上链路不存在这次错配，故未改。
