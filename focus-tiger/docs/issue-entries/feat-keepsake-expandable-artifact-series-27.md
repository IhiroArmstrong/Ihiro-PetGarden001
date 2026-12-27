---
ledger: R1.x #27 个人成长可扩展珍藏序列（挂载 45 张 keepsake-artifact 素材 + 3 档修行纪念印独立图位）
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/keepsake-expandable-artifact-series-27

分支 `feat/keepsake-expandable-artifact-series-27`，基线 `origin/develop` @ `b89b065e4`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`#2751` 已把 45 张 `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-01..45-*.png` 预入库，但尚未接线。现有珍藏发放存在上限：

- 圣所尊贵同行珍藏：17 枚，`score = 42` 时到顶；
- 茶 / 免费善意同行珍藏：9 枚，付费路径 `score = 18`、免费路径 `score = 24` 时到顶。

到顶后长期修炼者不再获得新珍藏。本单新增独立模块把 45 张素材接入可扩展珍藏序列，突破上述上限。

## 改动

- 新增 `focus-tiger/src/core/keepsakeArtifactSeries.js`：
  - 45 条有序目录（精确文件名，路径 `/ui/support/keepsake-artifacts/...`，`filter: 'none'` 原色展示）；
  - 圣所延续池 `01–21`（上限 score 42 之后，每 +3 score 发 1 枚）；
  - 茶 / 免费延续池 `22–42`（付费 score 18、免费 score 24 之后，每 +3 score 发 1 枚）；两池互不重叠；
  - 修行纪念印 3 档独立图位：600 分钟 → `43`，3,000 分钟 → `44`，10,800 分钟 → `45`，不进入任一延续池；
  - 纯派生计算，不新增存储键；非法 / NaN / 负数输入归零，超大 score 封顶在池大小，不抛错。
- `sanctuaryBadges.js` / `practiceBadgeAward.js` 仅追加薄接线 re-export；既有徽章 id、阈值、`badgeIds` 存储键与数组内容不变（延续 id 以 `keepsake-artifact-NN` 命名空间区分，不写入既有 `badgeIds`）。
- 新增三语切片 `focus-tiger/src/locales/slices/keepsake-artifact-series.json`（EN `Keepsake`、ZH `同行珍藏 / 成长珍藏`、JA `記念の品`）。
- 新增单测 `focus-tiger/src/core/keepsakeArtifactSeries.test.js`。

## 边界

- 未改 `practiceImprint.js`、`FocusCoinsPanelUI.js`（#26 绿包占用）、`HelpCenterUI.js`、`focus-tiger/cloud/`、`confide/`、`ISSUE_LEDGER.md`、`en/ja/zh.json`、`localeSliceModules.js`。
- 展示层 UI 挂载未在本单范围：本单交付目录、发放规则与图位配置，供后续珍藏面板接线引用。

## 验证

- 双 Node（v24.24.0 / v20.20.2）定向单测：`keepsakeArtifactSeries`、`sanctuaryBadges`、`practiceBadgeAward`、`tipKindnessBadges`、`jaCopyGuards`、`jaLocaleSlicesParityGuard`、`samatiaUserFacingResidualScan`。
- 仓库门禁与 `bundle:pack` / 隔离 `bundle:verify` 见出包回执。
