---
ledger: 知识库 KB 短答中的 Focus tiger (Samatia) 统一收口为 Samatia
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/product-knowledge-catalog-brand-samatia · 知识库短答旧品牌名收口

基线：origin/develop 46e266695。分支 fix/product-knowledge-catalog-brand-samatia。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。

## 摸底

在 `focus-tiger/src/core/confide/productKnowledgeCatalog.json`（99 条）内扫描 `Focus tiger` / `Focus Tiger` / `フォーカス・タイガー`：

- 对外短答仅 1 处：`KB-EDU-0005` 的 `shortAnswerEn` 开头 “Growth Journey is a five-stage guide in Focus tiger (Samatia) that reflects …”。
- 顶层 `source` 为仓库路径 `focus-tiger/docs/product-knowledge-base.md`，属基础设施路径，保留。
- `keywords`（用户提问匹配词）中没有旧品牌名，无需处理。
- `focus-tiger/cloud/` 下没有该 catalog 的冻结镜像，也没有依赖其 hash 的测试。

## 改动

| 文件 | 位置 | 前 | 后 |
|---|---|---|---|
| focus-tiger/src/core/confide/productKnowledgeCatalog.json | KB-EDU-0005 shortAnswerEn | `guide in Focus tiger (Samatia) that` | `guide in Samatia that` |
| focus-tiger/src/core/confide/productKnowledgeCatalogBrandGuard.test.js | 新增 | — | 断言全部对外短答（shortAnswerEn / capabilityStatementEn）不含旧品牌名；KB-EDU-0005 以 “guide in Samatia” 开头；source 路径不变 |
| focus-tiger/docs/issue-entries/fix-product-knowledge-catalog-brand-samatia.md | 新增 | — | 本记录 |

## 未改

- 帮助中心 `HELP_CENTER_ARTICLE_KB_EDU_0005_BODY`（en/zh/ja）在 `focus-tiger/src/locales/slices/help-center.json`，已由在途绿包 fix-samatia-brand-residual-locale-slice 收口，本刀不碰，避免文件重叠。`helpCenterCatalog.test.js` 只对 `yinMayRetrieve === false` 的 help-only 条目要求英文正文与 catalog 一致，KB-EDU-0005 为 `yinMayRetrieve: true`，不受影响。
- 冻结的 `{en,ja,zh}.json`、`localeSliceModules.js` 未改。
