# test/core-onboarding-openended-focus-and-overlay-stack-edge-guard — 引导提示 / 无定时专注 / 浮层 ESC 栈与槽位仲裁 6 个核心模块边界审计与补测

- 基线：`origin/develop` `7d81d0aeb`
- 执行：Fixie-修复甲（Grokie 派单，Wave F）
- 状态：离线护栏单测已完成，打成 bundle 待推；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、`localeSliceModules.js`、任何既有测试文件、任何业务源码。
- 零冲突：开工前只读核对 `/workspace/next-batch-bundles/` 全部 44 个 `.bundle`，本刀 6 个目标文件均未被占用。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/onboardingHintAutoSync.js` | 稳健。hints 缺失时直接返回且不 bump 访问代次；`syncing` 标志挡住 resolve/sync 回调内的重入；`resolveAutoHintIds` 或 `syncVisibleAutos` 抛错后 `finally` 释放锁，下一次同步正常；hints 缺少可选方法 `noteDiscoveryIdleVisit`/`repositionAll`/`syncDiscoveryDots` 不抛；连续同步各自排一帧 rAF，且每帧只作用于排程当时的 hints 实例。本模块无网络请求、无定时器。观察项（未改）：rAF 回调里 `repositionAll` 抛错会成为未捕获异常，属 hints 实例自身问题，不影响后续同步。 |
| `src/core/onboardingHintRegistry.js` | 基本稳健。未知 id 回退 `auto` / `null` / `undefined`；非字符串 id 不抛；派生映射冻结且与 `HINT_IDS` 一一对应、无重复 id。观察项（未改，生产不可达）：原型名 id（`constructor`/`toString`/`__proto__` 等）经普通对象查表会读到继承成员，而不是未知 id 的回退值；hint id 在生产中只来自注册表与字面量，故不构成真实 P2。未发生原型污染。 |
| `src/core/openEndedFocus.js` | 稳健。时钟回拨钳到 0；非有限 now/start 归 0 不出 NaN；非有限或负的暂停累计被忽略；超长会话钳在 24h 硬上限，奖励钳在 20h；重复 `beginOpenGap` 幂等，回拨的 gap 为 0，无 gap 时 `closeOpenGap` 原样返回；非有限 elapsed 不触发轻提醒，已展示标记去重；重启遇到 closed/非 open/null 返回 none，回拨或 NaN 的 now 不计入停机时间，到达硬上限走 auto-end。观察项（未改，未被生产调用）：`beginOpenGap(session, NaN)` 之后 `closeOpenGap` 会把 `pausedTotalMs` 写成 NaN（读取时 `finiteMs` 又归 0）；`planOpenEndedRestart` 在 `lastActiveAtMs` 为 NaN 时 `resumedSession.pausedTotalMs` 为 NaN。`beginOpenGap`/`closeOpenGap`/`planOpenEndedRestart` 目前没有生产调用方。 |
| `src/core/openEndedNudgePreference.js` | 稳健。损坏 JSON、非对象、数组回退默认开启；只有严格布尔 `false` 才关闭；读取抛错或无 storage 回退开启；存储中的自有 `__proto__` 负载不污染原型；配额抛错返回 `saved:false` 且保留旧值；静默丢写通过回读识别为 `saved:false`；关→开往返持久化正常。 |
| `src/core/overlayEscapeStack.js` | 稳健。空栈 Escape 不处理；null/非 Escape 事件忽略；LIFO 每次只关栈顶；栈顶 `dismiss` 抛错时该层被移除，下一次 Escape 能关到下一层，不会卡死；`dismiss` 先自行出栈再抛错也不会误删下层；同 id 重复注册移到栈顶，旧的 pop 不会误删新层；pop 幂等；非函数 dismiss 返回 no-op；全局捕获监听同一 document 只绑一次，document 更换时先解绑旧的，detach 幂等，无 document 时为 no-op。 |
| `src/core/overlaySlotArbitration.js` | 稳健。空输入快照默认 IDLE 且所有标志 false；JSON `__proto__` 负载不让快照继承标志、不污染原型；hide 永不显示，occupy-busy 总是允许；主视觉浮层让其他来源让位而自身不让位；专注中/完成待处理触发 session hard gate；成长卡对已打开的更高优先成长卡让位；`mustYieldTo` 无重复；未知、原型名或 undefined 来源不抛、不污染，专注中未知来源仍被 hard gate 挡住。观察项（未改）：`requestOverlaySlot(null)`、缺少 `snapshot`、以及 `buildOverlaySnapshot(null)` 会抛 TypeError，生产调用方都传对象。 |

**结论：未发现真实 P1/P2 bug，不改业务代码，只交护栏单测。**

## 新增离线单测

- `focus-tiger/src/core/onboardingOpenEndedOverlayStackEdgeGuard.test.js`（47 条，纯 Node、离线、无 Chromium）

## 验证

- Node 24 与 Node 20（v20.20.2）定向单测：新增 47 + `localStateKeyLiteralScan.test.js` 11 + 既有相关 213 = 271/271 全绿，0 skip。
- `npm run check:bundle-prepush`：8/8 通过。
