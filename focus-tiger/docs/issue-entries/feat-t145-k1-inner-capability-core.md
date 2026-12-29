---
ledger: T145-K1 Inner Capability 可感知的内在能力成长系统：核心底座（目录 + 只读聚合 + 14–30 天原话配对 + 冷却 + 用户确认后写入）
kind: progress
status: 待合入
updated: 2026-12-29
---

# T145-K1 Inner Capability 核心底座（2026-12-29，Asia/Shanghai）

分支 `feat/t145-k1-inner-capability-core`，基线 `origin/develop` @ `aa6ff1768`。纯核心底座，未挂载任何 UI（留给 T145-K2）。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 新增文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/innerCapability/innerCapabilityCatalog.js` | 固定 5 项能力：awareness / emotional_balance / mental_clarity / self_regulation / presence；按序温和呼应 `GROWTH_JOURNEY_STAGES`（begin → notice → practice → steady → integrated），只作语境，不作解锁或门槛；无任何分数、经验、等级、进度、百分比字段 |
| `focus-tiger/src/core/innerCapability/innerCapabilitySources.js` | 只读聚合 Daily Noticing（journal `diary`）、Thought Drop（journal `thought-drop` / `confide`）、Quiet Reflection（每周 reflection / noteToNextWeek / 已确认 companionShare）、Inner Mirror（entries，corrected 取 replacement，void 跳过；changeMoments）；每条经 `isInnerMirrorCrisis` 过滤，命中即彻底排除 |
| `focus-tiger/src/core/innerCapability/innerCapabilityThemes.js` | 五能力主题线索词（EN/ZH/JA），只用于把用户原话归到同一能力维度；不是危机词表 |
| `focus-tiger/src/core/innerCapability/innerCapabilityStore.js` | `focus-tiger.inner-capability.v1`：用户确认过的时间线 + 冷却时钟；损坏 JSON 降级为空；删除单条 / 清空 |
| `focus-tiger/src/core/innerCapability/innerCapabilityCandidates.js` | 14–30 天配对、冷却（默认 14 天，可配 7–14，下限 7）、显式确认 / 不记录 |
| `focus-tiger/src/core/innerCapability/index.js` | 汇总导出，供 T145-K2 挂载 |
| `focus-tiger/src/core/innerCapability/innerCapability.test.js` | 铁律与边界单测 |

## 修改文件（存储 key 登记）

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/localStateKeys.js` | DEV 重置白名单加入 `focus-tiger.inner-capability.v1`，导出 `INNER_CAPABILITY_STORAGE_KEY` |
| `focus-tiger/src/core/localStateKeys.test.js` | `MODULE_LOCAL_STORAGE_KEYS` 补入该常量 |
| `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js` | `LOCAL_BACKUP_RESET_ONLY_KEYS` 加入该 key（不进练习备份导出，不改 snapshot schema） |

## 给 T145-K2 的 API 契约

- `INNER_CAPABILITY_CATALOG` / `INNER_CAPABILITY_IDS` / `getInnerCapability(id)`
- `collectInnerCapabilityLines(storage?, { locale?, readers? })` → `{ lines, excludedCrisisCount }`（只读）
- `evaluateInnerCapabilityCandidates(storage?, { now?, minDays?, maxDays?, cooldownDays?, locale?, capabilityId? })` → `{ candidates, suppressedByCooldown, excludedCrisisCount }`（纯计算，不落盘）
- `getInnerCapabilityCandidate(storage?, opts?)` → 第一个候选或 `null`
- 候选形状：`{ id, kind: 'paired_quotes', capabilityId, earlier: { text, at, source, ref }, recent: { text, at, source, ref }, spanDays }`，原话原样保留
- `noteInnerCapabilityPromptShown(storage, { capabilityId?, now? })`：提示已展示，启动冷却，不写时间线
- `dismissInnerCapabilityCandidate(storage, { capabilityId?, now? })`：用户「暂不 / 跳过」，启动冷却，不写时间线
- `confirmInnerCapabilityMoment(storage, input, { now? })`（别名 `recordConfirmedCapabilityMoment`）：唯一写入时间线的入口
  - 原话配对：`{ origin: 'paired_quotes', capabilityId, confirmed: true, candidateId?, earlier?, recent? }`，会从存储重新推导配对，传入的配对不一致则拒绝
  - 自我感受确认：`{ origin: 'self_check', capabilityId, confirmed: true, userInitiated: true, text? }`，`text` 命中危机则拒绝
- `listInnerCapabilityTimeline(storage?, { capabilityId? })` / `getInnerCapabilityState(storage?)`
- `deleteInnerCapabilityMoment(storage, id)` / `clearInnerCapabilityState(storage)`

## 边界说明

- 铁律：练习次数、天数、连续天数、累计分钟数无论多大，都不会产生候选或认定；确认入口只接受显式 `confirmed: true` 加合法来源。
- 配对：同一能力下，以最近一条为主题命中的原话作为「近期」，取其之前跨度在 [14, 30] 个日历日（UTC）内最早的一条作为「早期」。窗口参数会被夹在 [14, 30]。
- 冷却：全局与单能力同时生效；展示、确认、不记录都会推进冷却。
- Thought Drop 在 journal 中以 `thought-drop` 或 `confide` 落盘，两者都归入 Thought Drop 来源。
- 未新增 locale slice，未碰冻结主 JSON、`localeSliceModules.js`、`main.js`、`GrowthJourneyDetailUI.js`、`ConfideToYinUI.js`。
