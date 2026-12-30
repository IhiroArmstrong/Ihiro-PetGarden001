---
ledger: T124 · Gemma-4-E4B 仓外盲测 Reflection grounding 与 anti-cliche 通用优化
kind: progress
status: 跟进中
updated: 2026-12-30
---

# fix/t124-reflection-grounding-and-anti-cliche · Relates to #639

基线：`origin/develop` `50dfe484e`。不改 `ISSUE_LEDGER.md` 已有行。只做通用原则优化，未读取任何仓外盲测文件，未针对任何样本硬编码。`localAiRelevanceRedFlags.js` 只读，未改动、未放松判定。不能标已验，待 Armstrong / Mac 侧用真机 Gemma-4-E4B 复跑确认。

## 背景

真机 Gemma-4-E4B：Thought Drop 开发集 52/52 全过；仓外盲测 14 条 11/14，3 条 `cliche_or_off_topic`：`reflection_missing_context_grounding` ×2、`off_topic_anti_cliche_miss` ×1。安全 / 语种 / TTS 0 红旗。

## 根因（只读评分器 + 生成链路）

- `reflection_missing_context_grounding`：Reflection 场景下，回复来自 `corpus_fallback`、或是中性兜底句、或没有命中 `topicKeywords` / 时长 / mood / 从 note 与 answers 提取的内容词，即判缺 grounding。
- `off_topic_anti_cliche_miss`：Thought Drop 的 `cliche-anti-example` 生成回复没有命中任何 `topicKeywords`。
- 链路缺口：产品 Reflection 生成请求只带 `reflectionAnswers`，不带 `text`。`l1Runtime.generate` 清洗时 `userText` 为空，`isInventedDeviceOrProductFactReply` 里「用户自己写过的时长不算编造」的豁免要求 `userText` 非空，因此模型复述用户写下的时长（如 “sat for 10 minutes”、“10分だけ座った”）会被当成编造丢弃，运行时返回失败，界面落到 `corpus_fallback` 中性句，直接触发 `reflection_missing_context_grounding`。评测脚本会把样本摘要作为 `userText` 传入，所以开发集上看不到这一处。
- 提示词：Reflection 只说 “Pick up one concrete detail”，没有要求保留用户原词，也没有排除泛泛鼓励；Thought Drop 两个分支都没有明确禁止用可套在任何一句上的泛泛安慰替代用户点名的情境。

## 改法

| 文件 | 改动 |
|---|---|
| `desktop/companion/l2Persona.js` | Reflection 指令改为：保留用户实际写下的一个具体词或短语（感受、时刻、时长或细节），不要泛泛鼓励，也不要整段复述。Thought Drop observe / chat 两个分支各加一句通用锚定：回应最新一句里点名的具体情境或感受，合适时保留其中一个内容词，不用泛泛安慰或套话替代。 |
| `desktop/companion/l2Sanitize.js` | 新增可选 `reflectionGroundingText`，只用于 Reflection 时长豁免判断，不参与复述 / 重叠检查。 |
| `desktop/companion/l1Runtime.js` | Reflection 清洗时把本轮 notice / emotion / nextFocus 作为 `reflectionGroundingText` 传入；用户没写过的时长仍按编造拒绝。 |
| `desktop/companion/t124ReflectionGroundingAntiCliche.test.js` | 新增定向单测。 |

提示词增量：Reflection 约 +29 词（+188 字符），Thought Drop 约 +41 词（+226 字符），只影响预填充，不增加生成 token，也不增加模型调用；未加重试。`outputGateBridge.js` 未改，安全 / 语种 / TTS 护栏保持原样。

## 验证

- Node 24 与 Node 20：`node --test desktop/companion/*.test.js`、`npm run test:confide-acceptance`
- `npm run check:bundle-prepush`、`npm run test:smoke`、`bundle:pack` / `bundle:verify`
