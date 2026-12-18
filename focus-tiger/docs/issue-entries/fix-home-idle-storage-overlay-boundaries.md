---
ledger: 首页闲置存储与 Overlay Escape 栈边界批量体检修复（Wave 11-I）
kind: progress
status: 跟进中
updated: 2026-12-18
---

对首页/闲置状态、本地存储清理与 Overlay Escape 栈白名单 13 个核心文件完成逐文件 P0/P1 边界体检，定位并修复 10 个文件中的实锤缺陷（其余 3 个文件 `focusTigerUserDataClear.js`、`localStateKeyLiteralScan.js`、`localStorageCapacityAudit.js` 无缺陷未改动）：

- `homeLayoutV2PracticeHooks.js`：`recordLastHomePracticeFromDefaultStorage` 补齐 `localStorage` getter `SecurityError` 兜底，避免受限环境下中断 Ground Exercise 与 Five Moments 入口回调。
- `homeMemorabiliaPreview.js`：尊重显式 `{ storage: null }` 不再误回退到 `globalThis.localStorage`，补齐 `deps === null` 与自有属性检查。
- `idleCompanionPipGate.js`：`markIdleCompanionPipUsed` 默认参数补齐 `localStorage` `SecurityError` 兜底，`normalizeIdleCompanionPipState` 拒绝数组态输入。
- `idlePracticeBadges.js`：`isPrestigiousBadgeEntitled` 默认参数补齐 `localStorage` `SecurityError` 兜底。
- `inputRhythmProtocol.js`：`sanitizeInputRhythmLine` 拦截非有限数值（`Infinity` / `-Infinity`），归零防污染。
- `lastHomePractice.js`：补齐无 `document` 守卫、拒绝数组态 JSON、`dispatchLastHomePracticeKind` 仅在实际派发时设置待写标记并用 `try/finally` 恢复 `pointerEvents`。
- `localStateKeys.js`：`clearAllFocusTigerLocalState` 默认参数补齐 `localStorage` `SecurityError` 兜底，与 `clearDevResetSessionState` 对齐。
- `membershipDeviceCredential.js`：拒绝数组态输入；`writeMembershipDeviceCredential` 与 `persistMembershipDeviceCredentialFromBody` 在无存储、`QuotaExceededError` 或静默丢写（写后回读不匹配）时准确返回 `false`。
- `openEndedNudgePreference.js`：拒绝数组态 JSON，并在 `setOpenEndedNudgeEnabled` 补齐写后回读校验，静默丢写时返回 `saved: false`。
- `overlayEscapeStack.js`：`dispatchOverlayEscape` 守卫空事件、先阻断冒泡再隔离异常处理器并移除损坏顶层防卡死；`pushOverlayEscapeLayer` 同 `id` 去重防泄漏；新增 `detachOverlayEscapeListener` 并在测试复位中解绑监听。

新增 TDD 回归单测 `src/core/homeIdleStorageOverlayBoundaries.test.js`（10 条），相关 28 个单测文件 185/185 通过。人工验收仍待。
