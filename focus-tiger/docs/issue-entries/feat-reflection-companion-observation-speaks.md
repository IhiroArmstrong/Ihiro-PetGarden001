---
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/reflection-companion-shipping · Reflection Companion 观察句让小老虎开口

叠在 `723791c6f`（Reflection Companion 开放正式版）之上。PO Armstrong 2026-12-21 11:06。未 push、未开 PR、未合，不标已验。

## 改动

- `focus-tiger/src/core/yinRequiredLineSpeech.js`：新建，与首页问候刀内容完全相同（同一路径同一内容，合并时视为同一新增，不冲突）。仅 Electron macOS 桥朗读，不受 Voice announcements 限制，`stop()` 只停自己发起的朗读。
- `focus-tiger/src/ui/TigerReflectionMoment.js`：`_showReflectionCompanionObservation()` 显示观察句后朗读屏幕上那句（生成句、未付费/非 en·ja 的固定观察句、危机固定安全句都算屏幕上的观察句）；同一句不重念。进入 Daily Wisdom 落地页（观察句所在问题区被隐藏）、`_finish()`、`_teardownDom()` 时停止。Reflection 已关闭或已进入落地页后迟到的生成结果不朗读。
- `focus-tiger/src/ui/reflectionObservationSpeech.test.js`：定向单测。

未改未付费邀请行为、`outputGate.js`、`GENERATION_SURFACES.md`、`main.js`、账本与追踪表。Reflection 卡片本身是底部玻璃卡（blur 只作用于卡片背后），无整屏背景，未改。
