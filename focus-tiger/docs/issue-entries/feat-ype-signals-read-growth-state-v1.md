---
ledger: 清单 #14 首包后 R1.x 第一刀：YPE 信号层改读统一成长状态 readGrowthStateV1（仅本机脱敏结构化信号）
kind: progress
status: 待合入
updated: 2026-12-26
---

# YPE 信号层接入统一成长状态 readGrowthStateV1（#14 R1.x 第一刀，2026-12-26，Asia/Shanghai）

分支 `feat/ype-signals-read-growth-state-v1`，基线 `origin/develop` @ `b4436cb47fc6140dc0a3d65d119399b3074b06be`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 目标

打通 YPE 信号层与 T108 统一成长状态：构建 YPE 信号时读取 `readGrowthStateV1`，把授权目标、Your Focus / 取向、成长阶段等脱敏结构化信号纳入信号层。不改首包用户可见 UI，云端 YPE L2 开关保持隐藏（#2615 现状不变）。

## 改动

- `src/core/ypePersonalizationSignals.js`
  - 新增 `buildYpeGrowthSignals(storage, now)` 与 `emptyYpeGrowthSignals()`。
  - `buildYpePersonalizationSignals` 返回值新增同级字段 `growthSignals`（本机只读）：
    - `authorized_goals_consented`：是否已同意本机保存授权目标（`goalsConsentAt > 0`）。
    - `authorized_goal_count` / `authorized_goal_active_count` / `authorized_goal_done_count`：仅在已同意时计数；未同意一律 0。
    - `growth_stage_id`：`readGrowthStateV1` 的 `journey.stageId`，白名单 `begin | notice | practice | steady | integrated`。`eligibleMinutes` 只读取自 `focus-tiger.lotus-pond.v1` 的 `scoreEligibleLifetimeMinutes`（与阶段下限读取同源）。
    - `your_focus_stage_id`：Your Focus 阶段 id（同一阶段白名单）。直接只读 `focus-tiger.growth-journey-focus-stage.v1`，不调用会触发旧数据迁移写入的 `readGrowthJourneyFocusStage`，也不读取其中的 `reflection` 文本。
    - `orientation_id`：#2606 持久化取向 id，白名单 `study-work | breath | mindfulness | confide | browse | growth-journey`；旧值 `focus` / `calm` 与未知值一律为 `null`。直接只读，不调用会迁移写入的 `getColdStartGoalSessionChoice`。
  - 说明：`readGrowthStateV1` 的字段白名单本身不含 Your Focus 与取向，因此这两项从各自已有的结构化存储键只读取枚举 id。
- 新增定向单测 `src/core/ypePersonalizationSignals.test.js`。

## 隐私与契约

- 只输出枚举、布尔与计数；目标原文、目标 id、Your Focus 反思文本、日记文本一律不进入返回值。
- 上云的 `signals` 仍严格是 H.3 V1 五键；`fingerprint` 仍只由五键与 `windowCompletionCount` 组成，因此 `ypePersonalizationSync` 的上传内容、去重与 `ypePersonalizationPack` 校验完全不变。`growthSignals` 不上传。
- 存储缺失 / 为 null / 损坏 JSON / `getItem` 抛错时回退到 `emptyYpeGrowthSignals()` 或安全默认，不抛错；构建过程只读，不写任何存储。存储参数缺失时不回退去读全局 `localStorage`。

## 验证

- 定向单测：`ypePersonalizationSignals.test.js`、`ypePersonalizationPack.test.js`、`ypePersonalizationSync.test.js`、`growthState/growthStateV1.test.js`、`tipjarAdaptationArtYpeBoundaries.test.js`、`yinPersonalizationSyncMemoryBridgeEdgeGuard.test.js` 全部通过。
- `test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 见打包回执。
