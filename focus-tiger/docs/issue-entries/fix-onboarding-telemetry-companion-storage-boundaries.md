---
ledger: Wave 11-G 引导、遥测与陪伴模块核心存储/事件/解析边界修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-G · 引导、遥测与陪伴模块存储/生命周期/解析边界修复

基线：`87faf838b6a380f737643134c88e61434076db81`；分支：`fix/onboarding-telemetry-companion-storage-boundaries`。

## 排查范围与结论（13 个白名单文件）

- **11 个文件定位并修复明确 P1 缺陷**：
  1. `src/core/IdleChromeFacade.js`：`clearAllStageClasses()` 补 `document.body?.classList` 空值守卫；`destroy()` 幂等化并置 `_destroyed`、释放 `_mq`/`_resizeTarget`，阻止销毁后残余断点回调触发。
  2. `src/core/OnboardingHintsStore.js`：`createHintsSeenStore` 与 `selectExclusiveAutoHintIds` 改用 `Object.hasOwn` 防原型链键泄漏（如 `constructor`/`toString`）；`hasTouchFirstToast` 与 `consumeTouchFirstToast` 对齐 `trim()`；拒绝数组态损坏存储。
  3. `src/core/RetentionTelemetry.js`：`calendarDaysBetween` 严格校验 `YYYY-MM-DD` 及自然日回环（拦截 `2026--01`、`2026-02-30` 等静默进位）；`noteSessionComplete` 容忍空参数且单次取 `now()`；`_read()` 仅采纳已知布尔 `emitted` 键并拒绝数组态 JSON。
  4. `src/core/SessionIntentionStore.js`：`recordIntention` 捕获受限环境 `localStorage` `SecurityError` 并校验 `now()` 返回有限合法时间戳防 `toISOString()` 抛 `RangeError`；`trimIntentions` 修复 `maxEntries <= 0` 或 `NaN` 触发 `.slice(-0)` 返回全量数组的边界缺陷。
  5. `src/core/coPracticeContractSurface.js`：显式传入的 `storage` 损坏/抛错时回退干净默认态而非泄漏全局 `localStorage`；`maxActiveInvitePauseUntilState` 与 `buildCoPracticeContractRows` 过滤非有限 `pausedUntil`/`now`。
  6. `src/core/coPracticeResearchWeeklyPayload.js`：`consent.v` 过滤 `Infinity` 防序列化为 `null`；`readResearchFlagsSnapshot` 拒绝数组态提醒存储；遍历 `ritualState.entries` 补对象守卫。
  7. `src/core/companionAddonCheckout.js`：默认 `storage` 参数包裹 `try/catch` 防 `localStorage` `SecurityError`；`getSearch()` 容忍非字符串；空白 `body.itemId` 回退至 `COMPANION_ADDON_LIFETIME_ITEM_ID`。
  8. `src/core/companionChannelCopyDisplay.js`：`formatCompanionChannelLine` 默认 `storage` 参数包裹 `try/catch` 防 `SecurityError`。
  9. `src/core/companionChannelCopyPicker.js`：`pickCompanionChannelLineFromPool` 兜底 `NaN` 随机值；`fillCompanionChannelSlots` 容忍 `null` `slots`；`readCompanionChannelRecentIds`/`rememberCompanionChannelTemplateId` 防原型链键、损坏中间节点及 `NaN` `keep` 导致历史数组失控；`resolveCompanionChannelCopy` 使用 `Object.hasOwn`。
  10. `src/core/companionEntitlement.js`：四处公开函数默认 `storage` 补 `SecurityError` 兜底；`writeCompanionEntitlementCache` 捕获 `setItem` `QuotaExceededError`/`SecurityError`、容忍非法 `now()` 与空 `patch`，`normalizeCompanionEntitlementCache` 拒绝数组。
  11. `src/core/companionMerch.js`：`companionMerchPracticeMet` 过滤 `Infinity` 防绕过候补门槛；`registerCompanionMerch` 捕获 `setItem` 异常返回 `{ ok: false, reason: 'storage-error' }`、消除二次读取空指针及非法 `Date` `RangeError`；`readCompanionMerchRecord` 拒绝数组与空白 `registeredAt`。
- **2 个文件体检无 P0/P1 缺陷（保持未改）**：
  - `src/core/HonestyBridgeStore.js`
  - `src/core/collectionsBehavioralScarcity.js`

## 验证

- 新增 TDD 回归单测 `src/core/wave11gStorageBoundaries.test.js`（修前 11/11 红，修后 11/11 绿）。
- 显式运行 25 个相关单测文件：174/174 通过，0 失败。
- `npm run audit:entry-signal-lint`、`npm run docs:check`、`npm run build` 全绿（测完已清理 `dist/`）。
