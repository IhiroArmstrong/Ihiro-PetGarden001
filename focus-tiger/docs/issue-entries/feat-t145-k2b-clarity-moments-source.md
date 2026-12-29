---
ledger: T145-K2b Inner Capability 接入 Clarity Moments 只读来源
kind: progress
status: 待合入
updated: 2026-12-29
---

# T145-K2b Inner Capability 接入 Clarity Moments（2026-12-29，Asia/Shanghai）

分支 `feat/t145-k2b-clarity-moments-source`，基线 `origin/develop` @ `26e2d94e8`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 改动

- `collectInnerCapabilityLines` 新增第 5 个来源 `clarity_moments`，默认通过已有 `listClarityMoments` 读取用户自己写下的 `beforeText` 与 `afterText`，分别作为两行返回。
- 支持通过 `readers.clarityMoments` 注入读取器。存储仅暴露 `getItem`，不写存储，不登记新键。
- 数据缺失、损坏或读取抛错时忽略该来源，既有 4 个来源及整体按时间升序的排序保持不变。
- 危机过滤复用 `isClarityMomentCrisis` 与 `isInnerMirrorCrisis`。前后任一段命中危机，或危机校验抛错，整条 Clarity Moment 排除。没有新增危机词表。
- 新增定向单测 `innerCapabilityClarityMoments.test.js`。

## 范围

本刀只接来源。未挂载回声卡到 Where you are 或 T136 的 30 天对照，未改 `GrowthJourneyDetailUI.js`、`growthPortfolioReaders.js` 和桌面主进程。
