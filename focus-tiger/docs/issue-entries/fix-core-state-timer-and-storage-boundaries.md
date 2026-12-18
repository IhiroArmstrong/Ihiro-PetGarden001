---
ledger: 核心练习状态与成长统计模块在计时回拨、非法数值、配额满（QuotaExceededError）与阶段下限边界存在静默丢数或状态污染
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/core-state-timer-and-storage-boundaries

状态：**跟进中**（未标已验；本刀为核心纯逻辑/存储层体检与零冲突修复）。基线 `origin/develop` `87faf838`。未触碰 `ISSUE_LEDGER.md`、`package.json`/`package-lock.json` 及 43 包黑名单任何文件。

## 根因

在核心练习状态与成长统计白名单模块（`FocusSession`、`LotusPondStore`、`DailyCompletionStore`、`FocusSessionEndStore`、`FocusEssenceStore`、`DailyWisdomStore`、`growthJournalStore`、`growthStateStore`、`growthStateV1`）的四大边界体检中发现以下真实缺陷：

1. **计时器与非法构造参数（`FocusSession.js`）**：
   - `resume()` 直接累加 `this._now() - this._pauseStartedAtMs`，若暂停期间系统墙钟回拨（NTP 校时 / 休眠唤醒时钟跳变），`pausedAccumulatedMs` 会变负，导致恢复后凭空多算经过时间甚至提前误判完成。
   - `constructor(targetMinutes)` 未校验 `NaN` / `0` / 负数 / `Infinity`，导致 `getFocusLevel()` 返回 `NaN` 或恒为 `0`、`resolveTimedAwardMinutes()` 返回非法值。
2. **存储配额满（`QuotaExceededError`）与损坏 JSON 覆盖内存真值**：
   - `LotusPondStore`、`DailyCompletionStore`、`FocusSessionEndStore`、`DailyWisdomStore` 在 `_write` 捕获 `setItem` 异常保留内存态后，下一次 `_read` 立即从旧 `storage` 读回过期值或 `null` 覆盖 `_memoryState`，导致当次练习分钟数、当日完成记录或当日语录锁定静默丢失；`LotusPondStore` 与 `DailyWisdomStore` 未拦截数组 `[]` 等损坏载荷。
   - `FocusEssenceStore` 的 `nonNegInt(Infinity)` 返回 `Infinity`（序列化成 `null` 导致重载后精华归零），且跨午夜遇到 `QuotaExceededError` / `SecurityError` / 损坏 JSON 时直接重置为 `emptyFocusEssenceWallet(today)` 抹掉 `essenceTotal`。
   - `growthStateStore.writeGrowthStatePersisted` 调用静默吞异常的 `setStorage`，导致配额满时永远返回 `true`、`addAuthorizedGrowthGoal` 永远无法返回 `persist-failed`。
3. **成长状态读模型与非法日期/数值边界（`growthStateV1.js`、`growthJournalStore.js`）**：
   - `readGrowthStateV1` 未对 `eligibleMinutes` / `lifetimeMinutes` 做 `Number.isFinite` 校验，传入 `Infinity` 时直接跳到 `integrated`；省略 `stageFloor` 时未回读持久化阶段下限 `GROWTH_JOURNEY_STAGE_FLOOR_KEY`；传入非法 `Date` 时 `toISOString()` 抛未捕获 `RangeError`；自定义 `input.storage` 未透传给 `readGrowthStatePersisted`。
   - `growthJournalStore.isoNow` 在传入非法 `Date` 时抛未捕获 `RangeError`。

## 改动

- `focus-tiger/src/core/FocusSession.js`：构造参数按 `[1, 90]` 有限正整数归一化（非法回退 25）；`resume()` 对暂停时长差值做 `Math.max(0, delta)` 非负钳制；`getElapsedSeconds()` 增加有限时间戳守卫。
- `focus-tiger/src/core/LotusPondStore.js`、`DailyCompletionStore.js`、`FocusSessionEndStore.js`、`DailyWisdomStore.js`：引入 `_persistDirty` 脏标记防止配额满后下一次读操作用过期存储覆盖内存真值（`reloadFromStorage()` 显式重置）；过滤数组/非法类型/非正时间戳损坏载荷。
- `focus-tiger/src/core/FocusEssenceStore.js`：`nonNegInt` 增加 `Number.isFinite` 守卫；引入 `_persistDirty` 并在跨午夜/存储异常时基于内存钱包滚动，保留 `essenceTotal`。
- `focus-tiger/src/core/growthJournal/growthJournalStore.js`：`isoNow` 校验 `Date` 有效性，避免非法日期抛 `RangeError`。
- `focus-tiger/src/core/growthState/growthStateStore.js`：`writeGrowthStatePersisted` 直接在 `try/catch` 内写 `localStorage.setItem` 以准确返回失败状态；`normalizeGrowthStatePersisted` 对时间戳做有限值守卫；`readGrowthStatePersisted` 支持可选 `storage` 参数。
- `focus-tiger/src/core/growthState/growthStateV1.js`：增加 `nonNegFiniteInt` 与有效 `Date` 守卫；透传 `storage`；省略 `stageFloor` 时回读持久化阶段下限。
- `focus-tiger/src/core/coreStateStorageBoundaries.test.js`（新增）：11 条单测覆盖四大边界场景。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/core/DailyCompletionStore.test.js src/core/FocusSession.test.js src/core/LotusPondStore.test.js src/core/focusEssenceAward.test.js src/core/dailyWisdom.test.js src/core/growthJournal/growthJournalStore.test.js src/core/growthState/growthStateV1.test.js src/core/coreStateStorageBoundaries.test.js` | 73/73 通过 |
| `node --test src/core/scenario-smoke.test.js src/core/focusSitAdjust.test.js src/core/dormantIdle.test.js src/core/HonestyCheckInController.test.js` | 全部通过 |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build`（测完即删 `dist/`） | 成功 |
