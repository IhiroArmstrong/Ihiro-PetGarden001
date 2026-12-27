---
ledger: "R1.x #27 个人成长可扩展珍藏序列展示层（独立 shelf：延续序列 01–21 / 22–42 + 3 档修行纪念印图位 43–45）"
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/keepsake-artifact-series-display-27

分支 `feat/keepsake-artifact-series-display-27`，基线 `origin/develop` @ `22ebfd5dd`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`#27` 核心（`#2761`）已把 45 张 `keepsake-artifact-01..45` 接入可扩展珍藏序列的目录与发放规则，但展示层尚未接线。本单交付展示层独立 UI 模块。

为与修复丙 `T127-K2`（会改 `FocusCoinsPanelUI.js`）保持 0 文件重叠，**本单完全不改 `focus-tiger/src/ui/FocusCoinsPanelUI.js`**。把 shelf 挂进 Yin's Collections 的 Practice imprints 标签（紧跟 `#26` 的 `appendSupremeKeepsakeShelf(this.imprintsListEl)` 之后追加一行 `appendKeepsakeArtifactSeriesShelf(this.imprintsListEl)`）留作 `T127-K2` 合入后的后续小接线。

## 改动

- 新增 `focus-tiger/src/ui/KeepsakeArtifactSeriesShelfUI.js`，沿用 `SupremeKeepsakeShelfUI.js` 的毛玻璃小卡样式：
  - `buildKeepsakeArtifactSeriesDisplay(summary, { tipMode })`：纯展示模型；
  - `resolveKeepsakeArtifactSeriesDisplay(storage, opts)`：只读从练习聚合读取 `lifetimeMinutes` / `practiceDayCount` / `scoreEligibleLifetimeMinutes`，茶路径按 tip-jar `tipped` 判定 paid / free；不写任何存储键；
  - `createKeepsakeArtifactSeriesShelf(doc, model, translate)`（别名 `buildKeepsakeArtifactSeriesShelf`）；
  - `appendKeepsakeArtifactSeriesShelf(listEl, storage, opts)`（别名 `mountKeepsakeArtifactSeriesShelf`），失败时返回 null，不影响面板。
  - 3 档修行纪念印图位：600 / 3,000 / 10,800 分钟 → 素材 43 / 44 / 45，按累计真实修炼分钟显示「已获得 / 在路上」及进度；
  - 延续序列：练习路径 01–21（score 42 之后）、茶 / 免费路径 22–42（付费 score 18、免费 score 24 之后），展示已获得的延续珍藏，并附一张「下一件珍藏」预览与温和的「继续增加」说明；全部收齐时显示收齐说明；
  - 所有图片原色展示（`filter: none`，不压暗、不降透明度），含未获得与预览项。
- 切片 `focus-tiger/src/locales/slices/keepsake-artifact-series.json` 追加展示文案键（EN `Keepsake / Keepsakes` 且无宗教词；ZH `同行珍藏 / 成长珍藏`；JA `記念の品`）。不改 `en/ja/zh.json`，不提交 `localeSliceModules.js`。
- 新增单测 `focus-tiger/src/ui/keepsakeArtifactSeriesShelfUi.test.js`。

## 边界

- 未改 `FocusCoinsPanelUI.js`、`SupremeKeepsakeShelfUI.js`、`keepsakeArtifactSeries.js`、`practiceImprint.js`、`ConfideToYinUI.js`、`coldStartSixtySecondStarter.js`、`DailyZenQuoteCardUI.js`、`MicroRitualUI.js`、`innerMirrorMonthlyReviewUI.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、Focus Circle 相关文件、`ISSUE_LEDGER.md`、`localeSliceModules.js`。
- 存储键与代码标识符不变。

## 后续

- `T127-K2` 合入后，在 `FocusCoinsPanelUI.js` 的 `_renderMemorialSection` 中 `appendSupremeKeepsakeShelf(this.imprintsListEl);` 之后追加一行挂载调用。
