---
ledger: 核心完成记录 / 莲池 / 里程碑 / 站内通知 6 个持久化 Store 边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 核心完成记录 / 莲池 / 里程碑 / 站内通知 6 个持久化 Store 边界审计补测

不改 ISSUE_LEDGER.md 与 TEST_TRACKER.md 已有行。本支基于 origin/develop 1d46bdf3f，分支 test/core-completion-pond-milestone-and-notif-stores-edge-guard。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| src/core/DailyCompletionStore.js | 发现 2 处边界问题，已最小修复：当日总分钟求和溢出为 Infinity；无存储 / 写失败时 getTodaySessions 返回的行是内存对象本身，调用方可改写。其余稳健：损坏 JSON 回退内存；存储中 Infinity / 负数 / 非正分钟 / 非有限 completedAt 的行被丢弃；Infinity / NaN / 负数入参拒写；原型样式 dateKey 只当作另一天处理并重置为今天，不污染原型；配额失败保留运行期记录，恢复写入后一起落盘；getItem 抛错不外抛。 |
| src/core/PracticeDaysStore.js | 发现 1 处真实 P2，已最小修复：分钟累加溢出后写成 null。其余稳健：损坏 JSON 回退后可继续记录；非法日期键与非对象行跳过；legacy 字符串与对象行同一天合并不重复计；Infinity / NaN / 负数 markToday 只点亮当天加 0；超过 90 条裁掉最旧；配额失败保留内存；getLastNDays 非法参数返回 []。 |
| src/core/RitualCompletionStore.js | 发现 2 处边界问题，已最小修复：非字符串 meta.at 落盘成空时间戳；数组 selections 被存成下标键。其余稳健：原型键 ritualId（__proto__ / constructor）被 isRitualId 拒绝；selections 中的 __proto__ 作为自有键保存，不改原型；损坏 JSON 回空；超过 maxEntries 从头部裁剪；配额失败保留内存。 |
| src/core/LotusPondStore.js | 发现 1 处真实 P2，已最小修复：addMinutes 累加溢出把终身分钟清零。其余稳健：存储中 1e309 / 负数 / 字符串 / 数组 / 损坏 JSON 读为 0 或保留内存；Infinity / NaN / 负增量忽略；配额失败保留内存；getItem 抛错不外抛。 |
| src/core/MilestoneGlowStore.js | 稳健，未改代码。损坏 / 空 / 重复 / 非字符串 id 被丢弃或去重并保留首条；__proto__ / constructor 作为普通 id 存取，重复标记返回 false，不污染原型；损坏 JSON 保留运行期记录；配额失败保留内存；getRecords 返回副本；getItem 抛错不外抛。 |
| src/core/inAppNotificationStore.js | 发现 3 处边界问题，已最小修复：重复 id、读取时不裁剪超限队列、数组形态 dedupeMarks / dailyEnqueueCounts 导致去重标记丢失。其余稳健：损坏 JSON 保留内存；配额失败后 _persistDirty 保留内存新状态（Wave 10-Q 已修）；原型键不污染；getItem 抛错不外抛。 |

## 修复明细

1. LotusPondStore.addMinutes（P2）：previousMinutes + add 溢出为 Infinity 时，JSON.stringify 写成 null，下次读取归 0，终身莲池分钟被静默清零（实测 1e308 再加 1e308 → 存储 "lifetimeMinutes": null → 重载 0）。修法：求和结果非有限时保留 previousMinutes；scoreEligibleLifetimeMinutes 同样守卫。
2. PracticeDaysStore（P2）：同一天重复行合并求和、markToday 累加都可能溢出为 Infinity，落盘变 null，当天已知分钟退化为「未知」。修法：溢出时合并保留两者较大值，markToday 保留原值。
3. DailyCompletionStore.getTodayTotalMinutes：两条 1e308 分钟相加返回 Infinity。修法：累加结果非有限时跳过该项，保持有限值。
4. DailyCompletionStore.getTodaySessions：原先只浅拷贝数组。有存储且读取成功时每次重新 parse，所以看不出问题；storage 为 null 或写失败（_persistDirty）时直接返回内存行，调用方改 durationMinutes 会改到存储态。修法：逐行浅拷贝。
5. RitualCompletionStore.recordCompletion：meta.at 为数字等非字符串时，normalize 会把它变成空串，返回值和落盘值不一致，且云合并会跳过 at 为空的行。修法：meta.at 不是非空字符串时回退 now()。另外 selections 为数组时展开成 {"0": ...}，修法：数组视为无 selections。
6. InAppNotificationStore：
   - 存储中重复 id 会显示两条；markRead 只标记第一条，另一条一直未读，红点消不掉。修法：读取 / 写入时按 id 去重，保留首条，并把重复项的 readAt 带到保留项。
   - 读取时不裁剪，存储里 250 条会全部返回。修法：超过 200 条时按 createdAt 由新到旧保留 200 条（与 appendItem / 云合并的 200 上限一致）。
   - dedupeMarks / dailyEnqueueCounts 若是数组，typeof 为 object 会被原样透传；往数组上写字符串键，JSON.stringify 会丢掉，去重标记无法持久化。修法：非普通对象时重置为 {}。

## 观察项（未改代码）

- PracticeDaysStore 的日期键只校验 YYYY-MM-DD 格式，不校验日历有效性，2026-02-30 / 2026-99-99 会被保留。它们不会等于任何真实日期，不影响连续天数，但会占用 90 条窗口名额。
- MilestoneGlowStore 在存储内容是合法 JSON 但结构不符（如 {} 或 {"records": "oops"}）时会归一为空记录；损坏 JSON（解析抛错）则保留内存。属于存储本身已损坏的恢复语义。
- LotusPondStore.replaceLifetimeMinutes 传入非有限值会置 0，该方法仅供 QA / 测试使用。

## 新增测试

- src/core/completionPondMilestoneNotifStoresEdgeGuard.test.js：44 条离线边界护栏，覆盖 6 个 Store。其中 10 条回归用例在基线源码上失败，修复后通过。

## 验证记录

- Node 24.24.0 与 Node 20.20.2 定向单测（新增 + 44 个相关既有测试文件）：440/440 通过。
- npm run check:bundle-prepush：见回报。
- 未使用 mock.module，未新增 skip。
