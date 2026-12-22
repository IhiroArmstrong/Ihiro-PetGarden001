# test/core-inapp-notification-service-ratelimit-and-bridge-edge-guard — 站内通知 6 个核心模块边界审计与补测

- 基线：`origin/develop` `7d81d0aeb`
- 执行：Fixie-修复甲（Grokie 派单，Wave F）
- 状态：离线护栏单测已完成，打成 bundle 待推；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/core/inAppNotificationStore.js`、`src/main.js`、`localeSliceModules.js`、任何既有测试文件、任何业务源码。
- 零冲突：开工前只读核对 `/workspace/next-batch-bundles/` 全部 41 个 `.bundle` 及乙/丙在途 worktree，本刀 6 个目标文件均未被占用。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/inAppNotificationBodyFormat.js` | 稳健。原型名占位符（`{constructor}`/`{__proto__}`）在无对应自有参数时原样保留；自有 `__proto__` 参数正常替换且不污染原型；非字符串参数值被 `join` 强制转字符串；数组/字符串 `bodyParams` 不抛；SYSTEM-MAINT 非字符串 subject 被忽略。观察项（未改）：直接调用 `interpolateNotificationTemplate(tpl, null)` 抛 TypeError，但 `formatInAppNotificationBody` 用 `?? {}` 兜底，生产调用方均不传 null。 |
| `src/core/inAppNotificationLiveService.js` | 稳健。未注册或注册了无 `enqueue` 的值时返回 null；无 live service 时呼吸/版本钩子为 no-op；同 ISO 周呼吸钩子去重；版本钩子忽略非字符串/空白并按 trim 后标签去重；两个延后同步入口吞掉动态 import 失败，下游 `schedule*` 以 `_timer != null` 防重复排程，网络失败/非 JSON 在下游 sync 内 try/catch。观察项（未改）：live service 的 `enqueue` 若抛错会向外传播，真实 `InAppNotificationService.enqueue` 仅在 hooks 抛错时抛（见下）。 |
| `src/core/inAppNotificationMainBridge.js` | 稳健。service/storage 为 null 时仍只记一次莲花分钟；传入未包装 impl 时不递归调用被 patch 的 runtime 方法；非函数 impl 回退 runtime 方法；莲花开放时经真实 service 入箱；pond 结果缺 `newBloomIndices` 不抛；pond 抛错向外传播且不产生通知。 |
| `src/core/inAppNotificationRateLimit.js` | 稳健。缺失/不可解析标记视为窗口打开；恰好 7 天打开、差 1ms 关闭；标记在未来（时钟回拨）时窗口关闭且不抛；非法 now 不抛；去重组合键对非字符串/空 key 回退 `default`。日上限对 NaN 返回 digest，但 store 的 `getDailyCount` 已把非有限值归 0。 |
| `src/core/inAppNotificationService.js` | 基本稳健。未知及原型名事件 id 被拒；7 天内去重、到期重开；不同 dedupeKey 互不影响；静音事件不入箱；每日 3 条上限后溢出丢弃并顺延次日（Brief T112 §5 允许「顺延次日」）；忙碌会话只抑制 toast 不影响未读点；配额失败时会话内保留且重复仍去重；损坏 JSON 回空收件箱。观察项（未改，均无生产触发路径或影响轻微）：① 持久化的去重标记若在未来（系统时钟曾被拨快后校正），该事件会被抑制到「未来标记 + 7 天」，只影响单个事件的重复提醒，不会崩溃；② `opts.now` 为 Invalid Date 或非 Date 时抛 RangeError/TypeError，生产调用方均不传 `now`；③ hooks（`onStoreChanged`/`getBusyContext` 等）抛错会在条目已写入后向外传播，重试被去重挡住，不会重复入箱。 |
| `src/core/inAppNotificationState.js` | 稳健。normalize/merge 对自有 `__proto__` 键只当数据处理，结果原型仍为 Object.prototype，无全局污染；merge 上限 200 且新到旧排序；旧副本已读、新副本未读时保持已读；冻结输入合并不抛。观察项（未改）：normalize 后的 `bodyParams` 与输入对象共享引用；normalize 不去重重复 id（merge 会去重）。 |

**结论：未发现真实 P1/P2 bug，不改业务代码，只交护栏单测。**

## 新增离线单测

- `focus-tiger/src/core/inAppNotificationServiceRateLimitBridgeEdgeGuard.test.js`（50 条，纯 Node、离线、无 Chromium）
