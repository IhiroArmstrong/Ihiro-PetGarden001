---
ledger: '冷启动分步提示条 · 1440×900 首页 d2-reminder 被 Begin Practice 压住 / 坐禅 d1-rise 压住 Pause 与 Add 5 min'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/stepped-hint-strip-wide-clearance

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `391963d6b`。只改 `ColdStartSteppedHintStrip.js`，新增定向单测 `coldStartSteppedHintStripWideClearance.test.js` 与本记单；未动 `coldStartSteppedHintsController.js`、`coldStartSteppedHintsState.js`、`ISSUE_LEDGER.md`。

## 根因（1440×900 `/?product=1` 实测）
- **P1 首页**：一次坐禅结束、Reflection 关闭后，`d2-reminder` 提示条被插为 `#session-start-dock` 的首个子节点，rect `[524, 735, 916, 808]`；金色 `Begin Practice`（`#ft-home-begin-practice`，`[572, 716, 868, 786]`）绝对定位在其上方，提示文字中间被按钮盖住。
- **P2 坐禅**：`d1-rise` 提示条是 `#ui-overlay` 中 `#session-start-dock` 之后的普通流兄弟节点，落在视口顶部 `[510, 8, 930, 81]`；`Pause` / `Add 5 min`（`#focus-sit-adjust`，`[638, 64, 802, 96]`）上半缘被提示条压住。

## 改动
- 提示条仍保持普通流内联（不引入 fixed/absolute 定位与 z-index，沿用既有 `coldStartSteppedHints.test.js` 守卫）。
- 新增宽屏（视口宽 ≥ 1100）避让：仅当提示条与控件实际相交时，先把提示条放宽为单行（`max-width ≤ 780px`、`flex-wrap: nowrap`），再用 `transform: translate(...)` 做视觉位移。
  - 首页：与 `Begin Practice` 相交时，移到按钮下方 8px，并保持在底部 journey strip 上方 ≥ 8px。
  - 坐禅：与 `Pause` / `Add 5 min` 相交时，单行后若已在控件行上方则不再位移；否则移到控件行上方（顶部无空间时移到其下方）。
- 在挂载后的 microtask / 双 rAF / 150ms / 700ms、窗口 resize 与语言切换重绘后重新计算；不再相交时还原内联样式。
- 导出纯几何函数 `rectsOverlap`、`computeHomeClearanceShift`、`computeSittingClearanceShift` 供单测锁定。

## 验证
- 定向单测（新增 clearance 单测 + 既有 `coldStartSteppedHints.test.js`）：Node 24 / Node 20 结果见交付回报。
- 1440×900 模拟点击：
  - 坐禅 `d1-rise`：提示条 `[349.5, 8, 1090.5, 45.4]`，与 `Pause`、`Add 5 min`、顶栏重叠面积均为 0，提示条底边距控件行顶 18.6px。
  - 首页 `d2-reminder`：提示条 `[376, 794.3, 1064, 831.7]`，与 `Begin Practice`、问候语、journey strip 重叠面积均为 0；距按钮底 8px、距 journey strip 顶 18.3px；`Begin Practice` 与提示条 Close 均可点击。
- 截图：`/workspace/review-shots/2026-12-25-stepped-hint-clearance/01-home-d2-reminder-clearance.png`、`02-sitting-d1-rise-clearance.png`。

## 追加：坐禅态 d1-rise 的 Close / Don't show again 点不到
- **现象**：上一版把坐禅 `d1-rise` 收成单行放在 `[349.5, 8, 1090.5, 45.4]`，视觉上不压 `Pause` / `Add 5 min`，但 `elementFromPoint` 在 Close 中心返回 false，真实点击无法关闭。
- **定因（1440×900 实测）**：
  1. 固定顶栏 `#ft-home-v2-skeleton-topbar` 高 48px（`[0, 0, 1440, 48]`），其 brand / tools 子元素 `pointer-events: auto`，盖住 y<48 的提示条按钮。
  2. 即使移出顶栏，坐禅态提示条挂在 `#ui-overlay` 下，而 `#ui-overlay` 为 `pointer-events: none`，提示条继承后 `elementsFromPoint` 直接落到 `div#app`，按钮仍收不到点击（首页 `d2-reminder` 挂在可点击的 dock 内，所以不受影响）。
- **改动**（仍只改本刀 3 个文件，不引入 fixed/absolute 与 z-index）：
  - 宽屏（≥1100）坐禅 `d1-rise`：与控件行相交、或顶边落在顶栏底边以内时，放宽为单行并移到 `Pause` / `Add 5 min` 行下方 8px（`sit-below-controls`）。
  - 提示条自身样式加 `pointer-events: auto`，让 Close / Don't show again 能接收点击。
  - 首页 `d2-reminder` 仍在 `Begin Practice` 下方 8px。
- **验证（1440×900 `/?product=1`）**：
  - 坐禅 `d1-rise`：`[345.5, 104, 1086.5, 141.4]`，顶栏底 48、控件行 `[638.1, 64, 801.9, 96]`，重叠面积均为 0；距顶栏底 56px、距控件行底 8px。Close 命中 `button.ft-cssh-dismiss`、Don't show again 命中 `button.ft-cssh-mute`，真实点击 Close 后提示条消失。
  - 首页 `d2-reminder`：`[376, 794.3, 1064, 831.7]`，距 Begin Practice 底 8px、距 journey strip 顶 18.3px，重叠 0；Close / Don't show again 命中为 true，真实点击 Close 后关闭。
  - 备注：坐禅开场的 `moment-whisper`「Sitting quietly together.」（`[633.5, 104, 806.5, 139.7]`）会短暂叠在提示条文字中段；两个按钮不受影响。
