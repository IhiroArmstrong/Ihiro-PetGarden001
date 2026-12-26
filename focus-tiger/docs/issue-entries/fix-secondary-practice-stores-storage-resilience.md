---
ledger: 次级练习本地存储在损坏数据、错误形状载荷、不可能日期与配额写失败回读时的边界加固
kind: progress
status: 跟进中
updated: 2026-12-26
branch: fix/secondary-practice-stores-storage-resilience
---

# fix/secondary-practice-stores-storage-resilience

基线：`origin/develop` `e5e83e7d6`。只改确有真实漏点的 store，公开导出、storage key 与既有合法数据格式不变。未标已验。

## 审计范围

- `src/core/LotusPondStore.js`
- `src/core/FocusEssenceStore.js`
- `src/core/RitualCompletionStore.js`
- `src/core/OnboardingHintsStore.js`
- `src/core/MilestoneGlowStore.js`
- `src/core/DailyWisdomStore.js`

## 真实漏点与修复

1. **`FocusEssenceStore.js`**：`parseFocusEssenceWallet` 直接展开持久化的 `day` / `session`。若 `honestyMinted`、`microRitualGranted`、`arriveGranted` 等标记被损坏成字符串 `"false"` 之类的真值，发放逻辑会当成「已发放」而静默扣掉当天 / 当次的精进；负数或非数字的日计数也会原样出现在快照里。读取与写入时把计数归一为有限非负整数，标记只在严格 `true` 时为真；未知额外字段保持原样。
2. **`RitualCompletionStore.js`**：
   - `Date.parse('2026-02-30T…')` 会滚到 3 月 2 日而不是失败，带不可能日历日的完成记录会被算进那一周的共修研究统计，并占用 40 条短记录上限。归一化丢弃 ISO 形状但日历日不存在的 `at`（保留真实闰日 `2024-02-29`）；既有契约保留的非 ISO 字符串（如 `'t'`）不动。`recordCompletion` 收到这类 `at` 时回退为当前时间。
   - `_read` 经 `readRitualCompletionState` 读取，`getItem` 抛错或 JSON 无法解析时该函数返回空状态，会把本会话内存里的完成记录清空。改为在 store 内读取：读失败或载荷是合法 JSON 但形状不对（数组 / 字符串 / `null`）时保留内存态；键不存在仍读为空。导出的 `readRitualCompletionState` 行为不变。
3. **`MilestoneGlowStore.js`**：`_read` 对合法 JSON 但形状不对的载荷（`[]`、`"x"`、`"null"`）归一化为空记录并覆盖内存，已播放的里程碑光效可能再次出现。形状不对时保留内存态；键不存在仍读为空。
4. **`LotusPondStore.js`**：`scoreEligibleLifetimeMinutes` 只校验有限且非负。它是按日封顶后的终身分钟子集，损坏值大于 `lifetimeMinutes` 时会抬高练习得分。归一化时将其钳到不超过 `lifetimeMinutes`；合法数据（含旧版只有 lifetime 的载荷祖父化）不受影响。

## 已稳健、仅加护栏

- `OnboardingHintsStore.js`：默认读写都在 try/catch 内，`localStorage` getter 抛错、畸形 JSON、配额写失败都不抛；状态只在创建时读一次，内存态不会被旧存储覆盖；原型键不会污染。未改源码。
- `DailyWisdomStore.js`：损坏 / 非对象载荷、`getItem` 抛错时保留内存；配额失败后 `_persistDirty` 保留当日锁定。未改源码。
- 六个 store 在存储不可用、畸形 JSON、`null` / 数组 / 字符串载荷时都不抛未捕获异常。

## 新增单测

- `src/core/secondaryPracticeStoresStorageResilience.test.js`

未标已验，待人工确认。
