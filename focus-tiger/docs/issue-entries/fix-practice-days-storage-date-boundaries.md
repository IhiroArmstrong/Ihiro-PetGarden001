---
ledger: 练习天数、仪式完成、提醒配额与通用存储/日期工具在配额满回读覆写、非法日限额绕过与非法日期键边界存在静默丢数或状态污染
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/practice-days-storage-date-boundaries

状态：**跟进中**（未标已验；本刀为练习天数 / 仪式完成 / 提醒配额 / 通用存储与日期工具边界体检与零冲突修复）。基线 `origin/develop` `87faf838`。未触碰 `ISSUE_LEDGER.md`、`package.json`/`package-lock.json`、47 包黑名单及乙 Wave 10-C / 丙 Wave 10-N 任何文件。

## 根因

在白名单模块（`PracticeDaysStore`、`RitualCompletionStore`、`ReminderQuotaManager`、`MilestoneGlowStore`、`awakenCheckInStore`、`Storage.js`、`localDate.js` 等）边界体检中发现以下真实缺陷：

1. **存储配额满（`QuotaExceededError`）后下一次读操作用旧存储覆盖内存真值**：
   - `PracticeDaysStore`、`RitualCompletionStore`、`ReminderQuotaManager`、`MilestoneGlowStore` 在 `setItem` 失败后仍保留内存态，但下一次 `_read` / `_readState` 立即从过期 `storage` 读回旧值覆盖，导致当次练习分钟数、仪式完成记录、提醒扣减计数或 MilestoneGlow 领取状态静默丢失（与 Wave 10-K 同根因）。
2. **提醒配额非法 `dailyLimit` 绕过上限**：
   - `ReminderQuotaManager` 构造未校验 `NaN` / `Infinity` / 负数；`state.count >= NaN` 恒为 false，可无限 `tryConsume`。
3. **通用日期键与觉醒打卡日键**：
   - `getLocalDateKey` 对 `null` 抛 `TypeError`，对 `Invalid Date` 写出 `NaN-NaN-NaN`，可污染练习天数 / 配额日键；`awakenCheckInStore.localDayKey` 重复实现且同样脆弱。
4. **`Storage.setStorage` 失败语义**：
   - `setStorage` 静默吞掉写入异常且不返回值，导致 `appendAwakenCheckIn` 的 try/catch 永不触发、恒返回 `true`，误报持久化成功。

`SessionIntentionStore` / `OnboardingHintsStore` / `appVersionCheck` 体检未发现同等 P0/P1（OnboardingHints 进程内 cache 不回读覆写；appVersionCheck 对畸形 manifest 已安全兜底）。

## 改动

- `focus-tiger/src/core/PracticeDaysStore.js`、`RitualCompletionStore.js`、`ReminderQuotaManager.js`、`MilestoneGlowStore.js`：引入 `_persistDirty` 脏标记；`writeRitualCompletionState` 返回是否写入成功。
- `focus-tiger/src/core/ReminderQuotaManager.js`：`dailyLimit` 按有限非负整数归一化，非法回退 `SHARED_DAILY_REMINDER_LIMIT`。
- `focus-tiger/src/utils/localDate.js`：非法 `Date` / `null` / 非日期入参回退当前本地时刻。
- `focus-tiger/src/core/awakenCheckInStore.js`：`localDayKey` 委托 `getLocalDateKey`；`appendAwakenCheckIn` 根据 `setStorage` 返回值报告失败。
- `focus-tiger/src/utils/Storage.js`：`setStorage` 成功返回 `true`、失败返回 `false`（正常成功路径副作用不变）。
- `focus-tiger/src/core/practiceDaysStorageDateBoundaries.test.js`（新增）：覆盖上述边界。

## 验证命令

| 命令 | 结果 |
|---|---|
| 白名单相关单测（含新增边界测） | 见提交说明 |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build`（测完即删 `dist/`） | 成功 |

## 合入后二期观察

- （无本刀白名单外必须记录的阻断项；47 包与 Wave 10-C/N 禁改文件未越界。）
