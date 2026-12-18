---
ledger: Wave 11-J 偏好/在场信号/快捷键/练习配方与备份对账存储边界体检修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/prefs-presence-shortcuts-recipe-storage-boundaries

状态：**跟进中**（未标已验）。基线 `origin/develop` `87faf838b6a380f737643134c88e61434076db81`。仅在 Wave 11-J 指定的 13 个白名单源码文件内体检并精准修复实锤 P1 缺陷；其中 10 个文件发现并修复明确缺陷，3 个文件（`emailJourneyEmptyLibrary.js`、`practiceDeepLinkParse.js`、`practiceDeepLinkSessionMinutes.js`）无缺陷未改动。未碰 `ISSUE_LEDGER.md`、`package.json`/`package-lock.json`、UI 文件或白名单外文件。

## 根因与改动

1. `focus-tiger/src/core/practiceBackup/practiceBackupDailyCompletionReconcile.js`：校验 `now` 为有效 `Date`、拦截非有限或非正 `totalMinutes`，并在 `recordCompletion` 后通过新 `DailyCompletionStore` 实例回读存储校验持久成功，避免 `QuotaExceededError` 时误报 `reconciled: true`。
2. `focus-tiger/src/core/prefStateResolver.js`：`resolveStore(null)` 显式尊重 `null` 存储不回退全局 `localStorage`；拒绝数组态输入；`resolveHabitualFocusMinutesFromPicks` 跳过 `null`/无有限分钟数的损坏项避免伪造默认 10 分钟习惯；`describeHabitualHighlightConsent` 防御空项；`setHabitualHighlightConsent` 与 `noteFocusDurationChipChosen` 校验 `Number.isFinite(Number(at))` 防止 `Infinity` 被写入后静默丢弃。
3. `focus-tiger/src/core/presenceSignalsDelete.js`：`writeReflectionBundles` 返回布尔持久状态，`deletePresenceSession` / `deletePresenceSignalById` / `deleteLegacyReflectionSession` 校验写入结果并在 `QuotaExceededError`/`SecurityError` 时返回 `{ ok: false, reason: 'storage_write_failed' }`；`legacyReflectionSignalsForBundle` 防御空行。
4. `focus-tiger/src/core/presenceSignalsGate.js`：`summarizePresenceEmotionTags` 校验合法标签并结合 `Object.hasOwn` 防御 `toString`/`constructor` 等原型链键污染与空项；`freeTextRetentionCutoffMs` 与 `presenceSignalWindowBounds` 拦截非有限天数与非法 `Date`；`appendPresenceSignal` 校验合法 `source`；`writePresenceSignals` 返回布尔值；拒绝数组态 state 并防御空行。
5. `focus-tiger/src/core/proCheckout.js`：将 `confirmProReturnQuery` 默认参数中直接访问 `globalThis.localStorage` 改为 `try/catch` 惰性解析且尊重显式 `storage: null`，修复受限环境同步抛 `SecurityError`；兜底 `getSearch()` 异常并 `trim` `periodEndsAt`。
6. `focus-tiger/src/core/productKeyboardShortcuts.js`：将 `lastSpaceAt` 初值改为 `-Infinity`（修复 `now() < debounceMs` 时首次空格键被误吞）、归一化非有限 `debounceMs`、防御缺失 `document` 与空 `gates`/`event`、幂等化 unbind 解绑函数。
7. `focus-tiger/src/core/quietTogetherPreference.js`：`setQuietTogetherEnabled` 尊重显式 `storage: null` 不误写全局 `localStorage`；拒绝数组态输入；隔离 `dispatch` 回调异常。
8. `focus-tiger/src/core/reminderPreference.js`：`normalizeReminderPreference` 要求 `hour`/`minute` 为数字且拒绝数组，修复 `null`/`""`/`boolean` 被 `Number()` 强转为 `0`/`1` 导致误开零点提醒；`isAtOrPastReminderTime` 防御非法 `Date` 与空偏好。
9. `focus-tiger/src/core/ritualRecipe/recipeAnalytics.js`：`resolveStorage` 尊重显式 `storage: null`；`sanitizeRecipeAnalyticsProps` 使用 `Object.create(null)` 防原型污染并过滤非字符串 `fields_changed`；`trackRecipeEvent` 隔离抛出异常的 `sink`；拒绝数组态 opt-in。
10. `focus-tiger/src/core/ritualRecipe/ritualRecipeSchema.js`：`migrateAndNormalizeRecipe` 严格要求 `schemaVersion` 为正整数（拒绝 `null`/`""`/`false`/`0`/`-1`/`0.5`）且 5 个 moment 均为纯对象；`generateRitualRecipeId` 捕获 `crypto.randomUUID` 异常；`noteDroppedLegacyMomentFields` 使用 `Object.hasOwn`。
11. 新增 TDD 回归单测 `focus-tiger/src/core/prefsPresenceShortcutsRecipeBoundaries.test.js`（10 条用例，修前 10/10 失败、修后全绿）。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test` 显式 38 个相关单测文件（含新增 TDD 回归） | 219/219 通过，0 失败 |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build`（测后已删 `dist/`） | 成功 |
