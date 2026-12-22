---
ledger: 宽屏 UI 卡片/浮层边界审计（恢复锚点、自适应下一练推荐卡、唤醒邀请卡、徽章授予动效、Calm Action 到达卡 / 恢复卡）+ 淡出节点残留 / 淡出期误触 / 连点重入的最小修复
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Recover / Awaken / Badge / Calm Cards Edge Guard（2026-12-22，Asia/Shanghai）

分支 `test/ui-recover-awaken-badge-and-calm-cards-edge-guard`，基线 `origin/develop` @ `1d46bdf3f`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/recoverAwakenBadgeCalmCardsEdgeGuard.test.js` | 新增 | 6 个模块的执行型边界单测（27 条） |
| `focus-tiger/src/ui/recoverAwakenBadgeCalmEdgeGuardDom.helper.mjs` | 新增 | 本刀独立文件名的离线极简 DOM 桩（不引入 jsdom），未复用之前批次的 `*.helper.mjs` 文件名 |
| `focus-tiger/src/ui/AdaptiveNextPracticeUI.js` | 修改（P2 修复） | 记录淡出中节点 `_fadingRoot`；淡出期重复 hide / immediate hide / 重新展示 / destroy 不再遗留节点；chip 与 skip 在已隐藏或淡出中忽略点击；`afterEndCheckIn(undefined/null)` 不再抛错 |
| `focus-tiger/src/ui/AwakenInviteUI.js` | 修改（P2 修复） | 同上淡出节点清理；yes / not now 在已隐藏或淡出中忽略点击（修复淡出期点 Yes 触发 `onAccept(null)`） |
| `focus-tiger/src/ui/CalmActionArriveCardUI.js` | 修改（P2 修复） | 同上淡出节点清理；淡出中再次点击卡片不再取消移除定时器 |
| `focus-tiger/src/ui/CalmActionRecoverCardUI.js` | 修改（P2 修复） | 同上 |
| `focus-tiger/src/ui/calmActionArriveCardExecutable.test.js` | 修改（既有断言随修复更新） | 原「observation: … leaves the fading node behind」用例把旧的孤儿节点行为（2 个节点）钉死；修复后改为断言只剩新卡片、结束后 0 个节点 |
| `focus-tiger/src/ui/calmActionRecoverCardExecutable.test.js` | 修改（既有断言随修复更新） | 同上 |
| `focus-tiger/docs/issue-entries/test-ui-recover-awaken-badge-and-calm-cards-edge-guard.md` | 新增 | 本记录 |

除两个既有 calm executable 测试外，以上文件均未出现在 `/workspace/next-batch-bundles/` 任何已有 bundle 及在途 worktree 的改动文件中。两个既有测试只改了与本修复直接冲突的 1 条观察用例的断言，未删减用例、未新增 skip。

## 审计结论与修复

### 1. ActiveRecoverAnchorUI — 未发现需修的真实 P2
- 未进入 Focusing 时点击不触发 `onActivate`；冷却期内点击只走 `onCooldownTap`；重复 `enterCooldown()` 会替换旧定时器；离开 Focusing 会清冷却定时器与状态。
- 非数字 / 负数冷却时长按 0 处理，不抛错。
- `dispose()` 清冷却定时器、取消语言订阅并移除节点，重复调用安全。

### 2. AdaptiveNextPracticeUI — 修复 P2
- **淡出节点残留（已确认）**：`hide()` 先把 `this.root` 置空再安排淡出移除；淡出期间再次 `hide()`（非 immediate）或 `destroy()` 会清掉淡出定时器，但 `this.root` 已为 null，节点永远留在 DOM。淡出期间 `afterEndCheckIn()` 重新展示时旧节点也未被移除，短暂出现两个同 id 节点。
- **连点 / 淡出期误触（已确认）**：chip / skip 的监听闭包持有 offer，节点被移除或正在淡出后再次触发 click（程序触发、键盘）会再次记录邀请结果并再次点击 `#btn-focus` 等代理。
- **缺失事件守卫**：`afterEndCheckIn(undefined)` / `afterEndCheckIn(null)` 读取 `evt.phase` 抛 TypeError。现有调用方都传对象，属防御性修复。
- 修复：记录 `_fadingRoot` 并在上述路径移除；已在淡出且无可见节点时重复的非 immediate `hide()` 直接返回；chip / skip 处理前判断 `this._visible && this.root === root`；`afterEndCheckIn` 对空事件返回 false。
- 没有 Reflection 宿主（`#tiger-reflection-moment`）时不挂载，返回 false。

