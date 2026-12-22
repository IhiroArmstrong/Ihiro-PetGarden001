# test/core-orchestrators-reminders-and-honesty-controllers-edge-guard — 核心编排器 / 提醒 / Honesty 控制器边界审计与补测

- 基线：`origin/develop` `1d46bdf3fe06f65fe292d0bad28076a9595f125d`
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：离线护栏单测已完成，打包为 bundle 交 Grokie；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、`localeSliceModules.js`、任何既有测试文件、任何业务源码。
- 零冲突：`/workspace/next-batch-bundles/` 现有 32 个 bundle 改动文件共 173 个路径，与本刀 6 个目标文件交集为 0。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/AwakenCheckInOrchestrator.js` | 稳健。纯决策函数，无定时器/状态。重复同一输入决策幂等；`checkInVisible` 时并发第二次触发返回 `already-visible`；每日上限边界 `MAX-1` 放行、`MAX` 拒绝；非有限 `midCountToday` 回退读存储计数（`getStorage` 已吞损坏 JSON）；end 阶段 `already-offered` 防同会话重复。无 bug。 |
| `src/core/InterventionOrchestrator.js` | 稳健。`decide` 本身不消耗小时额度（由 `noteInviteShown` 记账）；展示后冷却 + 每小时 1 次上限生效，跨小时窗口重置；墙钟回拨时 `now < hourWindowStart` 与 `now >= lastActiveAt` 条件使冷却/窗口不锁死；非有限时钟不抛错；`stopSession` 复位状态与 extend hold。无 bug。 |
| `src/core/MindfulReminderController.js` | 稳健。无自有定时器（由外部 `update` 驱动）；`stopSession` 后 `update` / `handleAttentionReturn` 为空操作，不会延迟复活提醒；mindful 里程碑每会话只触发一次；重复 `startSession` 重置会话标志；负/NaN/Infinity delta 忽略；Active Recover 连点被冷却拦截，停止后返回 `inactive`；`onStretchDue` 返回 true 时不叠 stretch toast。无 bug。 |
| `src/core/InAppReminderBannerController.js` | 稳健。`dismiss` 幂等且在反复 resolve / busy 切换下保持隐藏，`resetPageSession` 可恢复；defer 策略的 pending 在候选变为不合格时被清掉；suppress 忙时不排队。`shouldShow` 用 `Boolean()` 判定，生产候选由 `evaluateInAppReminderBanner` 产出布尔值，不构成问题。无 bug。 |
| `src/core/HonestyCheckInController.js` | 基本稳健。时长按钮连点只启动一次呼吸；呼吸完成后 `_busy` 保持到 `endCheckInFlow`，期间入口点击/再次选择被忽略；非法时长走 abort 不记账并解锁；FOCUSING 中忽略选择，流程中 `syncDormantState` 不进 DORMANT。观察项（未改）：若 `onBreathComplete` 在已记账后再被调用一次，会走「无 pending」abort 分支，把 `_busy` 置 false 并重开时长三选一（不会重复记账）。真实 `HonestyCheckInUI` 的呼吸计时器只会触发一次，且 `hide()` 会清掉它，因此正常路径不可达，不构成真实 bug。 |
| `src/core/HonestyBridgeCtaController.js` | 稳健。重复 `onHonestyCheckInComplete` 保持单个可见桥接；Yes/No 连点只触发一次回调与一次 `onHidden`；未展示时的回答被忽略；`hide()` 未展示时不触发 `onHidden`；`onAccept` 抛错后桥接已是隐藏态，不会再次回答；`schedule` 目前未被使用（桥接立即展示），不存在延迟定时器复活。产品口径为「每次补登后都可出现」，无当日频控。无 bug。 |

## 结论

6 个模块未发现真实、可复现的 P1/P2 bug，本刀不改业务代码，只新增离线护栏单测。

## 新增离线单测

- `focus-tiger/src/core/orchestratorsRemindersHonestyEdgeGuard.test.js`（32 条，纯 Node，无 DOM / 无网络 / 无 Chromium）

## 验证

- Node 24 与 Node 20 定向单测（新增 + 6 个模块既有单测）：92/92 通过。
- `npm run check:bundle-prepush`：见回报。

## 改动文件

- `focus-tiger/src/core/orchestratorsRemindersHonestyEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-core-orchestrators-reminders-and-honesty-controllers-edge-guard.md`
