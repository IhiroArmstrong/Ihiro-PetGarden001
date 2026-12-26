# T119 自定义仪式分享链接完整可见与导入态清掉分享残留（fix/custom-ritual-share-input-and-import-context-clear）

- 日期：2026-12-26（北京时间）
- 分支：`fix/custom-ritual-share-input-and-import-context-clear`
- 基准：`origin/develop` = `839f6e0d8`（派单时记录为 `dd0460f4f`；其后仅合入 `docs/STATUS.md` 自动刷新，与本刀文件无交集）
- 来源：Testie 批次 T3 的 T119 会员自定义仪式分享/导入闭环，截图 `01-ritual-share-card.png`、`02-ritual-import-preview.png`
- 范围：`focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`、新增 `focus-tiger/src/ui/customRitualShareInputAndImportContext.test.js`、本记录。未改 `ISSUE_LEDGER.md`、locale 文件、`main.js`、`index.html`、`cloud/**`。
- 状态：待人工验收（不标已验）。未跑 Playwright。

## 问题

- **P2-1**：分享链接行是单行 `input`，和 Copy link 并排。可视区只露到 `...?product=1&`，关键的 `practiceShare=` 码被截在框外，看起来像链接没生成完。
- **P2-2**：分享状态行和分享链接行挂在面板 header。切到 `Import from link or code` 后，上一轮的 `Link copied.` 和分享链接行仍留在导入预览上方，分享态和导入态混在一起。

## 修复

- **P2-1**：分享链接展示改为只读 `textarea`（`rows=2`），保留 `data-testid="custom-rituals-share-url"`、`readOnly`、`.value` 与 `.select()`。点击或聚焦时全选，方便复制。样式只作用于非导入粘贴行的分享链接行：纵向堆叠、链接框占满宽度，`word-break: break-all` / `overflow-wrap: anywhere` 换行显示完整 URL。导入粘贴行仍用原来的横向布局。
- **P2-2**：进入分享预览/导入宿主（`_showSharePreviewHost`，含 `Import from link or code` 与 `practiceShare` 深链）时调用 `_clearShareContext()`：隐藏并清空分享状态、隐藏分享链接行并清空其值、隐藏用户环境音提示。回到列表后再次 Share 仍走原来的生成、展示与复制流程。若分享请求在用户已进入导入视图之后才返回，不再把链接行或 `Link copied.` 画回导入态。

## 测试

`src/ui/customRitualShareInputAndImportContext.test.js`：
- 分享字段是可换行的只读 textarea，testid 不变，样式含换行与纵向堆叠。
- 分享后字段值包含完整 `practiceShare=` 码，点击可选中。
- 进入 Import 后 `Link copied.` 与分享链接行被清掉；回到列表再 Share 恢复正常分享展示。
- 分享在进入 Import 之后才完成时，不会把分享残留画回导入视图。
