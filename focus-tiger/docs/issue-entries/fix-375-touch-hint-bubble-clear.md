---
ledger: 375×812 窄屏「Try touching or tapping Yin's head」提示气泡与横屏提示卡 / TODAY 卡片叠压裁切；点 Breath practice 时提示气泡压住 Begin Practice
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-touch-hint-bubble-clear

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `8cf95b285acc178ab8616b887a6767f0e2af749d`（`BASE_SHA`）。一 PR 一事：只修闲置摸头提示气泡与窄屏 Breath practice 玻璃提示的避让；未动 `homeLayoutV2ResponsiveZIndexFix.js`、`HonestyCheckInUI.js`、`HonestyBridgeCtaUI.js`、`EmailJourneySitCompletePromptUI.js`、`NarrowIdleShell.js`、`MindfulAcknowledgeToast.js`、`ISSUE_LEDGER.md`；`OnboardingHintsUI.js` 仅就地改窄屏 `quick-start` remap 的 placement/tip（避开 streak 区块，且不漂移 `bubble.title` 基线行号 1488）。

## 根因

1. **摸头提示**：`IdleYinTapAnchorUI` 的 `.idle-yin-tap-anchor__hint`（`data-testid="idle-yin-tap-hint"`）用固定 `top: 30%` + `translate(-50%, calc(-100% - 10px))` 画在阿寅额头上方。home layout v2 手机塌缩后，该垂直带正好落在横屏提示卡（`#ft-landscape-suggest`）与 `TODAY` 卡（`#ft-home-v2-skeleton-left-today`）底下；提示所在层又低于横屏卡，于是气泡被裁切/叠压，几乎不可读。
2. **Breath practice 提示**：`OnboardingHintsUI` 把 `quick-start`（文案 `HINT_QUICK_START`）在窄屏 remap 到 `#ft-narrow-home-quickstart` 且 `placement: 'above'`。375 上 `Begin Practice` 固定在三球上方，所以「球上方」气泡正好压住 `Begin Practice` 左侧。

## 改动

- 新增 `src/ui/idleYinTapHintHomeChromeAvoid.js`：纯几何 `avoidHomeChromeForIdleYinTapHint`。气泡与任一可见 chrome 矩形相交时，返回 `top = 最低 bottom + 10`，并夹在视口左右 12px 内；无相交或宽屏不重叠时返回 `null`。
- `src/ui/IdleYinTapAnchorUI.js`：`setHintVisible(true)` 后同步 + rAF + 120/400ms 延迟重测横屏卡 + TODAY，调用上述 helper，用 inline `top/left/transform` 落到卡片下方；横屏 Got it / resize 经 MutationObserver + resize 重新布局；关闭或收武装时清掉 inline。窄屏 media 略收紧 `max-width` / padding。
- `src/ui/OnboardingHintsUI.js`：`remapNarrowIdleHintAnchor` 里 `quick-start` 就地改为 `placement: 'below'` / `tip: 'top'`（宽屏 remap 仍为 above，零回归）。不改 streak 避让区块。
- 新增 `src/ui/idleYinTapHintHomeChromeAvoid.test.js`（7 条）。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/idleYinTapHintHomeChromeAvoid.test.js src/ui/IdleYinTapAnchorUI.test.js src/ui/fix-wide-messages-hide-hint-bubble.test.js` | 12/12 通过 |
| `npm run audit:entry-signal-lint` | OK（`bubble.title` 仍在 1488） |
| `npm run check:z-index` / `check:z-index-literals` | OK |
| `npm run docs:check` | OK |
| `npm run build` | OK（测完已删 `dist/`） |

## Playwright 模拟点击（`/?product=1`，端口 `5205`，SwiftShader + 禁 Google fonts）

截图目录：`/workspace/verify-375-touch-hint-bubble-clear/`

| 截图 | 视口 | 实测 |
|---|---|---|
| `01-narrow-touch-hint.png` | 375×812 | 摸头气泡 top=325，横屏 bottom≈175，TODAY bottom≈315；`overlapLandscape=0` `overlapToday=0`，完整在视口内；横屏卡刻意保留 |
| `02-narrow-breath-hint.png` | 375×812 | Breath tip top=723 / Begin Practice bottom=624；`overlapBegin=0`，完整在视口内（placement=below） |
| `03-wide-touch-hint.png` | 1280×800 | 摸头气泡居中头顶上方，与 TODAY 无叠压（`overlapToday=0`），无回归 |
| `04-wide-breath-hint.png` | 1280×800 | home v2 desktop 下 `#ft-wide-home-quickstart` 为 `visibility:hidden`（既有停靠），玻璃 tip 无法锚到该球；宽屏 remap 源码仍为 `placement:'above'`（单测覆盖）。Begin Practice 与摸头气泡均清晰无回归 |

0 console/pageerror；`product=1` 无 Lab 面板。

## 4 维度结论

1. **Bug**：375 下摸头气泡不再被横屏卡 / TODAY 裁切叠压；375 下 Breath practice 玻璃提示不再压住 Begin Practice。宽屏摸头无回归。
2. **体验**：窄屏摸头文案完整可读；Breath 提示改到球下方后与主按钮分离，可顺畅阅读。
3. **UI 排版**：375 摸头气泡落在 TODAY 下方约 10px、阿寅额头上方带内；Breath tip 在左球下方、Begin Practice 之下。1280 摸头气泡居中干净。宽屏 Breath 球在 v2 desktop 被停靠隐藏属既有结构，本刀未扩修。
4. **可接受性**：就本刀修复目标而言，宽窄屏均可接受。模拟测试 ≠ 账本人工验收，**未标已验**，待 Armstrong 人工确认。
