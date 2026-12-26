---
ledger: 首包静坐会话与温和提醒控制器健壮性审计
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/session-and-reminder-controllers-resilience

基线：`origin/develop` `e5e83e7d6`。纯 `src/core/` 代码 + 离线 Node 单测（不跑 Playwright / 浏览器）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/FocusSession.js` | **发现并最小修复真实漏点**（注入时钟读到 `NaN` 或抛错时）：① `pause()` 时时钟为 `NaN`，`_pauseStartedAtMs` 记成 `NaN`，暂停期间经过时长继续随墙钟增长（实测暂停前 30s，暂停中变成 100s），`resume()` 也不扣暂停段。② `resume()` 时时钟为 `NaN`，暂停段按 0 计，暂停的 10s 被算进练习时长。③ `start()` 时时钟为 `NaN`，`startedAtMs` 一直是 `NaN`，时钟恢复后经过时长永远停在 0，永远无法达标。④ 注入时钟抛错时 `pause` / `getElapsedSeconds` / `hasReachedTarget` / `resume` 直接向外抛。修法：时钟读取统一走内部安全读取（抛错或非数字视为非有限）；暂停时时钟不可用则记下暂停瞬间的经过时长（用最近一次有限读数估算）并在暂停期间冻结；恢复时时钟不可用或暂停起点不可用时，等下一次有限读数再补扣暂停段；开表时时钟不可用则在第一次有限读数处重新锚定起点。时钟正常时的暂停 / 恢复 / 回拨 / 前跳 / 重复调用行为不变（既有 edge guard 全绿）。`FocusSession` 自身没有定时器，也不触发完成回调，重复 start/pause/resume/stop 原本就幂等或安全重置。 |
| `src/core/SessionEndFlow.js` | **发现并最小修复**：① `onSessionEnded(null)` 因默认参数只对 `undefined` 生效而抛 `TypeError`；改为 `null` / 非对象按空选项处理。② `onDone` 中注入的 `now()` 抛错会向外抛，导致反思不落盘；改为回落 `Date.now()`。重复 `onSessionEnded` 会清掉前一个待触发定时器只打开一次反思，`cancelPending` 幂等且能拦掉迟到打开，`reflectionMoment.open` 抛错已被隔离，存储异常由 `getStorage` / `setStorage` 吞掉，这些原本稳健。 |
| `src/core/MindfulReminderController.js` | **发现并最小修复**：① `handleAttentionReturn(null / undefined / 原始值)` 读取 `event.displayEligible` 抛 `TypeError`；改为按空事件处理（会话中且未抑制离开提醒时只记一次候选离开，不展示）。② 上一次会话结束后，`startSession()` 遇到注入时钟抛错会向外抛且会话开不起来；`stopSession()` 时钟抛错会在清掉 `attentionAway` 等状态之前中断。改为安全读取时钟，停止时照常完成收尾。③ `update()` 中墙钟读取函数抛错会向外抛；改为忽略本次读数。非有限 / 负数 delta、停止后的迟到 `update`、每会话一次的 mindful / Re-focus 原本稳健。本控制器不持有定时器或监听器。 |
| `src/core/InAppReminderBannerController.js` | **发现并最小修复**：`resolve(candidate, null)` 与 `new InAppReminderBannerController(null)` 抛 `TypeError`；改为按默认值处理。纯页面会话状态机，不读写存储、不持有定时器；dismiss 粘性、suppress / defer 策略原本稳健。 |
| `src/core/ReminderQuotaManager.js` | **发现并最小修复**：注入的 `now()` 抛错时构造函数与 `tryConsume` / `getRemaining` / `getState` 向外抛；改为回落当前时间。存储读写抛错、损坏 JSON、错误类型、跨午夜重置原本已温和降级到内存并保持额度约束。 |

## 新增 / 修改文件

- 修改：`src/core/FocusSession.js`、`src/core/SessionEndFlow.js`、`src/core/MindfulReminderController.js`、`src/core/InAppReminderBannerController.js`、`src/core/ReminderQuotaManager.js`
- 新增：`src/core/sessionAndReminderControllersResilience.test.js`（14 条）
- 新增：本条目

公开导出、返回结构与正常时钟下的既有行为不变。未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。
