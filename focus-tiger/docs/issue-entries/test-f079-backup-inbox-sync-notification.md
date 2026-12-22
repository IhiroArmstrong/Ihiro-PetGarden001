---
ledger: F-079 云备份恢复后 BACKUP-INBOX-SYNC 站内消息补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/f079-backup-inbox-sync-notification · F-079 BACKUP-INBOX-SYNC 定向补测

首包复核留下的 F-079：代码已实现（T115 站内消息跨设备云同步），但 `BACKUP-INBOX-SYNC` 的写入 / 每日去重、以及恢复时云端新增条数统计缺少定向单测。本支只补测试，不改任何已有业务代码，不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

基线：origin/develop `98d1a9b76`。

## 新增

- `src/core/backupInboxSyncNotification.test.js`（13 条）
  - `countInboxItemsImportedFromCloud`：只数云端有、本地没有的收件箱行（按 id）；本地为空时云端全部有效行都算新增；云端无新增 / 为 null / 格式错误时返回 0；归一化会丢掉的残缺行不计入。
  - `wireBackupInboxSyncNotification`：
    - 首次导入（`importedCount > 0`）入队 `BACKUP-INBOX-SYNC`，去重键 `inbox-sync:YYYY-MM-DD`，正文键 `IN_APP_NOTIF_BODY_BACKUP_INBOX_SYNC`。
    - 同一天重复导入不再新增第二条。
    - `importedCount` 为 0 / 负数 / 缺失时不入队。
    - 下一个 UTC 日换新去重键，可再次入队。
    - 没有 live service 时不抛错。
  - `pullAndMergePracticeBackup` 真实恢复链路（内存 storage + 模拟云端 `postJson` + 真实 `InAppNotificationService`）：
    - 恢复带来云端新收件箱行 → 入队一条 `BACKUP-INBOX-SYNC`；同一天再恢复且又有新行 → 仍只有一条。
    - 在另一个 UTC 日恢复 → 入队，去重键为该日。
    - 云端收件箱没有新行 → 不入队 `BACKUP-INBOX-SYNC`。

## 测试结果

- 新单测 13/13 通过。
- 连同 `inAppNotification*.test.js`、`practiceBackupSync.test.js`、`pullAndMergePracticeBackup.test.js`、`practiceBackupCloudMerge.test.js` 共 53/53 通过。
- `npm run check:bundle-prepush` 8/8 通过。
- 没有跑全量测试、E2E 或浏览器。

## 观察（未改代码，供后续判断）

- 去重日键取注入 `now` 的 **UTC** 日期（`toISOString().slice(0, 10)`），不是本地日期；UTC+8 用户在本地 08:00 前后跨「日」。
- `wireBackupInboxSyncNotification` 调 `service.enqueue` 时没有把注入的 `now` 传下去，去重标记时间和每日上限按真实当前时间计算。
- 完整恢复链路里每次恢复还会入队 `EMAIL-RESTORE`，同一真实日第三次恢复时收件箱已到每日上限 3，后续 `BACKUP-INBOX-SYNC` 会被上限拦下（转为 digest 逻辑），因此「次日可再入队」在完整链路里无法和上限影响分开验证，改为单独一次次日恢复来验证。
