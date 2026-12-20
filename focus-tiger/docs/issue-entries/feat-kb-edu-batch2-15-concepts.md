---
ledger: KB-EDU 第二批 15 问（KB-EDU-0014–0028）科普概念短答入库
kind: progress
status: 跟进中
updated: 2026-12-20
---

# feat/kb-edu-batch2-15-concepts

状态：跟进中。AI 起草，待 PO 逐条语气抽查；未标已验。

## 内容

- 按第一批 `KB-EDU-0001`–`0004`（§4.7）与 `0007`–`0013` 的同口径接入 15 条科普概念短答：专注与静坐（0014–0017）、正念与身体觉察（0018–0021）、情绪与个人成长（0022–0025）、禅宗哲学与静修文化（0026–0028）。
- `productKnowledgeCatalog.json` 新增 15 条（`yinMayRetrieve: true` · `helpCenterVisible: true` · `learn` · order 75–89），含 en / zh / ja 检索关键词。
- `help-center.json` 新增 15 篇 en / zh / ja 标题与正文。
- `product-knowledge-base.md` 新增 §4.18（YAML 字段同 §4.7，审核状态标「未审核（待 PO 语气抽查）」）。
- `confideKbRoutingMatrix.js` 每条补 3 个 must-hit fixture；`audit-kb-live-gap.js` cross-cutting 列表补 15 个 id 并刷新 `kb-live-gap-audit.md`。
- 关键词微调：`歩行瞑想` 含 `KB-EDU-0003` 的 `瞑想` 子串会打平，故不收录；`KB-EDU-0014` 补 `mind wanders`、`坐禅时走神`。
- 未改：`main.js`、`PRINCIPLES.md`、`PRODUCT_POSITIONING.md`、`task-kb-practice-edu-concepts.md`、`task-t79-contemplative-inquiry.md`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`TASKS.md`、既有 FUNC / 第一批 EDU 条目内容、Confide 路由逻辑。

## 验证

- 定向单测：`confideProductKnowledge.test.js` · `confideKbRoutingMatrix.test.js` · `helpCenterCatalog.test.js` · `helpCenterSituationNavigator.test.js` · `audit-kb-live-gap.test.js` 等通过。
- `audit-kb-live-gap.js`、`check-locale-slices.js`、`docs:check` 通过。
