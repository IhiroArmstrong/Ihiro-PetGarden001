---
ledger: T127-K2 阿寅嘴型同步开口说话 · 日常轻惊喜三场景（Relates to #631）
kind: progress
status: 跟进中
updated: 2026-12-29
---

# #2773 Listen to Yin 按钮 MutationObserver 循环修复

- 根因：`yinDailySceneVoiceWiring.js` 的 `refreshZenBtn` 每次都重写按钮文字、`aria-label` 和 `aria-pressed`。设置 `textContent` 会产生 childList 变更，页面级 MutationObserver 再次触发，形成循环，导致 `test:pr-smoke` 超时。
- 修复：只有值不同才写入 DOM；按钮和样式仍只在缺失时创建。两个 MutationObserver 都忽略仅涉及本模块按钮、样式的变更；按钮被移除时仍会重新创建，外部变更继续同步。同步过程增加有界的防重入保护。
- 回归测试：`src/ui/yinDailySceneVoiceWiring.test.js` 使用会把每次 DOM 写入回传的 MutationObserver，验证有界收敛，以及朗读状态、语言切换、卡片关闭、收藏与月度回顾的原有行为。
- 未改冻结语言文件、`localeSliceModules.js`、`SimpleSitUI.js`、`homeV2LeftQuietReflectionMount.js`。未标已验。
