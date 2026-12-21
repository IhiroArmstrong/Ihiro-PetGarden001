---
ledger: Armstrong 2026-12-21 12:00 · 首页问候横幅与首次摸头提示重叠
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/home-greeting-tap-hint-overlap · 问候横幅显示期间隐藏摸头提示

本支基于 `origin/develop` `592c9302f`。问题：1280×800 `/?product=1`，小老虎头顶的首页问候横幅 `#in-app-reminder-banner`（“Welcome. Whenever you feel like sitting, Yin is here.”）下面露出首次摸头提示 `.idle-yin-tap-anchor__hint` 的下沿和圆角，横幅底色半透明，提示也隐约透出。未 push、未开 PR，不能标已验，待 Armstrong 人工确认。

## 根因（已核实）

- 时间线（修前，1280×800）：约 10.8s 摸头提示先出现 → 约 11.8s 问候横幅叠上来，此时提示仍 `display` 可见，提示框 `[512,84,768,126]` 比横幅 `[480,60,800,123]` 低 3px，下沿和圆角露出。
- 摸头提示的显隐由 `shouldShowIdleYinTapHint()` 决定，只对吹花欢迎气泡 `flowerWelcomeVisible` 让位，不看问候横幅。#2325 只处理了吹花气泡与季节语。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/IdleYinTapAnchorUI.js` | 在气泡自身样式里加 `body:has(#in-app-reminder-banner:not([hidden])) .idle-yin-tap-anchor__hint { display: none !important; }`，沿用已有的 Messages 面板隐藏写法。横幅 `show()` 去掉 `hidden` 起（含淡入），到 `hide()` 淡出结束恢复 `hidden` 为止，只隐藏提示气泡；之后 `:has()` 不再匹配，提示按原逻辑显示。 |
| `src/ui/fix-home-greeting-hide-tap-hint.test.js` | 新增回归单测 3 条。 |

- 不记已看过：只改可见性，不碰 JS 的 `hidden` 属性和 `focus-tiger.idle-yin-tap-hint.v1`；该标记只在摸头时写入。复测中关闭横幅后 `seen` 仍为 null。
- 计时：摸头提示没有自动消失计时（`idleYinTapHintGate.js` 无 `setTimeout`），提示一直显示到用户摸头，所以 CSS 隐藏期间不存在计时耗完的问题，关闭横幅后提示获得完整显示。因此未改用 JS。
- 未改 `InAppReminderBannerUI.js`、`main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 验证

- 定向单测：`fix-home-greeting-hide-tap-hint` / `fix-wide-messages-hide-hint-bubble` / `IdleYinTapAnchorUI` / `idleYinTapHintGate` 共 14 通过。
- `/?product=1` 1280×800 Playwright：见 `/workspace/home-greeting-tap-hint-shots/`。

## 未做

- 未标已验、未 push、未开 PR
