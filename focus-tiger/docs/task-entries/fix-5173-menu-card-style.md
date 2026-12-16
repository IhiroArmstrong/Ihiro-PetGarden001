---
id: fix-5173-menu-card-style
kind: feature
status: 进行中 · 旁支 fix/5173-menu-card-style
updated: 2026-12-17
---

5173 手测第 21 项：宽屏 More sit options / Preferences 与窄屏 Sit options 均为一行一张独立圆角卡片。宽屏规则限定在 `.ft-wide-more__menu`；窄屏在 `NarrowIdleShell.js` 内限定 `.ft-narrow-sheet`，不靠宽屏全局泄漏。PO 已点头窄屏也做一行一卡。未标已验。
