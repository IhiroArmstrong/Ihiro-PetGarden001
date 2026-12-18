---
ledger: fix-ritual-session-flow-and-input-boundaries
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/ritual-session-flow-and-input-boundaries · 仪式流程、会话收尾、情绪控制器与输入交互边界加固

基线 `origin/develop` = `87faf838`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。状态 `跟进中`，待 Armstrong 人工确认。

## 体检范围与结论

排查白名单全部 12 个文件，其中 5 个文件发现 8 项可复现的 P1 缺陷并已完成零冲突修复，其余 7 个文件（`ArrivalPractice.js`、`IdleChromeFacade.js`、`MicroRitual.js`、`Milestone.js`、`RitualFlow.js`、`SessionUiGate.js`、`UIControls.js`）未见 P0/P1 缺陷。

## 根因与修复

1. **`src/core/EmotionController.js`**
   - **同步回落覆写当前情绪键**：`playEmotion()` 在 `impl(playOptions)` 返回后无条件写 `this._currentEmotionKey = key`。当 `spritePlayer` 缺失或 `play()` 返回 `false` 导致同步回落 `idle` / `sleeping` 时，外层会覆写回失败/已结束的 `celebrating`、`haloBreathing` 或 `cloakSleep`，卡死 `PointerInteraction.isCelebrating()` 或 `MoodController` 回归判断。现引入单调 `_playGeneration` 代际计数，仅在未发生内层切换时写入 `_currentEmotionKey`。
   - **无 `spritePlayer` 回落定时器泄漏与 `window` 强依赖**：`celebrating`（4000ms）与 `dormantWake`（2800ms）直接调 `window.setTimeout` 且未保存句柄，被打断后仍会触发幽灵回调并强拉回 `idle`。现统一收口至 `_scheduleFallbackOneShot` / `_cancelFallbackOneShot` 与 `dispose()`，每次非叠加层 `playEmotion()` 自动取消旧句柄并校对 `_playGeneration`，同时兼容无 `window` 环境。
2. **`src/input/PointerInteraction.js`**
   - **IDLE 无 `onIdleNearStill` 时 0ms 定时器忙等**：`_tryTriggerStill()` 达到停留与冷却阈值但既非 `smiling` 又未传 `onIdleNearStill` 时，锚点与冷却不更新，`_scheduleStillCheck()` 计算出 `delay = 0` 形成无限 0ms 定时器循环。现改为退避 250ms。
   - **`pointerleave` 未退出靠近区**：此前把 `pointerleave` 直接接到 `_onPointerMove`，当画布边缘仍落在 `leaveR` 内时不会清空 `_isNear` 与 `_stillTimer`。现新增独立 `_onPointerLeave` / `_exitNearZone` 直接退出靠近区并清理定时器。
   - **`dispose()` 后回调重入重挂幽灵定时器 & `bind()` 重复注册**：现维护 `_bound` / `_disposed` 并在 `dispose()` 内完整清理状态，阻断同步 `dispose()` 后重新挂起 `_stillTimer`。
3. **`src/core/SessionEndFlow.js`**
   - **`trimReflections` 在 `maxEntries <= 0` 时返还全量历史**：`slice(-0)` 等价于 `slice(0)`；现对非有限值回落默认上限、`<= 0` 返回空数组。
   - **`onDone` 读取 `localStorage` 遇 `SecurityError` 抛错 & `onSessionEnded` 强依赖 `window`**：新增 `resolveSafeLocalStorage()` 与 `resolveTimerHost()`，并对 `now()` 非有限值兜底、定时触发后清零 `_pendingTimer`。
4. **`src/input/FocusInput.js`**
   - **`bindManualButton` 重复绑定泄漏监听**：重复调用会叠加 `click` 与 `onLocaleChange` 监听，点击一次触发多次 `onStart`/`onStop`。现新增 `unbind()` 并在 `bindManualButton()` 开头先解绑旧监听。
5. **`src/core/MoodController.js`**
   - **`cloakSleep` 过期 `onComplete` 强切 `sleeping`**：离开 `DORMANT` 后若旧 `cloakSleep` 的 `onComplete` 晚到，仍会触发 `playEmotion('sleeping')`。现保存 `this.stateManager` 并在回调内校验 `this.stateManager.state === STATES.DORMANT`。

## 改动文件

- `focus-tiger/src/core/EmotionController.js`
- `focus-tiger/src/core/EmotionController.test.js`
- `focus-tiger/src/core/MoodController.js`
- `focus-tiger/src/core/MoodController.test.js`
- `focus-tiger/src/core/SessionEndFlow.js`
- `focus-tiger/src/core/SessionEndFlow.test.js`
- `focus-tiger/src/input/FocusInput.js`
- `focus-tiger/src/input/FocusInput.test.js`（新增）
- `focus-tiger/src/input/PointerInteraction.js`
- `focus-tiger/src/input/PointerInteraction.test.js`
- `focus-tiger/docs/issue-entries/fix-ritual-session-flow-and-input-boundaries.md`（本文件）

## 本地门禁

- 24 个关联单测文件（含新增 10 条 TDD 回归）：335/335 通过。
- `npm run audit:entry-signal-lint`：通过。
- `npm run docs:check`：通过。
- `npm run build`：通过（验证后已删除 `focus-tiger/dist`）。
- 未跑全量现有测试或全量 E2E。