### 3. AwakenInviteUI — 修复 P2
- **淡出期误触（已确认）**：点「Not now」后卡片淡出约 420ms，期间点 Yes 会执行 `hide({ immediate: true })` 后调用 `onAccept(null)`（此时 `_kind` 已清空），把一次拒绝变成一次 kind 为 null 的接受。Yes 连点第二次同样会触发 `onAccept(null)`。
- **淡出节点残留（已确认）**：与上一批 TransitionMomentUI 同类：淡出期间 `destroy()` / `hide({ immediate: true })` / 重复 `hide()` 会遗留节点；淡出期间 `tryShow()` 重新展示会短暂出现两个 `#awaken-invite`。
- 修复：yes / not now 处理前判断 `this._visible && this.root === root`；记录 `_fadingRoot` 并在 immediate hide / 重新展示 / destroy 时移除；已在淡出时重复的非 immediate `hide()` 直接返回。
- slot 释放仍只在从可见变为隐藏时发生一次，修复未改变释放次数。

### 4. BadgeAwardMomentUI — 未发现需修的真实 P2
- 播放中再次 `play()` 会立即回调新调用方的 `onSettled`，不叠加 dim / fly 层。
- Escape / 点击 dim 提前结束：跳过 sweep，快速飞回落点，`finally` 中移除 dim / fly、移除 document keydown 监听、释放 chrome dim，`onSettled` 只触发一次；重复取消无副作用。结束后可再次播放。
- 缺少 src 或 landingEl 时立即 settle，不创建节点。

### 5. CalmActionArriveCardUI — 修复 P2
- **淡出节点残留（已确认，既有 executable 测试以 observation 记录）**：点击卡片淡出后，`main.js` 多处调用的 `hide({ immediate: true })`（开始 Focusing、取消仪式等）以及 `resetFlow()` / `destroy()` 会清掉淡出定时器却没有节点可移除，淡出节点永久残留；淡出期间再次 `tryShowAfterArrival()` 会让旧节点与新卡片并存。淡出中再次点击卡片同样会取消移除定时器。
- 修复：记录 `_fadingRoot`；immediate hide（含 resetFlow / destroy / 重新调度）移除淡出节点；已在淡出时重复的非 immediate `hide()` 直接返回；卡片 click 在已隐藏或淡出中忽略。
- 延迟展示期间 `hide()` 会取消 `_showTimer`；无可用语录时不调度。

### 6. CalmActionRecoverCardUI — 修复 P2
- 与到达卡同一结构、同一问题（`resetSession()` / `hide({ immediate: true })` 在淡出期间遗留节点）。修复方式相同。

## 测试与门禁

- 新增 `recoverAwakenBadgeCalmCardsEdgeGuard.test.js`：27/27 通过。
- 相关既有单测（ActiveRecoverAnchorUI / activeRecoverAnchorExecutable / AwakenInviteUI / BadgeAwardMomentUI / CalmActionArriveCardUI / calmActionArriveCardExecutable / CalmActionRecoverCardUI / calmActionRecoverCardExecutable / retestF139EndCheckIn / pipCardsBubblesLeftwireUiLifecycleBoundaries / v2OverlayCardsTopbarAndStacking / td03ClusterBTopbarWhisperEscOverlap / homeLayoutV2ChromeAndPromptsClearance / desktopCompanionL2Route）+ 新增单测共 145 条：Node 24.24.0 与 Node 20.20.2 均 145/145 通过，0 skipped。
- 覆盖率（line / branch / func）：ActiveRecoverAnchorUI 100 / 100 / 100；AdaptiveNextPracticeUI 95.82 / 72.73 / 93.75；AwakenInviteUI 96.98 / 85.00 / 92.31；BadgeAwardMomentUI 98.67 / 91.43 / 92.31；CalmActionArriveCardUI 100 / 100 / 100；CalmActionRecoverCardUI 100 / 100 / 100。
- `npm run check:bundle-prepush`：8/8 通过。
