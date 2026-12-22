---
ledger: 日期键 / 成长主页韵律线 / 练习深链核心模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 日期键 / 成长主页韵律线 / 练习深链核心模块边界审计补测

不改 ISSUE_LEDGER.md 与 TEST_TRACKER.md 已有行。本支基于 origin/develop 7d81d0aeb。零 Chromium、纯离线、不联网。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| src/core/focusCircleDayKey.js | 修复 1 处：非有限 / 无法解析 / 超出范围的时间戳，以及 Symbol、BigInt、valueOf 抛错的入参，会让 toLocalDayKey 抛 RangeError 或 TypeError（旧测试以 observation 记录了 RangeError）。was-here 流程把 opts.nowMs 直接传入，一旦为 NaN 就会中断。 |
| src/core/growthJourneyHomeLine.js | 修复 1 处：companionRhythmTrackPosition(Infinity) 现在返回 1，growthJourneyHomeLineModel(Infinity) 显示 Long companion（阶段判定 Infinity >= 2160）。Infinity 分钟属于损坏数据，不应被当成最高里程碑。Symbol 或 valueOf 抛错的入参会让 Number() 抛 TypeError，进而中断首页韵律线绘制。 |
| src/core/practiceDeepLinkParse.js | 修复 1 处：search 为 toString 抛错的对象时，parsePracticeDeepLink 与 parsePracticeDeepLinkUnlessCheckout 会把底层错误抛出。原型键（__proto__ / constructor / toString）、损坏的百分号编码、越界 / 小数 / 十六进制 / 超安全整数的 min 原本都会整体丢弃，行为正确。 |
| src/core/practiceDeepLinkApply.js | 修复 3 处：classifyPracticeDeepLinkSearch 遇到 toString 抛错的 search 会抛出；resolvePracticeDeepLinkApply 在入参缺失或 classified 为 null 时抛 TypeError；classified.kind 为未知值或原型键（{}、'weird'、'__proto__'）时会落到 apply-sit。 |
| src/core/practiceDeepLinkLocation.js | 修复 2 处：search 无法转成字符串时 buildPracticeDeepLinkHref 抛错；history.replaceState 抛错（如 SecurityError）会向外传播，导致桌面壳回调里后续的 ft-practice-deep-link 事件无法派发。history / location 缺失时原本就安全返回 href。 |
| src/core/practiceDeepLinkSessionMinutes.js | 加固 1 处：Symbol 或 valueOf 抛错的入参会让 arm 抛错。NaN / Infinity / 负数 / 0 原本就会清空 armed 值，take 只消费一次。 |

## 最小修复

1. focusCircleDayKey.js：先安全构造 Date；时间无效时回退为当前时间，再按原逻辑做时区格式化和 UTC 回退。null 仍按 epoch 处理，Date 对象、负数毫秒、可解析的日期字符串行为不变。同步把既有 focusCircleDayKey.test.js 中「throws RangeError（observation）」用例改为锁定「回退到今天且不抛错」。该测试文件与现有全部 bundle 零交集。
2. growthJourneyHomeLine.js：新增内部 finiteMinutesOrZero，非有限值或转换抛错时按 0 处理，companionRhythmTrackPosition 与 growthJourneyHomeLineModel 都使用它。已记录的 furthest 标记仍会按原设计把进度钉在该标记处。
3. practiceDeepLinkParse.js：searchParamsFromUnknown 捕获转换异常并视为空查询；parsePracticeDeepLinkUnlessCheckout 捕获 isCheckoutReturnSearch 抛出的异常并返回 null。
4. practiceDeepLinkApply.js：searchParamsFromUnknown 同样捕获转换异常；classifyPracticeDeepLinkSearch 捕获 checkoutKindFromSearch 抛出的异常并返回 none；resolvePracticeDeepLinkApply 支持无入参调用，classified 缺失或不是对象时返回 ignore，只有 kind === 'sit' 才会继续走 defer / busy / apply 流程。
5. practiceDeepLinkLocation.js：search 转换失败时按空查询处理，只保留 product=1；replaceState 调用包在 try/catch 中，仍返回 href。
6. practiceDeepLinkSessionMinutes.js：Number() 转换抛错时视为 NaN，清空 armed 值。

## 观察项（未改代码）

- practiceDeepLinkParse.js：查询串尾部带 hash（如 start=sit&min=5#h）会被判为 invalid。调用方传入的是 location.search，不含 hash，产品路径触发不到。
- practiceDeepLinkLocation.js：hash 不带 # 前缀时会被直接拼到查询串后面；pathname 为数字时会生成异常 href。调用方传入的是 location.pathname / location.hash，均为字符串。
- growthJourneyHomeLine.js：translate 缺失或抛错、els 缺失时会抛错。调用方都传入了翻译函数，并在绘制前检查了元素是否存在。
- practiceDeepLinkSessionMinutes.js：小数（2.5）和超大值（1e9）可以被 arm。唯一的生产写入方是解析后的白名单分钟数，FocusSession.setTargetMinutes 也会把值收敛到 1–90，因此不改。
- focusCircleDayKey.js：'2026-02-31' 这类日期字符串会按 Date 解析规则顺延到 3 月 3 日；入参为数字字符串形式的 epoch 毫秒时无法解析，现在回退到今天。

## 新增测试

- src/core/dayKeyHomeLinePracticeDeepLinkEdgeGuard.test.js：27 条离线边界护栏，覆盖上述全部修复的回归用例。测试中不含任何 focus-tiger.*.v1 形式的字面量，也没有使用 skip。

## 验证记录

- Node 24.24.0 与 Node 20.20.2 定向单测（新增测试 + 6 个模块相关既有测试 + focusCircleWasHere + localStateKeyLiteralScan）：127/127 通过，0 skipped。
- localStateKeyLiteralScan.test.js：两个 Node 版本均为 11/11。
- 覆盖率（行 / 分支 / 函数）：focusCircleDayKey 100/100/100，growthJourneyHomeLine 100/93.1/100，practiceDeepLinkParse 100/94.9/100，practiceDeepLinkApply 97.7/91.1/100，practiceDeepLinkLocation 100/100/100，practiceDeepLinkSessionMinutes 100/100/100。
