---
ledger: UI 纯辅助逻辑补测 Wave 11（src/ui 瞬间低语、吹花欢迎气泡、Idle PiP 陪伴、Awaken 微签到、Practice Study 首次邀请、情境茶歇气泡）+ 4 处淡出竞态最小修复
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 11（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave11`，基线 `origin/develop` @ `1d46bdf3f`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/uiPureHelpersWave11EdgeGuard.test.js` | 新增 | 6 个模块的执行型边界单测（沿用 Wave 10 的文件内极简 DOM 桩，不引入 jsdom）。文件名与 Wave 7 / first-pack 的 `practiceStudyFirstSitInviteExecutable.test.js` 等区分 |
| `focus-tiger/src/ui/MomentWhisperUI.js` | 修改（最小修复） | 淡出期间再次 `hide()` 会取消移除定时器，胶囊残留在 DOM |
| `focus-tiger/src/ui/AwakenCheckInUI.js` | 修改（最小修复） | 同上残留问题；淡出期间 Skip / 选项仍可点击，重复触发 onClose / 记录签到 |
| `focus-tiger/src/ui/PracticeStudyFirstSitInviteUI.js` | 修改（最小修复） | 同上残留问题；淡出期间 Not now / Learn 仍可点击，重复记 dismiss 或 dismiss 后又打开 Learn |
| `focus-tiger/src/ui/ContextualTeaTipBubbleUI.js` | 修改（最小修复） | 淡出期间 Dismiss / CTA 仍可点击；`hide()` 不取消尚在延迟中的 `tryOffer` |
| `focus-tiger/docs/issue-entries/test-ui-pure-helpers-coverage-wave11.md` | 新增 | 本记录 |

以上 4 个产品文件及 6 个目标模块均未出现在 `/workspace/next-batch-bundles/` 任何已有 bundle 的改动文件中。

## 审计结论与修复

共同根因：`MomentWhisperUI` / `AwakenCheckInUI` / `PracticeStudyFirstSitInviteUI` 的 `hide()` 在开始淡出时就把 `this.root` 置空，并把移除节点的定时器记在 `_fadeTimer`。淡出期间再调用一次 `hide()`（重复点击、或 main.js 里会话开始时的 `momentWhisperUI.hide({ immediate: true })`、`practiceStudyFirstSitInviteUI.hide({ immediate: true })`）会先 `clearTimeout(_fadeTimer)`，随后因为 `root` 为空直接返回，已淡出的节点永远留在 DOM 中（透明但仍占位，重复 id）。

### 1. MomentWhisperUI — P2
- 点击胶囊淡出后，若 420ms 内再 `hide()`（例如用户开始新会话），胶囊节点残留。
- 修复：新增 `_fadingRoot` 记录淡出中的节点；淡出期间普通 `hide()` 不再取消移除定时器；`hide({ immediate: true })` 立即移除淡出中的节点；新一轮淡出前先清掉上一轮淡出节点。

### 2. AwakenCheckInUI — P2
- Skip 或自动超时开始淡出后，淡出期间再点 Skip 会再次回调 `onClose('dismiss')`；再点选项会在已关闭后记录签到并回调 `onClose('pick')`，进而影响 AdaptiveNextPractice 的推荐。选项的立即 `hide()` 还会取消移除定时器，节点残留。
- 修复：选项 / Skip 处理函数在 `!this._visible || this.root !== root` 时直接返回；`hide()` 的淡出节点跟踪同上；`tryShow` 开头统一 `hide({ immediate: true })`，清掉上一轮淡出节点。

### 3. PracticeStudyFirstSitInviteUI — P2
- Not now 开始淡出后，淡出期间再点 Not now 会再次调用 `onDismiss('dismiss')`。生产里 `onDismiss` 走 `recordFirstSitPromptDismiss`，每次使 `showCount + 1`，上限为 2，所以一次双击就可能让邀请被记为已结束、之后不再出现。淡出期间再点 Learn 会在已 dismiss 之后打开 Practice Study 说明。第二次 `hide()` 同样会让节点残留。
- 修复：Learn / Not now 处理函数加同样的可见性守卫；淡出节点跟踪同上；`tryShow` 开头统一立即 hide。

