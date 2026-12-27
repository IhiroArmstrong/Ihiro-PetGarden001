---
ledger: 排队表 #16 · 自定义练习库列表排序（Recent 默认 / Most used / Name A–Z）
kind: progress
status: 跟进中
updated: 2026-12-27
---

# feat/custom-rituals-library-sorting（2026-12-27，Asia/Shanghai）

分支 `feat/custom-rituals-library-sorting`，基线 `origin/develop` @ `b89b065e4`。排队表 #16 的纯用户体验项：在已合入的「我的练习」排序下拉上补齐 **Most used**，并把会话默认改为 **Recent**。只出本地 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md`。

## 背景

`origin/develop` 已有排序下拉（#2699 核心 + UI 接线）：My order（默认）/ Recently used / Title / Duration。本次派单要求 Recent（默认）/ Most used / Name (A–Z)。为不回退已交付的 My order 与 Duration，保留这两项，新增 Most used，默认改为 Recent。

## 改动

| 文件 | 说明 |
| --- | --- |
| `focus-tiger/src/core/customRitualSort.js` | 新增纯排序模块：`normalizeCustomRitualSortMode`、`sortCustomRitualLibraryItems`（recent / most_used / name，不改入参，畸形字段不抛错）；另含 `recordCustomRitualLibraryUse`，把完成次数 `useCount` 与 `lastUsedAt` 记在既有已登记的 `focus-tiger.custom-rituals.v1` 记录里，不新增存储键 |
| `focus-tiger/src/core/customRitual/customRitualSchema.js` | 读取与写入时保留合法的 `useCount` / `lastUsedAt`（此前未知字段会被丢弃） |
| `focus-tiger/src/core/customRitual/customRitualStarters.js` | 起始模板因语言刷新被替换时保留其使用次数与最近使用时间 |
| `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js` | 下拉顺序 Recent / Most used / Name (A–Z) / Duration / My order；默认 Recent（内存会话态，不持久化）；未知值回到 Recent；`data-testid` 改为 `custom-rituals-sort`；recent / most_used / title 走新模块（按当前语言排序） |
| `focus-tiger/src/ui/customRitualsLibraryIdleSurface.js` | 自定义练习完整完成（非提前离开）时记录一次使用；Focus Circle 见证提示调用保持在最前 |
| `focus-tiger/src/locales/slices/custom-rituals-library-sorting.json` | 新增独立切片 EN / ZH / JA |
| `focus-tiger/src/core/customRitualSort.test.js` | 新增核心单测 |
| `focus-tiger/src/ui/customRitualsLibrarySortingUi.test.js` | 新增 UI 单测 |
| `focus-tiger/src/ui/focusCircleMeditationLibraryPanelsEdgeGuard.test.js` | 「Copy as mine」双击用例改为点起始模板自己的复制按钮（Recent 默认下新副本会排到最前），断言不变 |
| `focus-tiger/src/ui/customRitualFileIoAndSortUI.test.js` | 既有排序用例的默认值、未知值回退与选项文案断言对齐新默认 Recent 与新选项 |
| `focus-tiger/docs/issue-entries/feat-custom-rituals-library-sorting.md` | 本记录 |

未触碰 `localStateKeys.js`、`localBackupStorageRegistry.js`、`main.js`、`localeSliceModules.js`（生成文件，不提交）及 en/zh/ja 总账。

## 验证

- 双 Node（v24.24.0 / v20.20.2）定向单测：custom ritual 全部既有用例 + 新增用例 + jaCopyGuards + samatiaUserFacingResidualScan，254/254。
- `check-locale-slices`、`docs:check`、`rules:doc-check`、`queue:check`、`tasks:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check` 通过。
- `1440×900` `/?product=1` 模拟点击：默认 Recent 为 Lotus Pause → Zebra Calm → Amber Breath；Most used 为 Amber Breath → Lotus Pause → Zebra Calm；Name (A–Z) 为 Amber Breath → … → Zebra Calm；0 console error、0 page error。
- 真机人工验收未做，不标已验。
