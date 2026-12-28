---
ledger: Testie T40 Growth Keepsakes 展示架里程碑卡片标题与说明换行偏碎
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/keepsake-series-shelf-caption-readability

分支 `fix/keepsake-series-shelf-caption-readability`，基线 `origin/develop` @ `9f6eef9b9`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

Testie T40 在 1440×900 宽屏查看 Yin's Collections → Practice imprints 时观察到：`Growth Keepsakes` 展示架（`focus-tiger/src/ui/KeepsakeArtifactSeriesShelfUI.js`）的里程碑卡片标题与说明换行偏碎。

原因：Practice imprints 抽屉宽 `min(400px, …)`，左右各 16px 内边距，展示架再各 12px 内边距与 1px 边框，内容宽约 342px。里程碑卡片沿用 `flex: 0 1 104px`，三张卡片并排，每张文字宽只有约 104px。静态复刻页面在 Chromium 中实测（系统字体，非产品 Nunito）：

- EN：`Keepsake received` 折成 2 行；`600 minutes of practice for this Keepsake`、`Reserved Keepsake for a practice milestone.` 各折成 3 行，每行约 1–3 个词。
- JA：`修行の節目のために用意された記念の品です。` 折成 3 行，末行只剩 `です。`。

## 本支修法

只改 `KeepsakeArtifactSeriesShelfUI.js` 的样式与里程碑网格的一个修饰类：

- 里程碑网格 `keepsake-series-imprint-grid` 增加 `keepsake-artifact-series-shelf__grid--milestones`，改为单列 `grid-template-columns: minmax(0, 1fr)`。
- 每张里程碑卡片改为整行横排：`display: grid; grid-template-columns: auto minmax(0, 1fr)`，图在左、文字在右并左对齐；图缩为 72×72，列间距 12px，卡片左右内边距 4px。文字可用宽度在 400px 抽屉里约 250px。
- 标题 `__name`：`line-height: 1.35`、`text-wrap: balance`、`overflow-wrap: break-word`。
- 说明 `__state` / `__note`：`line-height: 1.4` → `1.5`、`text-wrap: pretty`、`overflow-wrap: break-word`。
- 防溢出：展示架与卡片 `box-sizing: border-box`，卡片 `max-width: 100%`，保留 `min-width: 0`。
- 延续序列（Practice / Tea Keepsakes）的紧凑网格不变。
- 原色保持：`filter: none`、`opacity: 1` 未改；未加负外边距，不会压到下方青瓷架。

改后同一复刻页面实测：

- 400px 抽屉：EN 里程碑说明除 `3000 of 10,800 minutes toward this Keepsake` 折成 2 行（第二行 `this Keepsake`）外均为 1 行；JA 全部 1 行。
- 375px 视口（抽屉约 343px）：EN 说明多为 2 行、每行 4 个词以上；JA 末行 `品です。`，不再是单字尾。

未在真实产品壳 `/?product=1` 中截图核对，留待走查。

## 边界

仅改 / 新增 3 个文件：

- `focus-tiger/src/ui/KeepsakeArtifactSeriesShelfUI.js`
- `focus-tiger/src/ui/keepsakeArtifactSeriesShelfUi.test.js`
- `focus-tiger/docs/issue-entries/fix-keepsake-series-shelf-caption-readability.md`

未碰 `FocusCoinsPanelUI.js`、青瓷架、`Z_INDEX.md`、`ja.json`、`en.json`、`zh.json`、`localeSliceModules.js`。

## 测试

`focus-tiger/src/ui/keepsakeArtifactSeriesShelfUi.test.js` 新增 3 条守卫：

1. 里程碑网格带 `--milestones` 修饰类且为单列 `minmax(0, 1fr)`；卡片为图文横排 `auto minmax(0, 1fr)`，`width: 100%`、`min-width: 0`、`max-width: 100%`、`box-sizing: border-box`；图跨文字列左侧。延续序列网格不带该修饰类。
2. 标题 `text-wrap: balance`、说明 `text-wrap: pretty`、行高、`overflow-wrap: break-word`；展示架与卡片的 box-sizing / max-width 守卫；无 `white-space: nowrap`、无负外边距；EN / JA 里程碑说明仍正常渲染。
3. 里程碑图 `filter: none`，样式中 `__art` 仍为 `filter: none; opacity: 1;`，无半透明 opacity。

原有 8 条断言不变。
