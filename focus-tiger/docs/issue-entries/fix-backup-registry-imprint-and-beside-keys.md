---
ledger: "#642 P2-2 · 本机备份/重置登记补 practice-imprint.v1 与 focus-circle-beside.v1"
kind: progress
status: 待合入
updated: 2026-12-26
---

# #642 P2-2 备份登记补纪念印与旁听席一次性码（2026-12-26，Asia/Shanghai）

分支 `fix/backup-registry-imprint-and-beside-keys`，基线 `origin/develop` @ `11391cbb5`。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 问题

`focus-tiger.practice-imprint.v1`（纪念印 `awardedIds` / `revealedIds` / `awardedAt`）与 `focus-tiger.focus-circle-beside.v1`（旁听席一次性码）此前只在 `localStateKeyLiteralScan.js` 的 shrink-only 例外表里，既不在 DEV / 删除全部本地数据的重置白名单 `FOCUS_TIGER_LOCAL_STORAGE_KEYS`，也不在本机备份导出白名单。结果：恢复备份后纪念印已揭示状态丢失；清空本机数据时旁听席一次性码与纪念印状态残留。

## 登记分类

| key | 重置白名单 | 本机备份导出/导入 | 分类 |
|---|---|---|---|
| `focus-tiger.practice-imprint.v1` | 是 | 是（schema v12 白名单新增，37 → 38 键） | export |
| `focus-tiger.focus-circle-beside.v1` | 是 | 否 | reset-only（`LOCAL_BACKUP_RESET_ONLY_KEYS`，exclude-ephemeral） |

两键同时从 `FOCUS_TIGER_LOCAL_STORAGE_KEY_LITERAL_EXCEPTIONS` 移除（shrink-only），对应计数 12 → 10。

## schema 不升版的原因

常规做法是升到 schema v13 并在 `practiceBackupLocalIo.js` 加 12 → 13 迁移。但待推包 `fix-practice-backup-partial-write-and-rollback-integrity` 已改 `practiceBackupLocalIo.js`，`bundle:pack` 因文件重叠拦截。为保持零冲突，本机 schema 保持 v12：`parsePracticeBackupSnapshotClient` 对「schema v12 且恰好是旧 37 键、不含纪念印」的文件补 `practice-imprint.v1: null` 后按现行白名单校验；其它缺键、多键（包括夹带旁听席键）仍照旧拒绝。`practiceBackupLocalIo.js` 未改。若后续希望恢复逐版本升号惯例，可在该包合入后另起一小刀升 v13。

## 改动文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/localStateKeys.js` | 重置白名单加入两键 |
| `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js` | 新增 `PRACTICE_BACKUP_V13_ADDED_KEYS`（practice-imprint）并入导出白名单；beside 加入 reset-only |
| `focus-tiger/src/core/practiceBackup/practiceBackupSnapshot.js` | schema 保持 12；当前 v12 白名单含纪念印；旧 v12 文件（无纪念印）仍可解析；纪念印值形状校验；仅有纪念印状态的设备不再被判为「完全为空」 |
| `focus-tiger/src/core/localStateKeyLiteralScan.js` | 例外表移除两键 |
| `focus-tiger/src/core/localStateKeyLiteralScan.test.js` | 例外计数 12 → 10 |
| `focus-tiger/src/core/localStateKeys.test.js` | 模块 key 对照表补两键常量 |
| `focus-tiger/src/core/practiceBackup/practiceBackupOverwriteAndMalformedGuard.test.js` | 非空样本表补纪念印样本 |
| `focus-tiger/src/core/focusCoinsAward.test.js` / `focus-tiger/src/core/focusCoinsRedeem.test.js` | 导出白名单键数断言 37 → 38 |
| `focus-tiger/src/core/practiceBackup/backupRegistryImprintBeside.test.js` | 新增 7 条回归单测 |
| `focus-tiger/docs/local-backup-storage-registry.md` | 导出白名单 38 键，补纪念印行 |
| `focus-tiger/docs/issue-entries/fix-backup-registry-imprint-and-beside-keys.md` | 本记录 |

未触碰 `practiceBackupLocalIo.js`、`practiceBackupSync.js`、`EmailJourneyRestorePanelUI.js`、`en/ja/zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。云端快照白名单（cloud v4）不变，纪念印只随本机备份文件。

## 验证

- Node 24 与 Node 20.20.2：`src/core/practiceBackup/*.test.js`、`practiceImprint*.test.js`、`focusCircleBeside*.test.js`、`localStateKeys.test.js`、`localStateKeyLiteralScan.test.js`、`*reset*.test.js`、`focusTigerUserDataClear*.test.js`、`focusCoinsAward.test.js`、`focusCoinsRedeem.test.js`、`backupCoinsCheckoutEdgeGuard.test.js`、`scripts/audit-local-backup-coverage.test.js` 均 318/318 通过，0 skip。
- `audit:local-backup-coverage` OK（38 export keys；136 reset keys；98 exclude rows）；`audit:shared-resources-reset` OK。
- `docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check` 全部通过。
