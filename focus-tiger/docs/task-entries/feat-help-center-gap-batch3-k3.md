---
kind: feature
id: feat-help-center-gap-batch3-k3
status: 待 PR 合入
updated: 2026-12-19
branch: feat/help-center-gap-batch3-k3
---

Help Center 与 Confide 知识库补齐 · 第 3 刀（收尾）：新增 KB-FUNC-0066～0068（共修纪念画、隐私分享与练习研究、应用内快捷键与系统提醒）。`yinMayRetrieve: true` · Help Center 三语正文与短答同源。G2：KB-FUNC-0050 菜单分组改为 Quiet gifts 并补高清/邮箱恢复句；KB-FUNC-0028 补邀请码与隐私边界。`kb-live-practice-study` → 0067；登记 `kb-live-co-practice-gift-art`、`kb-live-product-keyboard-shortcuts`。未改 `main.js` 与产品交互代码。

验收：`helpCenterCatalog.test.js`（84 篇）、`confideProductKnowledge.test.js`（65 可检索）、`confideKbRoutingMatrix.test.js`、`kbHelpSingleSourceK3/K4`、`audit:kb-live-entries`、`audit:kb-live-gap`（mapping drift 0 · batch-2 candidates 0）、`docs:check`、`test:smoke`。