### 4. ContextualTeaTipBubbleUI — P2
- 该模块淡出期间保留 `this.root`，节点不会残留，但 `_visible` 在淡出结束前仍为 true，Dismiss 连点会让 `dismissedCount` 加两次并重复回调 `onDismiss`；Dismiss 淡出期间点 CTA 会在已 dismiss 后打开 Tip Jar。
- `tryOffer(reason, { delayMs })`（生产调用 `delayMs: 1800`）的延迟定时器没有保存，`hide()` / `dispose()` 无法取消；延迟期间调用 `hide()` 后气泡仍会弹出，并写入「今日已展示」。
- 修复：新增 `_closing` 标记，淡出期间忽略 Dismiss / CTA；保存 `_delayTimer`，`hide()`（含 `dispose()`）取消待展示的延迟邀请；重复的延迟邀请只保留最后一个。

### 5. 其余模块 — 未发现需修的真实 P2
- `FlowerBlowWelcomeBubbleUI`：淡出期间保留 `this.root`，重复 `hide()` 会重新安排移除，节点不残留，`onHidden` 只触发一次；淡出中重新 `show()` 只剩一个气泡；外部 pointerdown 监听在 hide 时解绑，展示后立刻 hide 会取消尚未挂上的监听；空 / 空白行拒绝展示；非法 `holdMs` 回落默认值；语言订阅在 hide 时释放。
- `IdleCompanionPipUI`：不支持 Document PiP 或 cluster 为空时不挂载；非 Idle 隐藏入口并关闭浮窗；`requestWindow` 失败标记不可用且不抛错；系统关闭清理帧定时器；destroy 移除入口并取消语言订阅。打开中的重复点击、destroy / 离开 Idle 的竞态已有 Wave 12-E 测试覆盖。

### 观察（未改）
- `FlowerBlowWelcomeBubbleUI.hide()` 在没有 root 时直接返回，不清 `_onHidden`；正常流程下 root 与回调同时清理，未发现可达问题。
- `ContextualTeaTipBubbleUI` 在淡出期间 `isVisible()` 仍返回 true，直到淡出结束；目前没有调用方依赖这一点。

## 覆盖点
- MomentWhisperUI：定位纯函数边界、未知 / 原型链 key、空观察句、busy、拒绝展示不误关当前胶囊、一次性 gate、点击 / 超时淡出与 resize 监听释放、淡出竞态回归、淡出中重新展示、en/ja、destroy。
- FlowerBlowWelcomeBubbleUI：空 / 畸形 lines、role、非法 holdMs、onHidden 一次、重复 hide、外部点击监听挂 / 卸、淡出中重新展示与语言订阅、未展示时 hide。
- IdleCompanionPipUI：不支持环境、null cluster、Idle 可见性、en/ja aria、开 / 关、帧刷新、系统关闭、requestWindow 失败、离开 Idle、destroy。
- AwakenCheckInUI：缺 sessionId、slot 拒绝、end 无 Reflection、pick、Skip / 超时后淡出期间的重复点击、淡出竞态、end 阶段挂载位置、en/ja、destroy。
- PracticeStudyFirstSitInviteUI：slot 拒绝、Learn 重复点击、Not now 淡出期间重复点击、超时后迟到点击、外部立即 hide、淡出中重新展示、en/ja、destroy 只释放一次 slot。
- ContextualTeaTipBubbleUI：未知 / 原型链 reason、busy、每日一次、CTA、Dismiss 淡出期间重复点击、延迟邀请被 hide / dispose 取消、重复延迟邀请、延迟到期时复查 busy、超时淡出、en/ja、dispose。

## 结果
- 新增 Wave 11 单测 41 条；在 `origin/develop` 原版产品代码上运行时其中 13 条失败，修复后 41/41 通过。
- 连同 11 个引用这些模块的现有测试文件（含 develop 新合入的 Wave 7 practiceStudyFirstSitInviteExecutable.test.js）：Node 24 与 Node 20 均 142/142 通过，0 skipped。
- `npm run check:bundle-prepush` 8/8 通过。
