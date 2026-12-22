---
ledger: 启动编排层 6 模块（环境提示 / 到达与专注就绪 / 健康快捷日志 / 诚实陪伴 / 片刻宿主 / 会话外壳）边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 启动编排层 6 个 `src/boot/` 模块边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `70a70b703`，分支 `test/boot-hints-arrival-health-honesty-moments-and-chrome-edge-guard`。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `src/boot/boot-ambient-hints.js` | 稳健，未改。缺少或非函数 Controller / Cues / HintsUI 时抛出既有契约错误且不改状态；deps 传 `null` 抛 TypeError；构造器抛错时保留先前实例；重复挂载只替换自身槽位，不动 `pendingChoose`；各状态袋互相独立。 |
| `src/boot/boot-arrival-focus-ready.js` | 稳健，未改。`startOnce` 在预取前后均幂等，busy 检查内重入 `startOnce` 也只预取一次；负值 / NaN / ±Infinity / 字符串 / 对象 delay 都不会进入 `schedule`；首次长等待只消耗一次；缺少 decision 的 occupancy 保持当前值，`null` decision 抛 TypeError（`main.js` 始终传入 `resolveBootSpriteOccupancy` 的对象，正常链路不会出现）；`markAppReady` 可重复调用，监听器抛错按 DOM 语义异步上报、不会从 `dispatchEvent` 逸出。观察项：首次 tick 中 `isOverlayBusy` / `nextDelayMs` 抛错时，`started` 已置位，之后再调 `startOnce` 不会重试；生产依赖不会抛错，且启动本身已中断，仅记录。 |
| `src/boot/boot-health-shortcut-log.js` | 稳健，未改。`localStorage` getter 抛 `SecurityError`、值为 `null` / `undefined` 时都回退到 noop 存储；无 `window` 时也能挂载；关闭面板会移除宽/窄舞台 class；idle 处理器对 `null` / `undefined` ui 安全，重复接线只是覆盖同一个 handler，不叠加监听。 |
| `src/boot/boot-honesty-companion.js` | **发现 1 个真实 P2，已最小修复**（见下）。其余稳健：`handlers` 为 `null` / `undefined` 时安全；包装后的 handlers 是新对象，不改调用方传入的（冻结）对象；构造器抛错保留先前实例。 |
| `src/boot/boot-moment-hosts.js` | 稳健，未改。容器为 `null` 时原样传给 UI 构造器；deps 为 `null` 抛 TypeError；构造器抛错保留先前宿主；重复挂载只替换自身槽位。 |
| `src/boot/boot-session-chrome.js` | 稳健，未改。各状态袋的 `postChooseChrome` 互相独立；默认注入真实 `SessionUiGate`；构造器抛错保留先前 gate；重复 attach 切换到最新 api，不叠加；ready 值原样透传；`null` api 抛 TypeError 且不改先前绑定。 |

## 真实 bug：微仪式完成时站内通知抛错会吞掉产品完成回调（P2）

- **根因**：`mountMicroRitualUI` 把 `onComplete` 包装成先 `notifyBreathMicroIfLive()` 再 `prevComplete?.()`。`MicroRitualUI._fireComplete()` 在调用 `handlers.onComplete` 之前已置 `_completionFired = true`，之后才 `hide()`。因此站内通知链路（`enqueue` → `onStoreChanged` / `onUnreadDotChanged` / `showToast` 等 hook）一旦抛错，产品的 `completeMicroRitual()` 被跳过，`hide()` 也不会执行，而完成标记已置位、不会再触发，微仪式可能停在未收尾状态。
- **最小修法**：只在 `boot-honesty-companion.js` 内给 `notifyBreathMicroIfLive()` 加 `try/catch`，站内通知视为尽力而为的副作用；产品 `onComplete` 自身抛错仍照常向外抛。
- **修前 / 修后**：live 通知服务的 `enqueue` 抛 `"inbox boom"` 时，修前包装后的 `onComplete` 向外抛错、产品回调执行 0 次；修后不抛错、产品回调执行 1 次。回归用例「a throwing inbox notification does not skip the product completion (P2 regression)」在基线文件上失败，修复后通过。

## 新增测试

- `src/boot/bootHintsArrivalHealthHonestyMomentsChromeEdgeGuard.test.js`：6 个模块共 43 条边界护栏，含上述 P2 回归。
- 双 Node（20.20.2 与 24）下，新测试 + 6 个既有 boot 单测 + `localStateKeyLiteralScan.test.js` 共 70/70 通过。

未使用 `mock.module`，未新增 skip，测试中没有 `focus-tiger.*.v1` 字面量。
