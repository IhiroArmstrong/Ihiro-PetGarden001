---
ledger: T155-K2d Confide · 周期回顾数据桥
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T155-K2d 周期回顾数据桥（2026-12-29，Asia/Shanghai）

分支 feat/t155-k2d-reflection-lookback-bridge，基线 origin/develop @ 26e2d94e81bbfccef546d293edd6cc921eba1563。未标已验。不改 ISSUE_LEDGER.md。

## 原始需求对照

需求原文：「通过注入的适配器 read() 取出用户确认保存的 moments，整理成已合入的 ReflectionPeriodicLookbackUI 能接收的输入。」「只收录用户主动保存的片刻。危机内容排除，检查抛错也排除。深度模式观察只有在显式 opt-in 且用户已确认时才进入。不要编造内容。」

## 实现

- 纯新增 focus-tiger/src/core/reflectionCompanion/reflectionLookbackBridge.js 及 focus-tiger/src/ui/reflectionLookbackBridge.test.js。
- buildReflectionLookbackInput(adapter, options) 调用注入适配器的 read()，返回 { moments, observations, optInEnabled, locale?, periodLabel? }，可直接传给已合入的 ReflectionPeriodicLookbackUI.open() 或 mountEmbedded()。异步适配器可用 loadReflectionLookbackInput()。
- options 可传 locale、periodLabel，以及可选时间范围 from（含）和 to（不含）。不传时间范围时保留存储顺序。
- 不导入待推的 reflectionCompanionPersistentAdapter.js，不调用会丢弃 moments 的 normalizeReflectionCompanionState()。只读，不写存储，不登记新键。

## 筛选与隐私

- 只收录 userSaved === true 或 userConfirmed === true 的片刻；存在矛盾标记、待处理、拒绝或删除状态的条目排除。
- 深度模式观察仅在状态的 optInEnabled === true 且用户已确认该条观察时进入。
- 沿用 isInnerMirrorCrisis。危机文字、观察证据、危机标记或危机路由均排除；检查抛错或返回非布尔值也排除。额外注入的检查不能绕过既有检查。
- 无适配器、数据缺失、整体数据损坏或读取失败时返回空列表，不向界面抛错。单条损坏记录跳过。
- 按字段白名单输出，不转发倾诉原文、回复或对话上下文，不补造文字、时间或摘要。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测。新增 13 项覆盖确认片刻映射、无适配器、缺失与损坏数据、危机排除、检查异常、观察 opt-in 与确认条件、不编造内容。

## 边界与后续

- 本刀没有修改 ReflectionPeriodicLookbackUI.js、GrowthJourneyDetailUI.js 或 Where you are，没有挂载到任何界面。后续接入时由调用方注入适配器。
