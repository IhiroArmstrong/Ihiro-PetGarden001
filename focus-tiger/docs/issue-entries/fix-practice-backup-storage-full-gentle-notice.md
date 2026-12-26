---
ledger: #642 审核遗留 P2-6（导入遇到 storage_full 时只显示通用失败文案）
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/practice-backup-storage-full-gentle-notice

状态：**跟进中**（未标已验）。基线 `origin/develop` `dccd8a6a4`（#2718 已合入）。未 push、未开 PR。未改 `ISSUE_LEDGER.md`。

## 根因

`importPracticeSnapshotAtomic`（`practiceBackupLocalIo.js`）在写入中途遇到 `QuotaExceededError` 时已经回滚原数据，并返回受控原因 `{ ok: false, reason: 'storage_full' }`（由 `practiceBackupGentleErrors.js` 映射）。
但 `focus-tiger/src/ui/LocalPracticeDataUI.js` 的 `_onConfirmImport` 在 `!result.ok` 时忽略 `result.reason`，一律显示通用文案 `LOCAL_DATA_IMPORT_ERR_WRITE`（「导入失败。已恢复为导入前的本机数据。」），用户不知道是设备存储空间已满。

因此 `storage_full` 已经到达界面层，**不需要**改 `practiceBackupSnapshot.js` / `practiceBackupLocalIo.js`。

## 改动

- `focus-tiger/src/ui/LocalPracticeDataUI.js`：`result.reason === 'storage_full'` 时显示专门的温和提示 `LOCAL_DATA_IMPORT_ERR_STORAGE_FULL`；其他失败原因仍走原来的通用文案。沿用现有 `local-practice-data__status[data-kind="error"]`，该选择器已由 `samatia-notice-box.css` 统一套用温和提示 token，没有新增裸红字。#2718 的覆盖确认（`hasLocalPracticeData(storage, snapshot)`）与畸形 store 校验未改动。
- 新增 `focus-tiger/src/locales/slices/practice-backup-storage-full.json`：EN / ZH / JA 三语文案。未改 `en.json` / `zh.json` / `ja.json`；`localeSliceModules.js` 为本地生成文件，不提交。
- 新增 `focus-tiger/src/ui/practiceBackupStorageFullNotice.test.js`：锁定三语文案、EN/JA 下 storage_full 显示专门提示且原数据不变、不外露原始错误、通用失败仍回退通用文案、#2718 覆盖确认与畸形校验仍生效。

## 文案

- EN: Your device storage is full, so this backup couldn't be imported right now. Your existing records weren't changed.
- ZH: 这台设备的存储空间已满，这份备份暂时没能导入。你原来的记录没有改动，腾出一些空间后可以再试一次。
- JA: この端末の保存容量がいっぱいのため、いまはバックアップを読み込めませんでした。これまでの記録はそのまま残っています。空き容量を増やしてから、もう一度お試しください。

## 本地验证

- 相关单测（`LocalPracticeDataUI*`、`localDataRitualPrefPanelsEdgeGuard`、`uiNoticeBoxRemaining5Panels`、`practiceBackupStorageFullNotice`、`core/practiceBackup/*.test.js`、`jaCopyGuards`、locale slice 相关）：Node 24 与 Node 20.20.2 均 302/302。
- 中文目前是 draft 语言，`setLocale('zh')` 不会切换，中文文案通过 `tInLocale('zh', key)` 与切片逐字比对锁定。
- 未做浏览器模拟点击；单测 ≠ 人工已验。
