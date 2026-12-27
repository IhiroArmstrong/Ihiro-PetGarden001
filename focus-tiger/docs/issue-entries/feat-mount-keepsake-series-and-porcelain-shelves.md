---
ledger: "#27 珍藏序列展示架 + 59 件瓷器同行珍藏展示架挂载进 Yin's Collections"
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/mount-keepsake-series-and-porcelain-shelves

分支 `feat/mount-keepsake-series-and-porcelain-shelves`，基线 `origin/develop` @ `df954ce00`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`#2771`（`KeepsakeArtifactSeriesShelfUI.js`，#27 展示层）与 `#2772`（`PorcelainCollectionShelfUI.js`，59 件瓷器同行珍藏展示架）都只做了独立组件，当时为避免与并行分支冲突没有接进 `FocusCoinsPanelUI.js`。两者合入后，本支做统一的薄挂载。

## 本支改动

- `focus-tiger/src/ui/FocusCoinsPanelUI.js`：
  - 在 `_renderMemorialSection` 中，紧跟 `appendSupremeKeepsakeShelf(this.imprintsListEl)` 之后追加 `appendKeepsakeArtifactSeriesShelf(this.imprintsListEl)`，#27 展示架排在 #26 金/银最高成就展示之后。该函数每次先 `replaceChildren()` 再重建，所以刷新、重开、切换语言都不会重复挂载。
  - 新增 `_renderPorcelainCollectionShelf()`，把 59 件瓷器展示架挂在 Practice imprints 标签页（`yin-coin-tabpane-imprints`）末尾，位于纪念印列表与共修赠图之后。展示架根节点是 `<section>`，所以放在 `<ul>` 列表之外的标签页容器里。每次刷新先移除旧节点再挂载，保证切换语言后文案同步更新且不重复。
  - 不改 #26 `SupremeKeepsakeShelfUI` 的金/银展示，不新增或修改任何存储键，不改展示架自身的原色样式（`filter: none`）。两个展示架都在面板内部滚动视口中，随内容滚动可达。
- `focus-tiger/src/ui/focusCoinsPanelShelfMount.test.js`：新增 4 项，在最小假 DOM 上实例化 `FocusCoinsPanelUI`，验证两个展示架在 Practice imprints 标签页正常挂载、#27 紧跟 #26 且金/银图位仍在、瓷器展示架渲染 59 张图、反复刷新 / 重开 / 切换标签页不重复、展示架图片均为 `filter: none`。
- `focus-tiger/src/ui/keepsakeArtifactSeriesShelfUi.test.js`：#27 展示层当时留下的守卫断言「面板不得引用 `KeepsakeArtifactSeriesShelfUI`」（注释写明接线推迟到 T127-K2 之后）。接线完成后该断言必然失败，改为断言面板在 #26 之后调用 `appendKeepsakeArtifactSeriesShelf(this.imprintsListEl)`。这是本支唯一超出「面板 + 新单测 + 过程记录」的文件，且不在 `/workspace/next-batch-bundles/` 任何 `.gate.json` 中。
- 本文件。

## 未改动

`KeepsakeArtifactSeriesShelfUI.js`、`PorcelainCollectionShelfUI.js`、`SupremeKeepsakeShelfUI.js`、`ConfideToYinUI.js`、Focus Circle 文件、`focus-tiger/desktop/*`、`marketing-site/*`、`localStateKeys.js`、locale 文件、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

见出包回执（双 Node 定向单测、`check-locale-slices`、仓库门禁、`bundle:pack` / `test:smoke` / 隔离 `bundle:verify`）。浏览器 `/?product=1` 走查留待后续。
