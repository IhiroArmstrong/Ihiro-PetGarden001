---
ledger: visibility-contract e2e 在 develop 上 scenario-a-late / weekly-heatmap 因 rAF 停摆失败：Companion 面板等鞠躬动画结束才展开，#hud-time 心跳只在 rAF 驱动的 render 里启动
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/ci-visibility-contract-e2e-root-cause

状态：**跟进中**（未标已验）。基线 `origin/develop` `775a85dcb`。未 push、未开 PR。未改 E2E spec / helper / 断言，未改 `ISSUE_LEDGER.md`。

## CI 实证

- 最近一次 develop 上的 visibility-contract 绿灯：`b4436cb47`（2026-12-26 05:04 UTC）。
- 随后 develop 推送 `ea64c04d8`（run 51922478931）与 `dd0460f4f`（run 51922502164）均失败。
- `scenario-a-late`：`expectFocusSessionActive` 在 `product-shell.js:621` 等 `#hud-time` 离开 `00:00`，8s 超时；部分重试 `#hud-state` 仍为 `Calm`；`scenario A4b` 首次尝试 `chooseReadingAndOpenCompanion` 等 `.session-start-dock__panel` 可见，45s 内一直 `hidden`。
- `weekly-heatmap`：`non-Idle (Focusing) hides weekly heatmap` 同样卡在 `#hud-time` 仍为 `00:00`。
- 之后合入的 `#2656`（`5c44be009`，Focusing 墙钟心跳）没有触碰 visibility workflow 的触发路径，develop 上没有再跑过 visibility-contract。

## 根因

两类失败都来自同一机制：关键 UI 推进只挂在 `requestAnimationFrame` 上，GitHub Actions 软件渲染下 rAF 可能停摆数十秒。属于产品在帧调度停摆时的真实卡顿，不是选择器漂移。

1. **Companion 面板不出现**：Choose 之后 `onIntentionSetPlay` 播放 `intentionNod`。该序列 `freezeUntilCrossFadeEnds: true`，叠化要等双 rAF 才开始，换帧时钟也由 rAF 驱动。rAF 停摆时 `onComplete` 不触发，`companionModePicker.open({ afterArrivalChoose: true })` 一直不执行，面板保持 `hidden`。
2. **`#hud-time` / `#hud-state` 停在 Idle**：`#2656` 的心跳只在 `FocusHUD.render` 里启动，而 `render` 只在 rAF 的 `animate()` 里调用。若进入 Focusing 后 rAF 一直不回调，心跳从未启动。即使 `#hud-state` 已是 Focusing，后续 `#hud-time` 隐藏与 `data-sitting-picture` 也依赖这次 render。

## 改动

- `focus-tiger/src/character/SpriteSequencePlayer.js`
  - 叠化启动增加 48ms 墙钟兜底：双 rAF 未回调时仍开始叠化，随后原有 `setTimeout` 结束叠化并启动换帧时钟。
  - 换帧时钟启动后增加 100ms 墙钟兜底 tick；rAF 正常时 `_tick` 按经过时间补帧，不改变播放速度。停止 / 结束 / dispose 时清掉兜底定时器。兜底定时器 `unref`，不阻止 Node 测试退出。
- `focus-tiger/src/ui/focusHudTimerHeartbeat.js`
  - 每次 render（含 Idle）记住会话读取源，并在 `#btn-focus` 上挂 MutationObserver。
  - 开表时按钮同步改成 Rise / 起身，观察器据此启动心跳，不再等下一次 rAF render。
  - 心跳启动时立即写入 `#hud-time`、`#hud-state` 的 Focusing 文案，以及 `.ft-hud` 的 `data-focusing` / `data-sitting-picture`，使坐姿图隐藏数字的契约不依赖 rAF。
  - 离开 Focusing、暂停或停止时仍立即清掉 interval，保持 `#2656` 既有单测。
- 单测：心跳新增「Idle render 记住会话，Rise 在 rAF 停摆时启动心跳」；SpriteSequencePlayer 新增「rAF 从不回调时一次性序列仍按墙钟完成」。

## 本地验证

- `src/ui/focusHudTimerHeartbeat.test.js` + `src/character/SpriteSequencePlayer.test.js`：Node 24 与 Node 20.20.2 均为 43/43。
- Chromium 定向（`--project=chromium --workers=1 --retries=0`，`CI=true`）：
  - `scenario-a-late` 整片修复前、修复后各 1 次：均为 5 passed / 2 skipped / 2 failed。失败的是 `scenario A4` 与 `scenario J`，错误都是 `FT_OPEN_STAGE=goto_timeout page.goto` 40s 超时，发生在打开页面阶段，不是 `#hud-time` 或 Companion 面板。
  - 随后只跑这两条：`scenario A4` 通过；`scenario J` 作为第二条时再次 `goto_timeout`。`scenario J` 单独跑通过（29.0s）。
  - `weekly-heatmap`：`non-Idle (Focusing) hides weekly heatmap` 通过（25.5s）。该片后续用例出现 `goto_timeout` 后按停止继续跑 E2E 的要求中止，整片没有完整绿结果。
- 因此本地没有复现 CI 的 `#hud-time === 00:00` / 面板 `hidden`，也没有拿到 `scenario-a-late` 整片全绿。共享机器上的 `goto_timeout` 与本次断言失败不是同一原因。

## 边界

- 未改 `e2e/**`、`src/main.js`、`focus-tiger/src/locales/**`、`desktop/**`、`cloud/**`。
