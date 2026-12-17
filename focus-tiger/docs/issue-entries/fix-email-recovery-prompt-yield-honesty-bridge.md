---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/email-recovery-prompt-yield-honesty-bridge · Honesty 结束后云备份提示卡与 Honesty 桥接卡双卡同屏

Wave 5 - F（P1 #5a）。基线 `origin/develop` `87faf838`。只处理 `EmailJourneySitCompletePromptUI`（"Want a way back if this device forgets?"）与 Honesty 桥接卡（"Welcome back. Yin is awake."）同屏抢焦点。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` 已有行。

## 根因

- `emailJourneyD4Chrome.sync()` 只按存储 / 会话状态判断 `shouldShow`，并不知道 Honesty 桥接卡 `#honesty-bridge-cta` 是否在屏。Honesty 打卡完成后桥接卡出现时，练习日已计入，提示卡随之 `tryShow()`，两张卡同时出现（巡检实证 `/workspace/verify-audit-develop-wave5/375-04c-honesty-bridge.png`）。
- 提示卡自身没有任何"让位给更高优先级卡片"的机制。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/EmailJourneySitCompletePromptUI.js` | 仅在本文件内加让位逻辑：用 `MutationObserver` 观察 `document.body`（childList + hidden/style/aria-hidden/aria-modal/id 属性）。竞争面：`#honesty-bridge-cta`、`#honesty-check-in`、`#arrival-practice`、`#micro-ritual`、当前可见的 `[aria-modal="true"]`（自身或祖先 `hidden` / `aria-hidden="true"` / `display:none` / `visibility:hidden` 的视为未显示，所以常驻但关闭的窄屏抽屉、各隐藏面板不算）。① `tryShow()` 时若竞争卡已在屏：占用 slot、记为逻辑可见但不挂载 DOM，等竞争卡移除后再挂载；② 提示卡已显示后竞争卡出现：立即移除提示卡 DOM（不释放 slot、不记为用户关闭），竞争卡关闭后重新挂载。`hide()`（含 sync 判定不再 eligible 时的隐藏）会取消待显示状态；`destroy()` 断开 observer。z-index 未改。 |
| `focus-tiger/src/ui/emailJourneySitCompletePromptYieldHonestyBridge.test.js` | 新增回归单测 6 条（内存 DOM + MutationObserver shim）。 |

未碰 `HonestyBridgeCtaUI.js`、`IdleYinTapAnchorUI.js`、`PracticeMarksPanelUI.js`、`emailJourneyD4Chrome.js`、`main.js`、`ISSUE_LEDGER.md`。

说明：让位期间 `isVisible()` 仍为 true（逻辑上仍想显示），这样 sync 若判定不再 eligible 会调用 `hide()` 取消待显示，避免竞争卡关闭后错误补弹。

## 闸门

- `node --test src/ui/EmailJourneySitCompletePromptUI.test.js src/ui/emailJourneySitCompletePromptYieldHonestyBridge.test.js src/core/HonestyBridgeCtaController.test.js` 及相关 emailJourney 单测 → 15/15 通过（新增 6 条全过）。
- `npm run check:z-index` OK；`npm run check:z-index-literals` OK；`npm run check:z-index-tokens` OK；`npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 成功，随后已删 `dist/`。

## 模拟鼠标点击实测（`http://127.0.0.1:5202/?product=1`，Playwright，0 console/page error，无 Lab 面板）

| 截图 | 观察 |
|---|---|
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/375x812-honesty-00b-open.png` | 375 首页点 "Five moments with Yin" 打开 Honesty Check-in。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/375x812-01-honesty-bridge-alone.png` | 选 "A brief moment" 后只出现桥接卡 "Welcome back. Yin is awake."，没有 "Want a way back" 提示卡；之后 6 秒内多次采样均为 prompt=false、bridge=true。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/375x812-02-after-bridge-closed.png` | 点桥接卡 "No" 后，出现的是 Practice Study 邀请卡（"We make a human–AI…"），它盖住顶部区域、文字被上方卡片遮挡一部分；此时没有 "Want a way back"，也没有双卡同屏。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/375x812-03-normal-sit-email-prompt.png`、`375x812-03b-normal-sit-email-prompt-later.png` | 375 常规 1 分钟练习 → Reflection "Skip all" → "Continue" 后，"Want a way back if this device forgets?" 正常显示，Save / Not now 命中自身。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/375x812-03-normal-sit-prompt-dismissed.png` | 点 "Not now" 后提示卡移除，`localStorage` 记录 dismissed=true，回到干净首页。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/1280x800-01-honesty-bridge-alone.png` | 1280 经 ⋯ 菜单 → Honesty Check-in → "A brief moment"，桥接卡单独出现，6 秒采样均无提示卡。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/1280x800-02-after-bridge-closed.png` | 关闭桥接卡后出现 Practice Study 邀请卡，其顶部被截断（既有宽屏问题，非本刀范围）；无 "Want a way back" 同屏。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/1280x800-02-normal-sit-email-prompt.png` | 1280 常规 1 分钟练习结束后 "Want a way back" 正常显示在顶栏下方，按钮可点。 |
| `/workspace/retest-email-recovery-prompt-yield-honesty-bridge/1280x800-03-normal-sit-prompt-dismissed.png` | 点 "Not now" 后提示卡关闭，dismissed=true。 |

注：截图在 SwiftShader 下单张耗时约 13–30 秒，期间 Practice Study 邀请卡可能出现并接管，所以常规流程的 375 "提示卡显示" 以 05:47–05:50 的截图为准；随后同一次流程里点 "Not now" 的关闭结果以 DOM / localStorage 记录为准。

## 4 维度模拟测试结论（模拟测试 ≠ 人工已验）

1. **Bug**：原问题已修复。375 与 1280 在 Honesty 结束后桥接卡单独出现，"Want a way back" 不再与之同屏；常规短练习结束后提示卡仍正常出现，"Not now" 可正常关闭。
2. **体验**：桥接卡关闭后，本次实测出现的是 Practice Study 邀请卡而非 "Want a way back"；提示卡会在该邀请卡之后 / 视 sync 时机出现，先后顺序沿用既有逻辑。常规流程中 375 的 "Try touching or tapping Yin's head" 提示气泡有时压在顶部卡片区域（既有问题）。
3. **UI 排版**：提示卡本身在 375 / 1280 均完整、无裁切，1280 位于顶栏下方；375 关闭桥接卡后的 Practice Study 卡文字被上方区域遮挡一部分、1280 该卡顶部被截断，均为本刀范围外的既有现象。
4. **结论**：就本刀范围而言**可接受**，待 Armstrong 人工验收。
