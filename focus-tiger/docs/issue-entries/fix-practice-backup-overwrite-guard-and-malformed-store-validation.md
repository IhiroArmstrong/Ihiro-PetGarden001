---
ledger: 备份导入覆盖确认补齐、单 store 畸形值校验与云恢复刷新派发（#642 P1-1/P1-2/P1-3 + P2-5）
kind: fix
status: 待人工测试
updated: 2026-12-26
---

# fix/practice-backup-overwrite-guard-and-malformed-store-validation

基线：`origin/develop` `9b1f8e4e3`。基于 `#642` 本机与加密云备份数据层只读审核，修复 3 项数据保护硬伤（P1-1、P1-2、P1-3）及 1 项云恢复内存刷新通知漏派发（P2-5）；不改云端 10 键范围（P1-5）、不碰 IndexedDB 环境音（P1-4）与基础语言文件。

## 根因与改动

1. **P1-1（`growth-state.v1` 覆盖确认补齐）**：`practiceBackupSnapshot.js` 的 `isPracticeBackupStoreEmpty` 补齐 `focus-tiger.growth-state.v1` 分支（`goals` 非空数组即非空），避免仅存成长目标的用户导入空备份时被静默覆盖。
2. **P1-2（日记原文 `growth-journal.v1` 覆盖确认补齐）**：`practiceBackupLocalIo.js` 的 `hasLocalPracticeData(storage, importSnapshot)` 纳入 `localSentences`（`growth-journal.v1`）判空，仅在未传快照或导入快照含 `localSentences` 字段时计入；`LocalPracticeDataUI.js` 传入已校验快照。
3. **P1-3（本机与云端单 store 畸形值校验）**：`practiceBackupSnapshot.js` 新增 `validatePracticeBackupStoreValue` 与 `isValidLocalSentenceBackupPayload`，接入 `parsePracticeBackupSnapshotClient` 与 `parsePracticeBackupCloudSnapshotClient`，拒绝非预期类型、数组/字段畸形及 `custom-rituals` 结构回退/高版本（保留合法旧格式）；`importPracticeSnapshotAtomic` 与 `normalizeSnapshotStoresForApply` 同步防线，拒绝畸形值落盘或归一化成空，失败走受控错误码并由既有原子回滚完整保留导入前数据。
4. **P2-5（云恢复成功后派发刷新事件）**：将 `PRACTICE_DATA_IMPORTED_EVENT` / `dispatchPracticeDataImported` / `subscribePracticeDataImported` 下沉至 `practiceBackupSnapshot.js`（`practiceBackupLocalIo.js` 原样重导出，避免循环依赖），`maybeRestorePracticeBackupOnBoot` 与 `pullAndMergePracticeBackup` 在 `applied.wrote > 0` 时派发 `ft:practice-data-imported`，触发莲花池、金币、旅程日志与热力图等内存视图刷新。

## 改动文件

- `focus-tiger/src/core/practiceBackup/practiceBackupSnapshot.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupLocalIo.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupSync.js`
- `focus-tiger/src/ui/LocalPracticeDataUI.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupImportEdgeGuard.test.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupOverwriteAndMalformedGuard.test.js`（新增）
- `focus-tiger/docs/issue-entries/fix-practice-backup-overwrite-guard-and-malformed-store-validation.md`（新增）
