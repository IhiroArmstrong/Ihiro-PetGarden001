---
ledger: Wave 11-H · Focus Circle / 每日智慧 / 桌面生命周期存储与定时器边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-H · Focus Circle 与桌面生命周期边界

分支：`fix/focus-circle-wisdom-desktop-lifecycle-boundaries`，基线 `87faf838`。未 push、未开 PR、未标已验，未改 `ISSUE_LEDGER.md`。

## 本支做了什么

- `dailyWisdom.js`、`desktopCheckoutConfirm.js`、`focusCirclePeerTraces.js`、`focusCircleWasHere.js`、`focusCirclePresence.js`、`focusCircleWitness.js`、`focusCircleOnline.js`：默认参数直接读 `globalThis.localStorage`，站点存储被禁用时抛 `SecurityError`，会打断每日智慧刷新、Focus Circle 面板同伴痕迹渲染、Rise 后 was-here / witness 副作用、Idle 观察轮询与在线心跳启动。改为安全读取，拿不到存储时按 null 处理。
- `focusCircleOnline.js` `beat`：心跳请求在途期间用户退出或切换圈子，响应回来后用请求前的旧 membership 写回，导致已退出的圈子复活或新圈子被覆盖。改为响应后重读 membership，只有仍是同一 circleId + memberId 才更新 memberCount；停止后不再写回；注入的 postCircle 抛错不再变成未处理的 Promise 拒绝。
- `focusCircleWitness.js` `rememberRespondedTraceId`：写入失败（配额满）后，下次读取回到旧存储，已回应过的痕迹会在同一会话再次出现。按存储对象用 WeakMap 保留未落盘 id，读取时合并，写入并回读确认成功后清除。
- `desktopCompanionUnloadSchedule.js` `bindDesktopCompanionShellUnload`：初始 `getShellVisibility()` 是异步 IPC，若期间已收到实时可见性事件，迟到的旧快照可能覆盖它（可见时却安排 60 秒后卸载陪伴）；解绑后迟到快照也会继续生效。已收到实时事件或已解绑时忽略快照。
- 新增回归单测 `src/core/focusCircleDesktopLifecycleBoundaries.wave11h.test.js`（8 条）。

## 未改 / 二期

- `dailyZenQuote.js`：打开记录写入失败后 `hasOpenedInsightSparkToday` 回到 false，旅程日志可能漏记 insightSpark（P2）。
- `eveningPracticeFacts.js`：写入失败返回 false，调用方忽略，该晚间事实丢失（P2）；关闭同意时账本清除失败仍返回 true（P2）。
- `entrySignalDiscoveryIdlePass.js`：损坏值 `streak: Infinity` 会被当作已达 resting 阈值（P2）。
- `debugScenarioReset.js`：默认参数读存储会抛 SecurityError，但仅 DEV 调试入口且调用方传入 storage（P2）。
- `focusCircleWasHere.js`：同一天两次 Rise 在首次请求完成前会重复上报 was-here（P2，服务端按日幂等与否未核）。
- `desktopCompanionUnloadSchedule.js`：`graceMs` 为 NaN 时等同 0 延迟（P2，当前调用方不传）。
- `focusCirclePresence.js` / `focusCircleWitness.js` Idle 观察轮询在途时重启：两条链共用同一个 timer 句柄，互相清除，实测未出现重复轮询。

## 还剩什么

- 待人工验收；本片不标已验。
