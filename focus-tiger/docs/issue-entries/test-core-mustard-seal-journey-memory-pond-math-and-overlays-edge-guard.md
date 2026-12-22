---
ledger: 芥子印记 / 旅程练习记忆 / 莲池数学 / 冥想与成长配置叠加 / 商业化意图漏斗 核心模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 芥子印记 / 旅程练习记忆 / 莲池数学 / 冥想与成长配置叠加 / 商业化意图漏斗 边界审计补测

不改 ISSUE_LEDGER.md 与 TEST_TRACKER.md 已有行。本支基于 origin/develop 7d81d0aeb。零 Chromium、纯离线、不联网。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| src/core/mustardSeedSeal.js | 修复 2 处：① 损坏存储里 revealedCaseIds 出现重复的合法 case id 时不去重，只解锁了一个 case 也会显示 Prev/Next 导航，且首页纪念物会重复列出同一枚印记；② markMustardSeedSealRevealed 在 opts 为 null、now 返回 Invalid Date / 非 Date 或抛错时抛 TypeError / RangeError。配额失败与静默写入原本已有内存兜底。 |
| src/core/journeyPracticeMemory.js | 修复 3 处：① setItem 静默不写入（不抛错）时，writeJourneyLogExtended 仍当作写入成功并清掉内存兜底，下一次 sync 会重复追加 first-practice，sourcesSeen 丢失；② syncJourneyPracticeMemories / reconcileJourneyPracticeMemoriesFromHistory 遇到无效或抛错的时钟会抛 RangeError，中断练习完成回调；③ syncJourneyPracticeMemories 的 opts 为 null 时解构抛 TypeError。 |
| src/core/lotusPondMath.js | 修复 1 处：spiralSlots / spiralSlotForBloomIndex 传入 null 或非对象 spiral 时抛 TypeError；传入缺少字段或字段为 NaN / Infinity 的 spiral 时坐标变成 NaN。分钟数、bloom 序号、Infinity 计数原本都已收敛。 |
| src/core/guidedMeditationCatalogOverlay.js | 未发现真实 P2。非法 schema、未知 id、重复条目、原型键、非整数 order、损坏缓存、抛错的 storage / listener 都会回退或丢弃；远端隐藏全部课程时保留内置列表。 |
| src/core/growthMetricsConfigOverlay.js | 加固 1 处：normalizeReminderCadenceValue 对原型键（constructor / toString / __proto__ / valueOf）会从原型链取到 range 对象并返回该整数；当前调用方只遍历已知字段名，产品路径触发不到，仍按最小改动加上自有属性判断。部分莲池字段、earlyBloomLast 大于 ringCapacity 等非法组合原本就会整体拒绝。 |
| src/core/monetizationIntentFunnel.js | 修复 4 处：① 配额失败或静默写入时计数不保留，后续每次 record 都从空状态重新计数；② 损坏存储中的未知 / 原型计数键（constructor、evil 等）会被原样保留并出现在 DEV 汇总里；③ record 的 props 为 null 或时钟无效时抛错；④ track 日志函数抛错会向外传播。 |

## 最小修复

1. mustardSeedSeal.js：listRevealedMustardSeedCaseIds 过滤后用 Set 去重；markMustardSeedSealRevealed 将 null opts 视为 {}，now 缺失、抛错或返回无效日期时回退到当前时间。
2. journeyPracticeMemory.js：writeJourneyLogExtended 写入后回读比对，发现静默写入时走原有 catch 分支保存内存副本；新增 safeJourneyClock，sync 与 reconcile 都通过它取时间；sync 的 opts 为 null 时按 {} 处理。
3. lotusPondMath.js：新增 resolveSpiralGeometry，spiral 缺失或不是对象时使用默认几何，非有限数值字段回退到默认字段值；合法 spiral 原样返回，布局结果不变。
4. growthMetricsConfigOverlay.js：normalizeReminderCadenceValue 只接受 REMINDER_CADENCE_FIELD_RANGES 的自有字段。
5. monetizationIntentFunnel.js：normalize 只保留 isAllowedMonetizationFunnelCountKey 认可的计数键；新增按 storage 对象记录的未保存状态，写入失败或回读不一致时保留内存副本，存储追上或被外部改写后丢弃；record 将非对象 props 视为 {}，时钟无效时用当前时间，track 调用包在 try/catch 中。

## 观察项（未改代码）

- guidedMeditationCatalogOverlay.js：titles / blurbs 中带自有 "__proto__" 键的条目会被整体丢弃（当作格式错误），不会造成原型污染。
- growthMetricsConfigOverlay.js：mindfulAcknowledgeThresholdSeconds 大于 mindfulStretchThresholdSeconds 的倒置组合仍会被接受；两者各自在合法区间内，是否需要联动校验属于产品口径。setGrowthMetricsConfigOverlay 不校验入参，但调用方 growthMetricsConfigSync 只传解析后的结果。
- journeyPracticeMemory.js：normalizeJourneyPracticeMemories 保留无法解析的 at 与 2026-02-31 这类 dateKey；排序键会把无法解析的 at 当作 0，不影响流程。
- monetizationIntentFunnel.js：record 接受未知事件名并写入 events 列表（计数键会被过滤）；所有生产调用都走固定事件名的包装方法。

## 新增测试

- src/core/mustardSealJourneyMemoryPondMathOverlaysEdgeGuard.test.js：51 条离线边界护栏，覆盖上述全部修复的回归用例。存储键只通过导出常量引用，测试中不含任何 focus-tiger 本地状态键字面量，也没有使用 skip。

## 验证记录

- Node 24.24.0 与 Node 20.20.2 定向单测（新增测试 + 6 个模块既有测试 + localStateKeyLiteralScan）：125/125 通过，0 skipped。
- localStateKeyLiteralScan.test.js：两个 Node 版本均为 11/11。
- 覆盖率（行 / 分支 / 函数）：mustardSeedSeal 99.5/82.6/100，journeyPracticeMemory 96.7/90.0/100，lotusPondMath 99.6/96.2/100，guidedMeditationCatalogOverlay 97.6/94.0/100，growthMetricsConfigOverlay 100/95.0/100，monetizationIntentFunnel 100/93.9/100。
- npm run check:bundle-prepush：8/8 PASS。
