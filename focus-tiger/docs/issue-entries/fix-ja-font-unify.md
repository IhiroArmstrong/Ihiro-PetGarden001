---
ledger: 日语版界面汉字与假名字体/字号不统一
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/ja-font-unify

## 本支（方案 A · Armstrong 拍板）

- 根因核对（基于 `origin/develop` `3a8761c2`）：
  1. `design-tokens.css` 全局 `--font-family` 含 `Noto Sans SC`、无日语字体；`html.ft-desktop-shell` 把 `PingFang SC` 排在 `Hiragino Sans` / `Yu Gothic UI` 前。
  2. `index.html` 写死 `lang="en"`；`i18n.js` 初始化/切语言未同步 `document.documentElement.lang`。
  3. 面板多用 `font: inherit`，逐字回退导致同一句汉字/假名落到不同字体；多处硬编码 `Noto Sans SC`。
- 自托管 `@fontsource/noto-sans-jp` 400/500/700（Vite 打包进 assets，不走 CDN）；`src/styles/ja-typography.css` 由 `main.js` 导入。
- `html[lang="ja"]` / `html.ft-desktop-shell[lang="ja"]` 覆盖 `--font-family` 为 `Noto Sans JP, Hiragino Sans, Hiragino Kaku Gothic ProN, Yu Gothic, Meiryo, sans-serif`（无中文字体）。
- `syncDocumentDocumentElementLang`：`bootLocaleFromPreference` / `setLocale` 同步 `document.documentElement.lang`（`en` / `ja` 等与 localeRegistry 一致）。
- 日语态 `font-feature-settings: "palt"`；`#focus-hud` 与 `tabular-nums` 处改用 `tnum`。
- 产品 UI 硬编码 `Noto Sans SC` 改为 `var(--font-family, …)`（含 VoiceCommandChrome；Onboarding / daily-wisdom / breath-pacer 等衬线装饰字族保留为例外）。

## 不要改（已遵守）

- 不改 `ISSUE_LEDGER.md` 已有行；不标已验。
- 不改第 36/37 项顶栏/验证码（`homeLayoutV2TopBar.js` / `EmailJourneyRestorePanelUI.js`）。

## 仍须

- 模拟浏览器点击：`/?product=1` 切日语，查 `html[lang=ja]`、`document.fonts`、`getComputedStyle` 与「マイ稽古」等观感（主控安排；本刀本地提交后先不 push）。
- 不标已验。
