---
ledger: 置顶桥接、诚实打卡/提醒控制器与里程碑 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-honesty-reminder-controllers-and-milestone-edge-guard

基线：`origin/develop` `7d81d0aeb`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/alwaysOnTopBridge.js` | 未发现真实 P1/P2。非桌面 / 缺失 bridge / `desktopShell` getter 抛错均降级为 off；读写 IPC reject 或同步抛错均被捕获（写失败返回 `saved: false` 并回退到相反状态）；缺 `setAlwaysOnTop` 时按写失败处理；重复同值写入幂等。小观察：bridge 对象上 `isDesktop` / `getAlwaysOnTop` 自身 getter 若抛错会向外抛（`desktopShell.js` 只保护 `desktopShell` 这一层读取）；正式 preload 暴露的是普通函数属性，生产路径不可达，未改。 |
| `src/core/HonestyBridgeCtaController.js` | 未发现真实 P1/P2。展示前点 Yes/No 被忽略；展示后重复 Yes/No 只触发一次；`hide()` 重复调用只触发一次 `onHidden`；`cancelPending()` 清理残留 `_pendingTimer`；省略的可选回调回落为 no-op。当前实现展示是立即的，不再排延迟定时器，`_pendingTimer` 仅为兼容保留。 |
| `src/core/HonestyCheckInController.js` | 未发现真实 P1/P2。NaN / 负数 / 0 / Infinity / 字符串 / null 时长在呼吸结束后走 abort：不记账、非模态提示并重开时长三选一；存储配额写满由 `DailyCompletionStore` 内部吞掉并保留内存态，流程照常完成；呼吸中重复选时长被忽略；非法 `breathMs` 回落默认或夹到下限；补登流程打开期间 `applyDormantSessionDelta` 不进睡。小观察：`_onDurationSelect` 读取 `location.search` 时若 `location` getter 抛错会向外抛，且此时 `_busy` 已置 true、呼吸引导未启动，需 force 重开才能恢复；浏览器 / Electron 中 `location` 不会抛错，未改。另：成功记账后若再收到一次 `onBreathComplete` 会走 abort 并重开时长选择；UI 在完成后 `hide()` 已清掉呼吸定时器，正常路径不会二次触发，未改。 |
| `src/core/InAppReminderBannerController.js` | 未发现真实 P1/P2。null / undefined / 缺字段候选一律 hide；未知或原型名 busyPolicy 回落 suppress；重复 resolve 幂等；dismiss 在本页会话内持续生效，`resetPageSession()` 后恢复；defer 排队在候选失效时被清除。模块不持有 DOM 或定时器。 |
| `src/core/MindfulReminderController.js` | 未发现真实 P1/P2。未开始 / 已停止时 update 无效；NaN / Infinity / 负数 / 字符串 delta 被忽略；墙钟读取器返回非有限值不污染累计；mindful 提醒每会话只一次，重启后重置；配额用尽静默跳过；非活跃会话忽略返回事件；Recover 冷却按注入时钟计算，非有限时钟下剩余值仍有限。小观察：`handleAttentionReturn(undefined)` 会抛 TypeError；唯一调用方 `AttentionSignals` 总是传入事件对象，未改。 |
| `src/core/Milestone.js` | 未发现真实 P1/P2。仍为骨架：`recordSession` 对任意输入均为 no-op，`getStreakDays` / `getTotalMinutes` 恒返回 0；当前没有任何生产代码 import 该模块。 |

## 新增单测

- `src/core/honestyReminderMilestoneEdgeGuard.test.js`（32 例）

Node 20.20.2 与 Node 24 下，新测试 + `alwaysOnTopBridge` / `alwaysOnTopPolicy` / `HonestyBridgeCtaController` / `HonestyCheckInController` / `InAppReminderBannerController` / `MindfulReminderController` 既有测试 + `localStateKeyLiteralScan.test.js` 均 89/89 通过。

未标已验，待人工确认。
