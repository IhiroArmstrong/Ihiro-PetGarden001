---
ledger: 375×812 窄屏练习周历说明浮层（Focus HUD streak 提示气泡）压住横屏提示卡 LandscapeSuggestUI
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-week-popover-overlap

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `8e921635`。一 PR 一事：只改练习周历说明浮层（`focus-hud-streak` 提示气泡，“Recent days you practiced — one lit dot per day, not per session.”）的定位避让；未动 `LandscapeSuggestUI.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`TigerReflectionMoment.js`、`featurePanelHoverHelp.js`、`ISSUE_LEDGER.md`。

## 根因

- 该浮层是 `OnboardingHintsUI` 管理的 `focus-hud-streak` 提示气泡（`ft-onboarding-hint-bubble`），锚点是 Calm 卡右侧的练习圆点 `#focus-hud .ft-hud__streak`，注册表 placement 为 `left`。它只在支持悬停的指针（`(hover: hover) and (pointer: fine)`）下由宿主 `pointerenter` 展开。
- 375×812 打开 Messages 再关闭时，Messages 的关闭 ×（约 334,126）正好落在练习圆点（rect 298,119,48×48）上方。关闭后指针仍停在圆点上，浏览器判定圆点处于 `:hover`，于是气泡被“顺带”展开——这是鼠标指针窄窗下的现象；`hasTouch: true` 的触屏模拟（`hover: none`）关闭 Messages 后不会出现该气泡。
- 定位上：气泡最宽 300px，左侧放不下（left < 12）翻到右侧，右侧同样放不下，最后被 `left = Math.max(12, Math.min(left, vw - br.width - 12))` 夹回 x≈63、y≈63，正好压在横屏提示卡（rect 94,64,188×111）上方，卡片文字和 Got it 被盖住一部分。

## 改动

- 新增 `src/ui/focusHudStreakHintLandscapeAvoid.js`：纯几何函数 `avoidLandscapeSuggestForStreakHint`。仅对 `focus-hud-streak`、且横屏提示卡可见、且气泡与卡片矩形相交时，返回新的 `top = 卡片 bottom + 10` 与 `tip: 'top'`；卡片下方空间不足时返回 `null` 保持原位。
- `src/ui/OnboardingHintsUI.js`：在 `_positionBubble` 视口夹取之后、写入 `bubble.tip` 之前调用上述函数；横屏提示卡以 `#ft-landscape-suggest` 存在、未 `hidden`、`aria-hidden` 非 true、computed `visibility` 非 hidden 判定可见。卡片消失（Got it）后气泡回到原来的位置。另删去 imports 区一行空行，使既有 `bubble.title` 行号不变，避免 `audit:entry-signal-lint` 基线行号漂移。
- 新增 `src/ui/focusHudStreakHintLandscapeAvoid.test.js`：6 条回归单测（相交时下移到卡片下方、卡片不可见不动、不相交不动、其它 hint 不动、下方无空间不动、`_positionBubble` 调用顺序契约）。

选择“避让”而不是“抑制展开”：用户主动悬停圆点查看说明时仍能看到文案，同时不再压住横屏提示卡。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/focusHudStreakHintLandscapeAvoid.test.js` | 6/6 通过 |
| `node --test` 相关：`focusHudStreakHintLandscapeAvoid` / `purposeHoverGrace` / `OnboardingHintsPrivacyJournalClear` / `onboardingHintRegistry` | 全部通过（合计 24+ 项，0 失败） |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标 / 触屏点击测试（`http://127.0.0.1:5198/?product=1`，Playwright Chromium，CDP `Page.captureScreenshot`）

截图目录：`/workspace/verify-375-week-popover-overlap/`

修复前复现：`repro-mouse-04-after-close.png`、`repro-mouse-05-after-close-later.png`（375 鼠标，关闭 Messages 后气泡 rect 63,63,300×45 压住横屏提示卡）；`probe-streak-mouse-375.png`（主动悬停圆点同样压住）。

| 截图 | 实测 |
|---|---|
| `after-01-narrow-375-initial.png` | 375×812 首页，横屏提示卡可见，无气泡。 |
| `after-02-narrow-375-sit-options.png` / `after-03-narrow-375-messages-open.png` | 打开 Sit options、Messages 正常。 |
| `after-04-narrow-375-after-close-messages.png` | 关闭 Messages 后气泡仍被顺带展开，但位置变为 rect 63,185,300×45，`tip: top`；与横屏提示卡 overlap=false；卡片三点 `elementFromPoint` 均命中卡片本身，Got it 可点（dismissHit true）。 |
| `after-05-narrow-375-after-pointer-away.png` | 指针移开后气泡收起，横屏提示卡完整可见。 |
| `after-06-narrow-375-streak-hover.png` | 主动悬停练习圆点：气泡正常打开、文案完整可读，位于横屏提示卡下方，不重叠。 |
| `after-07-narrow-375-streak-hover-after-got-it.png` | 点 Got it 关闭横屏提示卡后再悬停圆点：气泡回到原位 rect 63,63,300×45，与修复前一致。 |
| `after-08-touch-375-initial.png` / `after-09-touch-375-after-close-messages.png` | 375×812 `hasTouch: true`（`hover: none`）：关闭 Messages 后横屏提示卡可见，无气泡出现，无重叠。 |
| `after-10-touch-375-tap-streak.png` | 触屏轻触练习圆点不展开该说明（既有行为：该提示只在可悬停指针下展开）；Sit options 抽屉顶部仍有周历说明文字。 |
| `after-11-wide-1280-home.png` | 1280×800 首页正常，无横屏提示卡。 |
| `after-12-wide-1280-streak-hover.png` | 宽屏悬停圆点：气泡在圆点右侧 rect 291,76,300×45，`tip: left`，与修复前一致。 |
| `after-13-wide-1280-after-leave.png` | 指针移开后气泡收起。 |

console error / pageerror：0。所有页面 URL 均为 `?product=1`，无 Lab 壳。

## 4 维度结论

1. **Bug**：本刀目标已修复。375×812 鼠标指针下关闭 Messages 后（以及主动悬停圆点时），练习周历说明气泡不再压住横屏提示卡，卡片文字与 Got it 完整可见可点。未发现本刀引入的新 bug。
2. **体验**：气泡被顺带展开的触发本身仍在（关闭 × 与圆点位置重合），但现在展开后不再遮挡横屏提示卡；指针移开即收起。触屏下该气泡本来就不会出现。可接受。
3. **UI 排版/样式**：下移后的气泡位于横屏提示卡下方约 10px，横向仍在 12px 边距内，不与顶栏、底栏打架；但它会盖住 TODAY 卡片左上角的 “TODAY” 小标题（半透明，仍可辨认），属于轻微的新遮挡。宽屏表现与修复前一致；宽屏 Where 卡片底部裁切、“Try touching or tapping Yin's head” 提示为既有现象，非本刀。375 顶栏品牌显示为 “Samat…” 为既有问题。
4. **是否可接受**：就本刀范围（说明浮层不再压住横屏提示卡、主动查看说明正常、宽屏无回归）而言，**可以接受**；TODAY 小标题被轻微遮挡可后续再议。模拟测试不等于账本人工验收已通过，未标已验。
