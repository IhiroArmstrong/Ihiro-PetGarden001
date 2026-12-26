---
ledger: "#642 P2-6 本机导入与云端恢复的部分写入检测与回滚完整性"
kind: fix
status: 待合入
updated: 2026-12-26
---

# 备份部分写入与回滚完整性（#642 P2-6）

分支 `fix/practice-backup-partial-write-and-rollback-integrity`，基线 `origin/develop` @ `11391cbb5`。未 push、未开 PR、未标已验。

## 核对到的缺口（11391cbb5）

- `commitGrowthJourneyStageFloor` 吞掉配额异常并返回 null；本机导入 `importPracticeSnapshotAtomic` 调用 `mergeGrowthJourneyStageFloorFromLotus` 后不看结果，阶段下限没写进去仍返回 `{ ok: true }`。
- `reconcileDailyCompletionAfterRestore` 在派生的 daily-completions 写入失败时返回 `write_failed`，本机导入忽略该返回值。
- 本机导入与云端恢复的回滚都是尽力而为：回滚写入失败被忽略，结束后不核对各键是否回到导入前原值，仍返回原来的失败原因。
- 云端阶段下限写入若抛错，journal 视图会先记下失败，因此云端这条原本就能触发回滚；缺口在回滚结果不核对。

## 改动

- `growthJourneyStage.js`：新增 `commitGrowthJourneyStageFloorDetailed` / `mergeGrowthJourneyStageFloorFromLotusDetailed`，返回 `{ ok, reason, stage }`。原函数行为不变，练习完成路径仍不抛错。
- `practiceBackupLocalIo.js`：阶段下限写入失败、派生 daily-completions 写入失败时抛出受控原因并整体回滚。回滚后逐键核对（含阶段下限与 daily-completions，二者原本已在导入前快照里）；对不上则返回 `rollback_incomplete`。同伴文件回滚失败同样视为 `rollback_incomplete`。
- `practiceBackupSync.js`：云端恢复回滚后逐键核对 journal 记录的原值，对不上则返回 `rollback_incomplete`。
- 新切片 `locales/slices/practice-backup-rollback-notice.json`：EN/ZH/JA 温和提示。
- `LocalPracticeDataUI.js`：`rollback_incomplete` 显示切片文案。
- `emailJourneyRestoreStatus.js`：`rollback_incomplete` 映射到切片键 `PRACTICE_BACKUP_ROLLBACK_INCOMPLETE`，恢复面板经 `t()` 显示。

未改登记表、Focus Circle、`en/zh/ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
