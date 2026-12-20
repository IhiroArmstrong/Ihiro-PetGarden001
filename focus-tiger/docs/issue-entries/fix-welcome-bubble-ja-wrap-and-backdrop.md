---
ledger: TODO-023（5173 后新增 #15）Mac 宽屏 JA 再次造访欢迎气泡：「す。」孤行 + 气泡背后隐约透出
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/welcome-bubble-ja-wrap-and-backdrop

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `9e1578821a`。

## 根因

- 气泡外观由 `src/ui/FlowerBlowWelcomeBubbleUI.js` 内联样式决定：`max-width:min(340px,calc(100vw - 48px))`（约 :156）、`JADE_SURFACE` 的 `background:rgba(255,255,255,0.90)`（:35）、尖角同为 0.90（:200）。
- ① `どんな一日でも、寅はいつでもここにいます。` 在 15px Noto Sans JP + palt 下实测约 284.7px，恰好等于 340px 气泡的内容宽（330.7 − 44 padding − 2 border），余量几乎为 0；macOS Hiragino Sans 字面略宽时就会把句末「す。」挤到第二行。
- ② 0.90 白底 + 背后内容，半透明会让背后元素隐约透出。实测 1280×800 / 1440×900 下左栏计时圈与 `00:00`（约 x 99–221）与居中气泡（1280 下约 x 475 起）并不重叠。

## 改动（纯 CSS，零 JS 重叠）

- `src/styles/ja-typography.css`：新增 `@media (min-width: 1280px)` 且仅 `html[lang='ja']` 生效的覆盖：气泡 `max-width` 提到 `min(440px, …)`，句段 `white-space:nowrap`，气泡与尖角底色改为不透明 `rgb(255,255,255)`。内联样式未加 `!important`，样式表 `!important` 可覆盖。
- `src/styles/jaWelcomeBubbleWidePolish.test.js`（新增契约单测）。
- 未改 `FlowerBlowWelcomeBubbleUI.js` / `flowerBlowWelcomeCopy.js`（与待合入的 `fix-welcome-bubble-live-locale-refresh` 零文件重叠）、`main.js`、`marketing-site/`、账本。
