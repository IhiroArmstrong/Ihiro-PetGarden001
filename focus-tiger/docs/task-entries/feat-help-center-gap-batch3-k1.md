---
kind: feature
id: feat-help-center-gap-batch3-k1
status: 待 PR 合入
updated: 2026-12-18
branch: feat/help-center-gap-batch3-k1
---

Help Center 与 Confide 知识库补齐 · 第 1 刀：新增 KB-FUNC-0057～0060（每日觉察、站内消息、我的常用、内在镜子）。`yinMayRetrieve: true` · Help Center 三语正文与短答同源。未改 `main.js` 与产品交互代码。

验收：`helpCenterCatalog.test.js`（76 篇）、`confideProductKnowledge.test.js`（57 可检索）、`confideKbRoutingMatrix.test.js`、`kbHelpSingleSourceK3/K4`、`audit:kb-live-entries`、`audit:kb-live-gap`（mapping drift 0）、`docs:check`、`test:smoke`。