---
ledger: 核心练习本地存储在损坏数据、不可能日期、超范围时间戳与配额写失败回读时的边界加固
kind: progress
status: 跟进中
updated: 2026-12-26
branch: fix/core-practice-stores-storage-and-corruption-resilience
---

# fix/core-practice-stores-storage-and-corruption-resilience

基线：`origin/develop` `e5e83e7d6`。只改确有真实漏点的 store，公开导出、storage key 与既有合法数据格式不变。未标已验。

## 审计范围

- `src/core/PracticeDaysStore.js`
- `src/core/FocusSessionEndStore.js`
- `src/core/DailyCompletionStore.js`
- `src/core/HonestyBridgeStore.js`
- `src/core/SessionIntentionStore.js`
- `src/core/awakenCheckInStore.js`

## 真实漏点与修复

1. **`PracticeDaysStore.js`**：`DATE_KEY_RE` 只校验 `YYYY-MM-DD` 形状，`2026-13-45`、`2026-02-30`、`2025-02-29` 会被当成练习日保留并在读时回写。这些键不会点亮连续日，但会占用 90 条上限，并抬高 `getPracticedDateKeys().length`。迁移时改为校验真实日历日（含闰年 2 月 29 日），非法日丢弃后按既有 rewrite 逻辑落盘。
2. **`HonestyBridgeStore.js`**：`setItem` 抛 `QuotaExceededError` 后没有脏标记。若存储里已有当日 `shown: false`，下一次 `hasShownToday()` 会回读旧值，把本次运行期的 `markShown()` 还原成未展示。补 `_persistDirty`，与 `PracticeDaysStore` / `DailyCompletionStore` / `FocusSessionEndStore` 一致：写失败后本会话保留内存态，写成功后清除。
3. **`awakenCheckInStore.js`**：`normalizeCheckInRows` 接受任意 `typeof ts === 'number'`，包括 `Infinity` / `NaN` / `1e20`。`isSameLocalDay` 经 `getLocalDateKey` 把 Invalid Date 回退成今天，于是损坏的远期 mid 打卡会被算进「今日 mid 次数」。归一化丢弃非有限或超范围 `ts`；`isSameLocalDay` 对这类时间戳返回 false。写入路径原本已把非有限 / 超范围 `ts` 回退为现在，未改。

## 已稳健、仅加护栏

- `FocusSessionEndStore.js`：损坏 JSON、非正数、Infinity / NaN 已忽略；配额失败后 `_persistDirty` 保留内存。既有单测要求巨大但有限的时间戳（`Number.MAX_VALUE`）保持有限并原样读回，因此不把超出 Date 范围的有限值当成漏点，未改源码。
- `DailyCompletionStore.js`：损坏载荷、非正时长、配额回读均已稳健。`completedAt` 只要有限就会保留，分钟合计另有溢出保护，不会得到 NaN。丢弃超范围 `completedAt` 会连带丢掉该条有效分钟，未改源码。
- `SessionIntentionStore.js`：畸形 JSON、非数组、配额失败、`localStorage` getter 抛错、非有限或超范围时钟均已安全回退，未改源码。
- 六个 store 在 `localStorage` 不可用、`getItem` 抛错、畸形 JSON、`null` / 数组 / 字符串载荷时都不抛未捕获异常。`PracticeDaysStore`、`DailyCompletionStore`、`FocusSessionEndStore` 已有 `_persistDirty`，配额失败后内存态不会被旧存储覆盖。

## 新增单测

- `src/core/corePracticeStoresStorageResilience.test.js`

未标已验，待人工确认。
