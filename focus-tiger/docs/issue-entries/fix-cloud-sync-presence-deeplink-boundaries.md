---
ledger: Wave 11-E 云端 API 客户端、同步上传、在场轮询、深链与桌面更新器边界体检修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/cloud-sync-presence-deeplink-boundaries

## 本支范围与定位结论（基线 `87faf838`）

对 13 个白名单文件逐一完成超时/中止/定时器清理、并发竞态与存储边界体检：11 个文件存在明确的 P0/P1 实锤缺陷并已完成最小化修复；其余 2 个文件（`guidedMeditationMediaVerify.js`、`spriteChannelArbitration.js`）未发现实锤缺陷，保持零改动。

### 修复清单（11 个源码文件）

1. `focus-tiger/src/core/cloudApiClient.js`
   - `postCloudJsonOnce` 中 `...init` 覆盖默认 `headers` 导致传入自定义头时丢失 `content-type: application/json`；调整为先展开 `...init` 再合并 `headers`。
   - `postCloudJson` 超时仅 reject 未中止底层 `fetch`；接入 `AbortController`（兼容外部 `init.signal` 转发）并在 `finally` 清理计时器与监听。
2. `focus-tiger/src/core/desktopShellDeepLinks.js`
   - `attachDesktopShellDeepLinks` 注册的 `visibilitychange` / `focus` / IPC 订阅与 2500ms `setInterval` 无释放入口；补充幂等 `detach` 清理函数。
   - `deps.resumeCheckout` 返回 rejected Promise 时会触发未捕获拒绝；改为安全吞错而不改变同步调用时序。
3. `focus-tiger/src/core/desktopUpdaterAttach.js`
   - 启动延迟 `setTimeout(..., 2500)` 未在 `dispose()` 清理，且 `check()` / `download()` / `skip()` 等异步回调缺少 `disposed` 守卫与 `catch`；补齐计时器回收、销毁后拦截、IPC 异常捕获与非函数 `unsubState` 兜底。
   - `progressPercent` 将非有限数值（如 `NaN`）原样写入 UI 状态；改为 `Number.isFinite` 校验并回退 `null`。
4. `focus-tiger/src/core/growthMetricsConfigSync.js`
   - `waitUntilCanApply` 遇到 `NaN` / 非有限 `waitMs` 时 `Date.now() - started >= waitMs` 恒假导致死循环；改为有限非负校验。
   - 为 `prefetchGrowthMetricsConfig` 增加 `syncGeneration` 代际守卫，防止并发或 `reset` 后陈旧响应覆盖状态；`withTimeout` 补充非有限 `ms` 兜底。
5. `focus-tiger/src/core/guidedMeditationScriptEngine.js`
   - `speak()` 若在返回前同步触发 `onFinished()`，后续 `speakTimeoutId = setTimeoutFn(...)` 会覆写下一句句柄并泄漏计时器；在 `speak()` 返回后增加 `if (gen !== generation) return`。
   - `skip(delta)` 未截断小数或过滤非有限值、`beginSilence` 未过滤非有限 `pauseSec`；补齐有限整数与非负有限值守卫。
6. `focus-tiger/src/core/practiceBackup/practiceBackupSync.js`
   - `flushPracticeBackupUpload` 在 `try/finally` 外设置 `inFlight = true`，存储序列化或写入抛错会永久锁死 `inFlight`；收归 `try/finally` 内。
   - 新增 `optInEpoch` 并在 `disablePracticeBackupAndDeleteCloud` 时取消挂起 `debounceTimer` / `restoreRetryTimer`，防止在途上传/恢复响应写回旧 `state` 复活已删除的备份授权。
   - 补齐 `localStorage` 访问 `SecurityError` 兜底。
7. `focus-tiger/src/core/practiceDeepLinkWebHost.js`
   - `defer` 态启动的 400ms 轮询无外部释放入口，且 `startSitArrival()` 抛错会跳过 `finish()` 导致无限重试；补充 `dispose` 并用 `try/finally` 保证 `finish()`。
8. `focus-tiger/src/core/quietTogetherPresence.js`
   - `startLanternIdleObserverPeek` 重启后在途旧 `runIdleObserverPeekTick` 会覆写新计时器；引入 `idleObserverGen` 代际守卫。
   - `sendHeartbeat` 在 `await` 后校验 `sessionId` 未变更，防止 `stopLanternHeartbeat` 后的陈旧心跳覆盖最新在场人数；补齐 `localStorage` `SecurityError` 兜底。
9. `focus-tiger/src/core/t54ResearchUpload.js`
   - `flushT54ResearchIngest` 缺少 `ingestInFlight` 并发守卫导致指纹落盘前重复 POST；补齐 `inFlight` 锁与 `localStorage` `SecurityError` 兜底。
10. `focus-tiger/src/core/tasteLayerSync.js`
    - `flushPendingTasteLayerApply` 落盘延迟 overlay 时未调用 `markTaste*CloudOk()` 且未清理 `flushTimer`；补齐确认标记与计时器清理。
    - `parseCompanionChannelCopyOverlay` 缺少 `try/catch`、`prefetchTasteLayer` 缺少 `syncGeneration` 守卫、`waitUntilCanApply` / `withTimeout` 未过滤非有限数值；一并补齐。
11. `focus-tiger/src/core/ypePersonalizationSync.js`
    - `busy && retry` 调度 `setTimeout` 未保存句柄且丢失 `getBaseUrl`；改为受控 `busyRetryTimer` 并透传 `getBaseUrl`。
    - 新增 `consentEpoch`，在 `onYpeCloudPersonalizationConsentDisabled` 时清理 `debounceTimer` / `busyRetryTimer`，防止在途 ingest 完成后向本地写回已废弃的缓存 Pack；补齐 `localStorage` `SecurityError` 兜底。

### 回归单测

- 新增 `focus-tiger/src/core/cloudSyncPresenceDeeplinkBoundaries.test.js`（12 条 TDD 回归，覆盖上述 11 个文件）。

## 不要改（已遵守）

- 仅改动白名单内 11 个源码文件 + 1 个新增单测文件 + 本旁路记录。
- 未碰 `package.json` / `package-lock.json` / `ISSUE_LEDGER.md` / UI 文件及任何白名单外文件。
- 不 push、不开 PR、不标已验。
