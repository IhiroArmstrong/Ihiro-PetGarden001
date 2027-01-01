# T115 · 站内信箱云端同步与 Worker 部署（Cloud Backup Schema v3） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-08` – `2026-12-09`，共 4 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t115-inbox-cloud-sync-worker.md`
> **关联 Epic**：`待核对（通知与云同步线）`

---

## 1. 目标

实现站内通知信箱的云端同步与状态持久化（cloud backup schema v3），完成对应 Cloudflare Worker 部署与架构快照存档。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `100b23044`（2026-12-09）：Merge pull request #2026 from IhiroArmstrong/docs/infra-snapshot-t115-worker-deploy
- `390e6d2e0`（2026-12-09）：docs: record prod Worker deploy after T115 (cloud backup schema v3)
- `37bb55c01`（2026-12-09）：Merge pull request #2018 from IhiroArmstrong/feature/t115-inbox-cloud-backup
- `877e8e761`（2026-12-08）：feat(T115): sync in-app inbox via practice backup cloud v3

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/cloud/src/lib/practiceBackupKv.test.ts`
- `focus-tiger/cloud/src/lib/practiceBackupKv.ts`
- `focus-tiger/docs/INFRA_SNAPSHOT.md`
- `focus-tiger/docs/issue-entries/feature-t115-inbox-cloud-sync.md`
- `focus-tiger/docs/local-backup-storage-registry.md`
- `focus-tiger/docs/task-entries/t115-inbox-cloud-sync.md`
- `focus-tiger/docs/tracker-entries/feature-t115-inbox-cloud-sync.md`
- `focus-tiger/src/core/focusCoinsAward.test.js`
- `focus-tiger/src/core/focusCoinsRedeem.test.js`
- `focus-tiger/src/core/inAppNotificationCatalog.js`
- `focus-tiger/src/core/inAppNotificationState.js`
- `focus-tiger/src/core/inAppNotificationStore.js`
- `focus-tiger/src/core/inAppNotificationWiring.js`
- `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupCloudMerge.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupCloudMerge.test.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupSnapshot.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupSnapshot.test.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupSync.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupSync.test.js`

### 既有仓库配套记录
- `focus-tiger/docs/task-entries/t115-inbox-cloud-sync.md`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
