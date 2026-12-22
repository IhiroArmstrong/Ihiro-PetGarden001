# test/core-session-completion-chrome-and-notification-edge-guard — 专注结束反馈 / 外壳同步 / 实测时长 / 系统通知 / 会话临在核心模块边界审计与补测

- 基线：`origin/develop` `7d81d0aeb`
- 执行：Fixie-修复丙（Grokie 派单）
- 状态：代码审计 + 离线单测已完成，已打 bundle 待 Grokie 汇总；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、任何既有源码 / 测试文件、`/workspace/next-batch-bundles/` 中已有 bundle 占用的文件。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/session-completion-feedback.js` | 稳健。里程碑金辉优先于首日庆祝与轻量池，且压过 `lightCompleteBias`；`preferMilestoneGlow` 但未给 `startMilestoneGlow` 函数时安全回落到既有分支；未知 / 原型键 bias 被忽略；非有限或越界 `random` 仍选出一个轻量池键并带 dissolve 与 `onComplete`。无真实 P2。 |
| `src/core/sessionChromeSync.js` | 基本稳健。重复 resync 幂等；可选 UI（ritual / picker / mustard / micro / bridge）为 null 时均有可选链；`completionPending` 禁用选项与 Sit/Rise；FOCUSING 隐藏 Honesty 入口。观察项（未改）：`getPostSessionOverlaySources` 中 `getArrivalPractice().isOpen()` / `getReflectionMoment().isOpen()` 未用可选链，若二者为 null 会抛错；但 `main.js` 中 `reflectionMoment` 在 chrome sync 创建前已构造，`mountArrivalPractice` 在创建后同步执行，期间没有顶层 resync 调用，生产路径不可达，不构成真实 P2。 |
| `src/core/sessionEndObservedDuration.js` | 稳健。NaN / ±Infinity / 负数 / nullish / 非数字字符串均返回 null；低于 30 秒下限返回 null；24h 上限输出有限整分钟且无 NaN / 残留占位符；zh / ja 插值正常。观察项（未改）：`formatCompanionChannelLine` 若返回 null，后续 `line.trim()` 会抛错；但该 subtype 的冻结文案来自内置字典（该键不在 UI copy slice 白名单），线上恒为非空字符串，不可达。无真实 P2。 |
| `src/core/sessionEndSystemNotification.js` | 基本稳健。缺 Notification API → unsupported；权限已决直接返回；请求权限同步 / 异步抛错 → denied；桌面 IPC 拒绝、Web 构造器抛错、null payload 均被捕获返回 false；`desktopShell` getter 抛错由 `getDesktopShellBridge` 兜住；可见性快照只在桌面运行时读壳，IPC 抛错回 false。观察项（未改）：① 桌面壳 `showSessionEndNotification` resolve `false`（系统不支持通知 / 标题为空）时渲染侧仍返回 `true`，但唯一调用方 `maybeNotifySessionEndSystem` 忽略返回值，无用户可见影响；② `shouldOfferSessionEndSystemNotification(null)` 会抛错，但调用方传入的是 `readSessionEndVisibilitySnapshot` 返回的对象，不可达。无真实 P2。 |
| `src/core/sessionPresenceConsumers.js` | 稳健。原型键 / 未知 / 非字符串标签均落到中性默认（reflect、无 CAW、无 bias）；返回数组冻结；首选 whisper 不可播时顺延，全不可播回 reflect。观察项（未改）：注入的 `isPlayable` 抛错会向上抛，但 `main.js` 调用时不传 opts，使用默认集合查询。任务描述中的「退订 / 回调注册」在本模块不存在（它是纯映射函数）。无真实 P2。 |
| `src/core/sessionPresenceSummary.js` | 基本稳健。空 / 非数组离开流归零；非有限、非正、字符串离开时长被过滤；原型键 companionMode 回 `stay`；负数时长钳 0；损坏 JSON / 非数组 / 抛错 storage 读为空；外来键、null summary、配额失败的写入被忽略或吞掉；ring 上限 40；时钟回拨时未结束的离开按 0 处理；begin 前 / finalize 后的事件被忽略。观察项（未改）：① `actualSeconds: Infinity` 会透传为 `Infinity`，但来源 `FocusSession.getElapsedSeconds()` 已过滤非有限时钟；② 注入的 `log` 抛错会让 `finalize` 在已重置内存后抛出，默认 `console.log` 不抛。均为影子日志，标签不进 UI。无真实 P2。 |

## 新增离线单测

- `focus-tiger/src/core/sessionCompletionChromeNotificationEdgeGuard.test.js`：42 例，覆盖 6 个模块；存储键只用导出常量 `SESSION_PRESENCE_RING_STORAGE_KEY` 或合成非 `focus-tiger.` 键，无 `focus-tiger.*.v1` 字面量；无 `.skip` / `.only`；兼容 Node 20 与 Node 24。

## 验证

- Node 24.24.0 与 Node 20.20.2：新测试 + 既有 `session-completion-feedback` / `sessionChromeSync` / `sessionEndObservedDuration` / `sessionEndSystemNotification` / `sessionPresenceConsumers` / `sessionPresenceSummary` / `boot/boot-session-chrome` 测试 + `localStateKeyLiteralScan.test.js` 均 102/102 通过。
- `npm run check:bundle-prepush`：见回报。

## 改动文件

- `focus-tiger/src/core/sessionCompletionChromeNotificationEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-core-session-completion-chrome-and-notification-edge-guard.md`
