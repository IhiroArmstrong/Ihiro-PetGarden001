---
kind: feature
id: feat-help-center-gap-batch3-k2
status: 待 PR 合入
updated: 2026-12-18
branch: feat/help-center-gap-batch3-k2
---

Help Center 与 Confide 知识库补齐 · 第 2 刀：新增 KB-FUNC-0061～0065（本机成长日记、练习观察纸、勋章印记、芥子须弥与静思典藏印、结束后下一步练习建议）。`yinMayRetrieve: true` · Help Center 三语正文与短答同源。`kb-live-mustard-seed-seal` 与 CA-01～12 链至 KB-FUNC-0064；补齐 0061/0062/0063/0065 live 登记。未改 `main.js` 与产品交互代码。

验收：`helpCenterCatalog.test.js`（81 篇）、`confideProductKnowledge.test.js`（62 可检索）、`confideKbRoutingMatrix.test.js`、`kbHelpSingleSourceK3/K4`、`audit:kb-live-entries`、`audit:kb-live-gap`（mapping drift 0）、`docs:check`、`test:smoke`。