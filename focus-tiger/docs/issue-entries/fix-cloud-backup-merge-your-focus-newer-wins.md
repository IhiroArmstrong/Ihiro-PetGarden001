# fix/cloud-backup-merge-your-focus-newer-wins — Your Focus 云端合并按 updatedAt 较新优先

- 基线：`origin/develop` `9b1f8e4e3989e50544123b3e977bc6b2cc6797f9`
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，待推 bundle；**未标已验**，不替 Armstrong 拍板。
- 来源：`#642` 本机与加密云备份数据层审核 P2-4。云端合并 `Your Focus`（`focus-tiger.growth-journey-focus-stage.v1`）原先固定以云端为准，旧云端选择可能盖掉本机更新的选择。
- 未改：`practiceBackupSnapshot.js`、`practiceBackupLocalIo.js`、`practiceBackupSync.js`、`LocalPracticeDataUI.js`、`GrowthJourneyDetailUI.js`、`CustomRitualsLibraryPanelUI.js`、`ColdStartOpeningStageUI.js`、`ISSUE_LEDGER.md`、基础语言总账 `en/ja/zh.json`。
- 零冲突：`/workspace/next-batch-bundles/` 现有 5 个 `.gate.json` 均不含 `growthJourneyStage.js` 与 `practiceBackupCloudMerge.js`。

## 改动

1. `focus-tiger/src/core/growthJourneyStage.js`
   - `writeGrowthJourneyFocusStage(storage, stage, options)` 写入 `{ focusStage, updatedAt }`。`updatedAt` 为有限正整数 UTC 毫秒，默认 `Math.trunc(Date.now())`；测试可传 `options.updatedAt` 或 `options.now`。两参数调用保持兼容。显式 `null`（未选择）同样写入 `updatedAt`。
   - `sanitizeGrowthJourneyFocusStageValue` 白名单保留有限正整数 `updatedAt`；0、负数、小数、字符串、`NaN`、`Infinity` 丢弃。没有 `updatedAt` 的旧记录仍是 `{ focusStage }`（可带原有 `reflection`）。
2. `focus-tiger/src/core/practiceBackup/practiceBackupCloudMerge.js`
   - 双方都有合法 `updatedAt` 时：本机更新则保留本机，云端更新或时间相同则保留云端。
   - 仅一方有、或双方都没有合法 `updatedAt`（旧记录）时，回退为原先的云端优先。
   - `cloudVal == null` 仍保留本机。

## 回归

- 新增 `focus-tiger/src/core/practiceBackup/yourFocusCloudMergeNewerWins.test.js`。
- 既有测试读取的是 `.focusStage`，没有对整段存储 JSON 做 `{ focusStage }` 的全等断言，因此新增字段不改既有断言。

## 改动文件

- `focus-tiger/src/core/growthJourneyStage.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupCloudMerge.js`
- `focus-tiger/src/core/practiceBackup/yourFocusCloudMergeNewerWins.test.js`
- `focus-tiger/docs/issue-entries/fix-cloud-backup-merge-your-focus-newer-wins.md`
