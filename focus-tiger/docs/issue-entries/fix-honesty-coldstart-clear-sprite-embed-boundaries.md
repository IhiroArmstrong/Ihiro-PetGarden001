---
ledger: Wave 11-P 冷启动会话、用户数据清除、精灵仲裁、偏好嵌入与漏斗上报边界修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

对 Wave 11-P 白名单 10 个核心文件完成逐文件边界体检，定位并修复其中 8 个文件的 P1 缺陷（`HonestyBridgeStore.js` 与 `localStorageCapacityAudit.js` 无实锤缺陷未改动）：

1. `coldStartGoalSessionRuntime.js`：`beginDirectSit` 与 `beginMicroRitualMinutes` 拒绝非有限/非正数 `minutes` 及非法 `mode`，防止以损坏时长进入会话状态。
2. `focusTigerUserDataClear.js`：默认 `localStorage`/`sessionStorage` 解析纳入 `try/catch` 并隔离三步清理异常，防止受限环境 `SecurityError` 中断 `sessionStorage` 与 `inputRhythm` 清理。
3. `entrySignalDiscoveryIdlePass.js`：`normalizeDiscoveryIdlePass` 与 `noteIdleVisit` 补充 `Number.isFinite`、非数组与字符串校验，阻断 `Infinity`/`NaN` 永久误判 resting 或每帧递增 `streak`。
4. `debugScenarioReset.js`：`getScenarioResetPlan` 改用自有属性查找阻断原型链键；`detectFlowerWelcomeQuotaMismatch` 与 `applyScenarioReset` 安全获取默认 storage，避免 `SecurityError` 未捕获中断重置。
5. `spriteChannelArbitration.js`：`normalizeSpriteChannelContext` 与 `arbitrateSpriteChannel` 兜底 `null` 上下文、无效 `Date` 及非有限 `idleMs`（如 `Infinity` 导致休眠判定失效）。
6. `eveningPracticeFacts.js`：`isQualifyingEveningEndLocalTime` 校验 `hour ∈ [0,23]` 与 `minute ∈ [0,59]`；自然日校验拦截 `2026-02-31` 等非法日期；`countLateEveningDaysInWindow` 兜底空状态；关闭同意时即使移除同意键失败仍继续清理事实账本并返回真实结果。
7. `preferenceSheetEmbed.js`：`shouldEmbedPreferenceInSheet` 与 `queryPreferenceSheetPanel` 改用自有属性查找阻断原型链键；`wirePreferenceSheetEmbedClose` 通过 `WeakMap` 支持覆盖回调与幂等解绑避免监听泄漏；无 `document`/`HTMLElement` 环境下安全退避。
8. `monetizationFunnelUpload.js`：`sanitizeMonetizationFunnelEvents` 修复 `max <= 0`/`NaN` 触发 `.slice(-0)` 返回全量事件的问题；`flushMonetizationFunnelUpload` 安全获取默认 `localStorage`、兜底无效 `Date` 与非有限 `throttleMs`，`scheduleMonetizationFunnelUploadAfterRecord` 吞掉异步异常防 `unhandledRejection`。

新增 TDD 回归 `src/core/wave11p-honesty-coldstart-sprite-embed-boundaries.test.js`（8 条），19 个相关单测文件 118/118 通过；待后续合入与人工验收。
