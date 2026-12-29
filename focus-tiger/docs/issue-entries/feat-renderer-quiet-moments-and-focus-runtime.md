---
ledger: "#32-K2e + T150-K1g 渲染端运行时桥接：系统空闲时长驱动 Quiet Moments，Apple Focus 深链驱动焦点伴侣状态机"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #32-K2e + T150-K1g 渲染端运行时桥接（2026-12-29，Asia/Shanghai）

分支 `feat/renderer-quiet-moments-and-focus-runtime`，基线 `origin/develop` `5882ab184a2f82add103419f0c0fdedd531f1df6`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 放置位置

运行时放在 `src/boot/`，不放 `src/core/quietMoments/` 或 `src/core/focusCompanion/`：这两个核心目录的既有单测会扫描目录内所有非测试 `.js`，禁止 `setInterval` / `setTimeout`，Quiet Moments 目录还禁止 `focus-tiger.` 字样。运行时需要轮询和 window 事件，放在 boot 层可保持核心纯逻辑约束不变。

启动挂载不改 `src/main.js`（B1 基线 main.js 上限 7631 行，当前正好 7630 行），沿用 `index.html` 里独立 module bootstrap 的既有做法，新增一行 script。

## #32-K2e Quiet Moments 运行时

- 新增 `src/boot/quietMomentsRuntime.js`：`createQuietMomentsRuntime(options)`。
- 默认每 60 秒（可注入）通过 `window.desktopShell?.getSystemIdleTime?.()` 只读读取系统空闲秒数。只接受 `{ ok: true, idleSeconds }` 且为有限非负数；缺少 `desktopShell`、旧 preload、Promise 拒绝、同步抛错或异常形状都静默当作「无空闲样本」。
- 有样本时把 `idleSeconds` 交给 #32-K1a `createQuietMomentsScheduler().evaluate()`；没有样本时仍评估按时间窗口的情境，连续使用（afterLongStretch）情境因缺少样本保持安静。
- 静默时段、冷却、去重、总开关、单项开关、勿扰与全局静音都由 #32-K1a 核心判断，运行时不重复实现。
- 练习进行中（`body.focusing` 或 `window.__focusSession.isRunning()`，可注入）只调用 `sampleActivity()` 和 `preview()`（不提交），到期提醒延后到练习结束后再触发，不会被消耗。
- 到期时在 window 上派发 `focus-tiger:quiet-moments-nudge`（`detail: { trigger, result }`），并通知 `onNudge` 与 `subscribe()` 的监听者。运行时本身不渲染 UI。
- `start()` 幂等；`stop()` / `destroy()` 清除定时器并使进行中的读取失效。

## T150-K1g Apple Focus 运行时

- 新增 `src/boot/appleFocusRuntime.js`：`createAppleFocusRuntime(options)`。
- 启动时先订阅 `window.desktopShell?.onFocusDeepLink?.(cb)`，再调用 `window.desktopShell?.takePendingFocusDeepLink?.()` 取冷启动期间暂存的模式。
- 载荷再次按 4 模式白名单 `work | personal | dnd | off` 校验；也接受规范 URL 字符串并交给 T150-K1c `parseFocusDeepLink`。其余一律忽略。
- 合法模式交给 T150-K1a `createFocusCompanionStore().setMode()`；模式真正变化时派发 `focus-tiger:apple-focus-mode`（`detail: { snapshot, change }`）并通知 `subscribe()`。`getSnapshot()` 返回状态、建议、抑制标记和 work → off 提示，供下游 UI 只读使用。
- `stop()` / `destroy()` 调用 `onFocusDeepLink` 返回的取消订阅函数，并忽略之后到达的事件或暂存读取结果。

## 启动挂载

- 新增 `src/boot/boot-quiet-moments-and-focus-runtime.js`，由 `index.html` 加载。两个运行时分别 try/catch 创建，任一失败不影响另一个，也不影响应用启动。
- 重复挂载先销毁上一组实例；`beforeunload` 时清理。当前挂载暴露在 `window.__focusTigerQuietMomentsFocusRuntime`。

## 边界与后续

- 不改 `desktop/*`、`src/main.js`、核心目录、Preferences、Quiet Wisdom / Portfolio、Confide、Circle、`GrowthJourneyDetailUI.js`、`localStateKeys*`、冻结主 JSON、`localeSliceModules.js`。
- 不登记新 localStorage 键，不读写浏览器存储，不新增 UI 文案。
- 两个运行时默认使用 #32-K1a / T150-K1a 的内存 store，可通过 `store` 注入。尚未合入的 Preferences 挂载（`preferencesQuietNudgeAndMacFocusMount.js`）也各自持有会话级内存 store；两边共用同一 store 的接线留给后续刀，否则设置页的开关不会影响运行时。
- 桌面 preload 的 `getSystemIdleTime` / `onFocusDeepLink` / `takePendingFocusDeepLink` 在待推包 `feat/desktop-ipc-idle-and-focus-deeplink` 中，尚未合入 `origin/develop`；合入前运行时在桌面端也会静默降级。
- 提醒的实际展示 UI 尚未接线，本刀只发出事件。未做浏览器或真 macOS 验证。

## 测试

- 新增 `src/boot/quietMomentsRuntime.test.js`、`src/boot/appleFocusRuntime.test.js`、`src/boot/boot-quiet-moments-and-focus-runtime.test.js`。
