---
ledger: 59 件瓷器同行珍藏展示架独立 UI
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/porcelain-collection-display-shelf-59

分支 `feat/porcelain-collection-display-shelf-59`，基线 `origin/develop` @ `22ebfd5dd`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`#2768` 已合入 `focus-tiger/src/core/porcelainCollectionCatalog.js`（59 件已批准瓷器，按釉色分为 10 个系列）与三语目录切片 `porcelain-collection-catalog.json`。本支只新增独立的只读展示架组件，不接线；待第 18 批合入后，再在 `FocusCoinsPanelUI.js` 统一做 1 行挂载。

## 本支改动（仅新增 4 个文件）

- `focus-tiger/src/ui/PorcelainCollectionShelfUI.js`：独立只读展示架。
  - `createPorcelainCollectionShelf(options)`：返回完整 `<section>` 容器。`options` 可选 `document`、`locale`（用 `tInLocale` 取指定语言）、`translate`（自定义翻译函数，便于测试或预览）、`initialSeriesId`（无效时回到「全部」）。
  - `appendPorcelainCollectionShelf(container, options)`：挂载到容器并返回节点；容器内已有展示架时直接返回已有节点，不重复挂载；容器无效或构建失败时返回 `null`，不影响调用方。
  - 默认按 `PORCELAIN_COLLECTION_SERIES` 的 10 个系列分组，渲染全部 59 件的图片、三语名称与短描述；顶部提供「全部 59 件」+ 10 个系列的筛选按钮（`aria-pressed`），筛选状态只存在组件内存中，不读写任何浏览器存储。
  - 图片全原色：样式与行内样式均为 `filter: none`，`loading="lazy"`、`decoding="async"`，路径保持 `/ui/collection-objects/<filename>`，`alt` 为三语名称。
  - 样式一次性幂等注入 `<style id="porcelain-collection-shelf-styles-v1">`，暖纸毛玻璃底色 `rgba(255, 252, 245, 0.62)`，含 `prefers-reduced-motion` 降级；不改外部全局 CSS。
  - DOM 全部用 `createElement` + `textContent` 构建，不用 `innerHTML`。
- `focus-tiger/src/locales/slices/porcelain-collection-shelf-ui.json`：EN / ZH / JA 三语，9 个 `PORCELAIN_COLLECTION_SHELF_*` 键（标题、副标题、筛选组无障碍标签、「全部」标签、件数计数、系列件数、区域无障碍标签、图片 alt）。与目录切片键无冲突，不改基础 locale JSON。口径：Keepsake / 同行珍藏 / 記念の品；英文无宗教词。
- `focus-tiger/src/ui/PorcelainCollectionShelfUI.test.js`：11 项，覆盖 10 系列 / 59 件完整渲染、图片路径与 lazy/async/alt、原色 `filter: none`、样式只注入一次、系列筛选与切回全部、`initialSeriesId`、全程零存储读写、三语切片键非空且无禁用词、三语渲染、真实 i18n 字典取词、挂载与防重复挂载。
- 本文件。

## 未改动

`FocusCoinsPanelUI.js`、`SupremeKeepsakeShelfUI.js`、`KeepsakeArtifactSeriesShelfUI.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`main.js`、基础 locale JSON、`localeSliceModules.js`（生成文件，测试后还原）、`ISSUE_LEDGER.md`。

## 验证

见出包回执（双 Node 定向单测、`check-locale-slices`、仓库门禁、`bundle:pack` / `test:smoke` / 隔离 `bundle:verify`）。组件尚未接入任何面板，因此本支不做浏览器模拟点击；接线后再做 `/?product=1` 走查。
