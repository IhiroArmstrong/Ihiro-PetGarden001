---
ledger: 'SCENARIO_TESTS Phase 2 · Quiet Line（今日静语）卡片背景透底对比度 P2'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-quiet-line-card-contrast

状态：**跟进中**（未标已验）。基线 `origin/develop` `d31dc5d94`。只改 Quiet Line 卡片底色，未动 `ISSUE_LEDGER.md`；与已有 3 个 bundle（`b1e98c763`、`ccad8539d`、`6a54a7eda`）改动文件零交集。

## 问题
Phase 2 第 7 批实测：Quiet Line 卡片背景偏透明，阿寅的爪子/身体透出压在副标题 "A small gift of words…" 上，对比度偏低。

## 根因
- 卡片每日底图（`DIGITAL_WALLPAPER_STILLS`，如 `magic-book-reading/frame_030.png`）是透明 PNG，约 63% 像素完全透明。
- `createGlassCard()` 把 `background:GLASS_FILL`（rgba(255,252,245,.62)）写在**行内样式**上，行内样式优先于组件样式表里的 `.daily-zen-quote-card { background: ${GLASS_FILL} }`，所以只改样式表不会生效。

## 改动
- `focus-tiger/src/ui/DailyZenQuoteCardUI.js`：新增导出常量 `QUIET_LINE_CARD_FILL = 'rgba(255,252,245,.90)'`，在 `createGlassCard()` 之后把卡片根节点行内 `background` 设为该值。描边/圆角/阴影/模糊不变；样式表规则保留 `GLASS_FILL`，使 A11 `check:glass-card-roots`（禁止卡片根近不透明奶油底）仍通过。
- 新增 `focus-tiger/src/ui/dailyZenQuoteCardContrast.test.js`：断言常量值、构造后根节点行内底色为 `rgba(255,252,245,.90)`、样式表仍用 `GLASS_FILL`。
- 后续调整：底色透明度 `.96 → .90`，避免撞 A13 `glass-card-visual-guardrail`（`isOpaqueCreamPlateRgb` 把 `a >= 0.93` 的浅米白底判为不透明奶油板，`isWarmSanctuaryGlassRgb` 要求 `a < 0.93`）。单测补充断言 alpha 落在 `[0.35, 0.93)`。与 PR #2407 Reflection / `?` 卡同口径 `0.90`。

## 验证
- 按派单要求零 Chromium / 零 Vite，未做浏览器截图自检；视觉效果待后续单通道模拟点击或人工确认。
- 备注：`glassPanelStyles.js` 注释写明浮在阿寅上方的卡改近不透明（~0.93–0.98）需产品拍板；本次按派单要求执行，与上一包 Reflection / `?` 卡同口径。
