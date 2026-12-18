---
ledger: Wave 10-W 核心控制器、呼吸引擎与注意力输入门定时器清理、竞态与边界加固
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/controllers-breath-attention-timer-boundaries

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `87faf838b6a380f737643134c88e61434076db81`。

## 体检与修复范围（白名单 10 文件）

1. `src/core/AcrossToolsIdleGuard.js`
   - 非有限或 `<= 0` 的 `thresholdMs` 回退到 `ACROSS_TOOLS_IDLE_THRESHOLD_MS`，避免 `NaN` 导致首个 5s tick 立即误触发 `onIdle`。
   - `_tick()` 忽略非有限 `now`，并在系统时钟倒退（`now < _lastActivityAt`）时重新锚定 `_lastActivityAt = now`，避免空闲兜底长时卡死。
2. `src/core/AwakenCheckInOrchestrator.js`
   - `decideAwakenMidCheckIn` 改用 `Number.isFinite(input.midCountToday)`，避免 `NaN` 绕过每日 4 次上限。
3. `src/core/MindfulReminderController.js`
   - `update(deltaSeconds)` 拒绝非有限 `deltaSeconds`（`Infinity` / `NaN`），防止 `Infinity % STRETCH_REMINDER_THRESHOLD_SECONDS` 将 `activeStretchSeconds` 永久毒化为 `NaN`；同时校验 `_getSessionElapsedSeconds()` 返回有限非负数。
   - `getActiveRecoverCooldownRemainingMs()` 在系统时钟倒退使剩余冷却超出 `ACTIVE_RECOVER_COOLDOWN_MS` 时重新锚定冷却终点，防止 Active Recover 被长时锁死。
4. `src/core/InterventionOrchestrator.js`
   - `decideAwakenInvite` 要求 `typeof input.cooldownMs === 'number' && Number.isFinite(input.cooldownMs)`，防止 `cooldownMs: null` / `''` / `false` 被 `Number()` 强转为 `0` 而静默关闭 10 分钟冷却。
   - 在 `decideAwakenInvite`、`noteCooldownEvent` 与 `decide` 中处理系统时钟倒退（`now < lastActiveAt` / `now < hourWindowStart`），避免冷却与每小时上限窗口被锁死。
5. `src/core/HonestyBridgeCtaController.js`
   - `_answer(accepted)` 在 `!this._visible` 时直接返回，防止双击 Yes/No 或 `hide()` 后的陈旧回调重复触发 `onAccept()` / `onDecline()` 与埋点。
6. `src/core/HonestyCheckInController.js`
   - `_onDurationSelect` 拒绝 `STATES.FOCUSING` / `STATES.CELEBRATE` 状态下的陈旧点击；`_onPromptClick` 补齐 `STATES.CELEBRATE` 拦截。
7. `src/components/breath-pacer/breath-engine.js`
   - `start()` / `stop()` 引入代次令牌 `_startToken`，防止 `'tick'` / `'phase-change'` 监听器在 `start()` 期间重入调用 `stop()` 或 `start()` 导致 `setInterval` 句柄泄漏。
   - 兜底 `preset == null`、`options == null` 以及非有限 `inhale` / `hold` / `exhale` / `totalCycles` / `tickMs`，防止 `TypeError`、阶段永久卡死（`Infinity - 1 === Infinity`）或 `setInterval(..., Infinity)` 触发 1ms 失控定时器；空阶段序列时清理内部残留态。
8. `src/input/AttentionSignals.js`
   - `unbind()` 同步置 `this.enabled = false`，防止解绑后晚到的 `setHideReason()` 触发幽灵 `onAway()` 回调。
   - `bind()` / `unbind()` / `_onVisibilityChange` 补齐 `windowRef` / `documentRef` 空值保护，`bind()` 时刷新 `documentVisible`。
9. `src/core/InAppReminderBannerController.js`、`src/input/attentionAwayGate.js`：体检无 P0/P1，未改动。

## 验证命令与结果

- 相关单测（20 文件，含 11 条新增 TDD 回归，修前 11 红、修后全绿）：`node --test ...` → 277/277 通过（0 失败）。
- `npm run audit:entry-signal-lint`：通过。
- `npm run docs:check`：通过。
- `npm run build`：通过（验证后已删除 `focus-tiger/dist`）。
