---
ledger: Wave 10-Z · journeyLogGate 及奖励/首次引导/门控类本地持久化边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/journey-log-and-award-gates-storage-boundaries
---

# fix/journey-log-and-award-gates-storage-boundaries · Wave 10-Z

## 范围

体检 14 个模块：journeyLogGate、badgeAwardMoment、brandYinWayFirstReflectGate、coldStartGoalGate、collectionsArtBridgeGate、collectionsWaveHelloGate、contextualTeaTipGate、fiveMomentsCompassGate、flowerWelcomeGate、focusCoinsAwardGate、focusEssenceAwardGate、idleYinTapGate、idleYinTapHintGate、landscapeSuggestGate。

碰撞核对：/workspace 下全部 .tar 合集（含 pr2159-waves3B-10R-52bundles.tar 与 waves10O-* 各合集）及全部独立 .bundle、branch-bundles/ 下的 bundle，逐个按该 bundle 自身与 87faf838 的 merge-base 取改动文件；并核对在途 worktree 的已提交与未提交改动。与本刀 14 个白名单文件及最终改动文件交集为 0。

## 问题与修复

这些模块的写入都吞掉 setItem 的 QuotaExceededError / SecurityError，但没有保留未落盘内容；下一次读取直接读存储里的旧值。

1. journeyLogGate.js（P1）：appendJourneyLogEntry 先 readJourneyLog 再追加写回。一次追加写失败后，下一次读取拿到旧列表，下一次追加以旧列表为底写回，写失败的那次坐禅记录丢失。实测：已有 10 分钟一条 → 配额满时追加 20 分钟 → 读到 1 条 → 恢复后追加 30 分钟 → 只剩 [10, 30]。stampJourneyLogInsightSparkForDate 同样会基于旧列表。按存储对象用 WeakMap 保留未落盘的 entries；读取优先返回该副本；存储里的 entries 与副本一致（例如 journeyPracticeMemory 的 writeJourneyLogExtended 之后把它写进去了）或本模块写入并回读确认成功后清除。
2. 一次性「已看过 / 已关闭」标记（P1）：brandYinWayFirstReflectGate.js、coldStartGoalGate.js（首卡已看 + 选项版本）、collectionsArtBridgeGate.js、fiveMomentsCompassGate.js、idleYinTapHintGate.js、landscapeSuggestGate.js。标记写入失败后，调用方随后重新读标记（例如横屏提示条在 resize 时 sync、摸摸提示在 syncIdleYinTap 时、今日方向选项横幅在 sync 时、反思页再次挂品牌语）会读到未标记，提示或卡片在同一会话内重复出现。按存储对象用 WeakMap 记住写失败的标记；读取时若存储已有标记则清除记录，否则返回已标记。
3. contextualTeaTipGate.js（P1）：markContextualTeaTipShown 写失败后，同一天再判定 shouldOfferContextualTeaTip 读到旧的 lastShownLocalDay，茶提示同一天重复出现；之后 markContextualTeaTipDismissed 以旧状态为底，丢掉已展示记录。保留未落盘状态，写成功或存储内容与副本一致后清除。
4. flowerWelcomeGate.js（P1）：touchFlowerWelcomeLastOpen 写失败后，lastOpenDateKey 仍是旧日期；同一会话再次评估 resolveFlowerWelcomeForce 时按缺席 ≥ 3 天再次强制欢迎动画。之后 markFlowerWelcomeBubbleShown 以旧状态为底写回，也会把 lastOpen 退回旧日期。保留未落盘状态，写成功或存储内容与副本一致后清除。

写入后都回读一次，静默不落盘（不抛错）的存储同样按写失败处理。

## 未改（记录）

- badgeAwardMoment.js、collectionsWaveHelloGate.js、idleYinTapGate.js：纯函数 / 包装，不读写本地存储。无 P0/P1。
- focusCoinsAwardGate.js、focusEssenceAwardGate.js：只解析查询参数开关，不读写本地存储。无 P0/P1。
- coldStartGoalGate.js（P2）：sessionStorage 里的目标选择 getColdStartGoalSessionChoice 目前没有调用方；直接坐下提示 pending 写失败只影响一次提示。
- contextualTeaTipGate.js（P2）：dismissedCount 为 Infinity 时不会被收敛。
- 调试场景重置（debugScenarioReset）直接 removeItem 清键：若此前标记写失败且仍未落盘，本会话内内存副本仍视为已看过，刷新后恢复。仅调试路径，P2。
- 备份恢复直接改写存储时，若本会话有未落盘副本且内容不同，读取仍优先副本，直到下一次写入成功，P2（与前几刀同类处理一致）。

## 本地验证

- 基线：14 个现有单测文件 84/84 通过。
- 新增 src/core/journeyLogAwardGatesBoundaries.wave10z.test.js 20 条。
- 未标已验。
