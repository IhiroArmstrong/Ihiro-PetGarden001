---
ledger: scenario-a.companion.spec.js 在 GitHub CI 上 #hud-time 停在 00:00 偶发失败（#2645 / #2647），Focusing 态增加墙钟心跳保底刷新
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/e2e-scenario-a-timer-flake

状态：**跟进中**（未标已验）。基线 `origin/develop` `f6b5562a9`。未 push、未开 PR。未改 `src/main.js`、E2E 断言、`ISSUE_LEDGER.md`。

## CI 实证（Grokie 提供）

- `#2645` job `160494748321` Attempt #0：卡在 `e2e/helpers/product-shell.js:609` `selectCompanionMode` 的 `.click()`，元素已 visible / enabled / stable，停在 `performing click action` 直到 20000ms 超时。
- `#2645` / `#2647`（job `160494808266`）Retry #1、#2：点击与 `Rise` 断言均已通过，随后 `product-shell.js:621` `expectFocusSessionActive` 的 `expect.poll(() => #hud-time).not.toBe('00:00')` 在 8s 后超时。说明已进入 Focusing，但 `#hud-time` 超过 8s 没有刷新。

## 根因

- `#hud-time` 只在 `src/main.js` 的 `animate()` 里由 `focusHUD.render(...)` 写入，而 `animate()` 完全由 `requestAnimationFrame` 驱动。
- `FocusSession.getElapsedSeconds()` 本身按墙钟计算，计时真值没有停；停的是显示刷新。
- GitHub Actions 双核软件渲染下，进入 Focusing 前后主线程 / 帧调度出现长停顿（点击阶段 20s，进入 Focusing 后 >8s），rAF 迟迟不回调，`#hud-time` 就一直停在 `00:00`。同样的机制也会影响窗口被遮挡、页面被降频时的真实用户：经过时间的 DOM 文本不再更新。
- Attempt #0 的点击挂起发生在 `performing click action`，即点击派发后的同步处理（Companion 选项 → `beginFocusWithMode` 同步启动会话、音频与多处 chrome 同步）加上随后的渲染停顿。本刀没有改这条同步路径：`src/main.js` 行数已被 B1 架构门禁锁在基线（7631），且没有找到可以在不改 `main.js`、不改时序契约的前提下安全延后的单一同步瓶颈。点击挂起本身不在本刀修复范围内，记录在此供后续评估。

## 改动

- 新增 `focus-tiger/src/ui/focusHudTimerHeartbeat.js`：
  - 只在正式 Focusing（`stateManager.state === 'FOCUSING'`、会话在跑、非暂停、非微仪式 / 仪式 / 觉察 overlay）时启动一个 500ms `setInterval`。
  - 每次 tick 重新读取当前 `#hud-time` 节点（语种切换会重建 HUD DOM），按 `FocusSession.getElapsedSeconds()` 墙钟写入与 `FocusHUD._formatTime` 相同格式的文本；文本相同则不写，避免 rAF 正常时产生多余 DOM 变更。
  - tick 发现已离开 Focusing、已暂停或会话已停止时立即 `clearInterval`，且不回写旧时间；`render` 在非 Focusing 时也会立即清除。
  - Node 环境下对 interval `unref()`，不阻止进程退出。
- `focus-tiger/src/ui/FocusHUD.js`：`render()` 末尾追加一次 `syncFocusHudTimerHeartbeat(...)` 调用（+15 行），不改既有渲染逻辑。
- 新增单测 `focus-tiger/src/ui/focusHudTimerHeartbeat.test.js`（8 条）：格式一致；Focusing 且 rAF 完全停摆时 `#hud-time` 从 `00:00` 推进到 `00:01`+；离开 Focusing 后清除且无旧值回写；非 Focusing 的 render 立即停止；暂停时清除且不再推进；dispose 后 0 泄漏；rAF 正常时重复 render 只保留 1 个 interval 且相同文本不重写；语种重建后写入新节点。

## 本地验证

- 定向单测 `src/ui/focusHudTimerHeartbeat.test.js` + 相关 FocusHUD 单测：Node 24 与 Node 20（v20.20.2）均为 23/23 通过（0 skip）。
- `npx playwright test e2e/scenario-a.companion.spec.js -g "scenario A: Arrival Choose" --project=chromium --retries=0 --workers=1`：连续 3 遍通过，另加 1 遍 `CI=true` 通过，0 次 `#hud-time` / 点击失败。
- 之前整文件 4 遍复跑中，`scenario A: Arrival Choose → Companion → Here & Now starts timer` 本身通过；其余失败均为共享机器高负载（load ≈ 16–22）下 `page.goto` 45s 超时（`FT_OPEN_STAGE=goto_timeout`），与 `#hud-time` 无关。
- `docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate` 通过。

## 边界

- 未改任何 E2E spec / helper / 断言。
- 未触碰 `homeLayoutV2*`、`coldStartGoalGate.js`、取向卡 UI、`OnboardingHintsUI.js`、`growth-state.json`、`desktop/main.js`、`en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
