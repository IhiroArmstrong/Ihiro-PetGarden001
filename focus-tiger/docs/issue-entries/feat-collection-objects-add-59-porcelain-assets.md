---
ledger: Yin's Collections 入库 59 张新瓷器透明底 PNG
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/collection-objects-add-59-porcelain-assets

分支 `feat/collection-objects-add-59-porcelain-assets`，基线 `origin/develop` @ `ef48c21f1`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

Armstrong 2026-12-27 拍板：将完好的 59 张新瓷器透明底 PNG 入库，扩充 Yin's Collections。素材已去水印、抠透明底，并优化至最长边 1024px。

## 本支改动

- 将 59 张 RGBA PNG 拷入 `focus-tiger/public/ui/collection-objects/`。原有 25 张保留不动，入库后该目录共 84 张 PNG。
- 原图底脚被裁平而剔除的 7 张（源编号 `1463`、`4408`、`4896`、`7298`、`8163`、`8323`、`8485`）未拷入。
- 新增守卫单测 `focus-tiger/src/core/collectionObjectsAssets.test.js`：
  - 原有 25 张与新增 59 张文件名都在，总数为 84，且新旧文件名无冲突；
  - 59 张新图均为合法 PNG，IHDR 颜色类型为 6（RGBA），最长边不超过 1024；
  - 7 个被剔除的源编号均不在目录中。
- 本支只入库素材，不改 `FocusCoinsPanelUI.js`、不改任何 locale 切片或基础字典，也不把新图接入展示目录。新图何时、如何出现在 Yin's Collections 由后续接线决定。

## 验证

- Node 24 与 Node 20：`collectionObjectsAssets.test.js` 3/3，连同 `focusCoinsSurface.test.js` 共 11/11。
- `docs:check`、`rules:doc-check`、`copyright:header-check` 与 `bundle:pack` 门禁见出包回执。
