---
ledger: T155-K1 Confide · AI Reflection Companion 深度觉察升级：核心提示词与短周期原话对照/显式许可模式观察底座
kind: progress
status: 待合入
updated: 2026-12-29
---

# T155-K1 Reflection Companion 核心底座（2026-12-29，Asia/Shanghai）

分支 `feat/t155-k1-reflection-companion-core`，基线 `origin/develop` @ `dbaa3861d`。纯新增核心底座，未挂载任何 UI（留给 T155-K2）。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 新增文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionCrisisGuard.js` | 危机门禁：100% 复用 `isInnerMirrorCrisis`，命中返回 `crisis_blocked`，校验抛错或返回非布尔返回 `crisis_check_error`，一律 fail-closed |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionCopy.js` | 读取独立切片的三语文案 |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionOutputQuality.js` | 输出质量过滤：临床/诊断词、廉价夸奖、说教与分数排名措辞、句数、是否引用用户原话（不是安全词表） |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionPrompt.js` | #1 First Insight：面向 Gemma-4-E4B 的提示词拼装 + 输出门禁与模板回落 |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionShortWindow.js` | #2 Notice Your Progress：默认 0.5h–72h 短周期原话对照 |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionStore.js` | #3 可注入存储适配器，默认内存态，损坏数据降级为「关闭 + 空」 |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanionPatterns.js` | #3 Gentle Pattern Recognition：显式许可 + 三段契约 + 用户主权生命周期 + 结构化导出 |
| `focus-tiger/src/core/reflectionCompanion/index.js` | 汇总导出，供 T155-K2 挂载 |
| `focus-tiger/src/core/reflectionCompanion/reflectionCompanion.test.js` | 危机、诊断词、opt-in、证据、短周期、生命周期、回落单测 |
| `focus-tiger/src/locales/slices/reflection-companion.json` | EN（非宗教）/ JA / ZH，键名统一 `REFLECTION_COMPANION_*` |

## 三大觉察能力

- **#1 First Insight**：`buildReflectionCompanionPrompt` 生成简短 system + user 提示词，要求只用用户真实原话、镜像加一个试探式问题、不夸奖不说教、不用诊断标签、不打分、2–3 句。`validateAndFallbackReflectionOutput` 先做危机门禁（输入与模型输出），再过滤诊断词、廉价夸奖、说教/分数、句数不在 2–3、未引用任何原话证据；模型不可用、超时、报错或输出不合格时回落到内置三语模板；没有证据时返回 `skipped`。
- **#2 Notice Your Progress**：在默认 0.5h–72h（可配置）窗口内，找同一主题（T145 五项能力线索，或共同的压力线索）下较早与较晚的两条真实原话，原话与时间戳原样保留；可温和关联一项能力名，不打分不评级；缺证据返回 `null`。与 T145-K1 的 14–30 天长周期互补。
- **#3 Gentle Pattern Recognition**：默认 `optInEnabled: false`，未开启时不生成、不缓存、不存储任何观察。开启后仍执行三段契约：① 至少 2 条带时间的非危机真实原话；② 试探式观察（EN `I wonder... Does that feel familiar?`，JA/ZH 同等克制）；③ 用户显式动作 confirm / correct / decline / delete。只有确认过的观察才成为记录并可导出。

## 安全与隐私

- 危机：所有入口（提示词、输出、短周期对照、提议、纠正）都先过 `checkReflectionCompanionCrisis`；命中或异常一律返回 `{ ok: false, blocked: true, reason }`，不输出洞察。
- 不写任何 `focus-tiger.*.v1` 存储键字面量，不碰 `localStateKeys*` 与 `localBackupStorageRegistry.js`。
- 默认不把本地聊天记录变成心理画像。

## 给 T155-K2 的 API

- `checkReflectionCompanionCrisis(inputs, { locale?, crisisChecker? })`
- `buildReflectionCompanionPrompt({ mode, userMessage, recentQuotes?, confirmedPatterns?, capabilityId?, locale? })`
- `validateAndFallbackReflectionOutput({ rawText, mode, evidenceQuotes, capabilityId?, locale?, unavailable?, timedOut?, error? })` → `source: 'local_ai' | 'template_fallback' | 'skipped'`
- `findShortWindowProgress(quotes, { minHours?, maxHours?, locale?, capabilityId? })` → 结构化对照 / `null` / 危机阻断
- `createMemoryReflectionCompanionAdapter(seed?)`（接口 `read()` / `write(state)`）
- `getPatternOptIn(adapter)` / `setPatternOptIn(adapter, enabled, { clearDrafts? })`
- `proposePatternObservation(adapter, { evidence, locale?, capabilityId?, observationText? }, { now? })`
- `confirmPatternObservation(adapter, id)` / `correctPatternObservation(adapter, id, text)` / `declinePatternObservation(adapter, id)`
- `deletePatternObservation(adapter, id)` / `clearAllObservations(adapter)` / `listPatternObservations(adapter, { status? })`
- `exportReflectionMomentPayload(adapter, id)` / `listReflectionMomentPayloads(adapter)` → `{ kind: 'reflection_moment', origin: 'reflection_companion_pattern', id, observationText, corrected, evidence, capabilityId, locale, confirmedAt, userConfirmed: true }`，仅已确认记录，供 Reflection Collection（T153 / T145 / T147）与 T136 周期回顾接入。

## 边界说明

- 未碰 `ConfideToYinUI.js`、`GrowthJourneyDetailUI.js`、`localStateKeys*`、`localBackupStorageRegistry.js`、`cloud/*`、`desktop/*`、冻结主 JSON、`localeSliceModules.js`。
- 持久化存储键登记、Confide 界面接入留给 T155-K2。
