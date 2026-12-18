---
ledger: 成长阶段 floor 配额写入抛错 · 坐次计划 null 时长被当成 0 秒
kind: progress
status: 跟进中
updated: 2026-12-18
---

Wave 10-N 体检 `growthJourneyStage.js` / `ritualRecipe/sittingSessionPlan.js`（及 seasonal、dailyNoticing、mindflowNebula、localSentence、noticingOneLine）时确认两处 P1：

1. `commitGrowthJourneyStageFloor` 对 `storage.setItem` 未包 try/catch。`noteLotusPracticeMinutesWithNotifications` 在已写入莲花分钟后调用 `noteGrowthJourneyEligibleMinutes`，配额满或隐私模式 `SecurityError` 会把入坐收尾通知桥打断。现已吞掉写入失败；`raiseGrowthJourneyStageFloor` 失败时保持原 floor。
2. `resolveSittingSessionPlan` 用 `Number.isFinite(Number(durationSec))` 判断会话时长，`Number(null)===0` 会把省略/`null` 时长变成 0 秒并标 `chipOverride`。现仅在 `durationSec != null` 且为有限数时采用会话值，否则回落配方时长；配方时长非有限时回落 600。

补 TDD 回归后本刀相关单测 161/161 绿。未改 ISSUE_LEDGER。
