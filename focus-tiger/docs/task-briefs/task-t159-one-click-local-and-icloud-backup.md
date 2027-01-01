# T159 · 一键本机安全备份与可选 iCloud Drive 自动备份 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-30` – `2026-12-30`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t159-one-click-local-and-icloud-backup.md`
> **关联 Epic**：`待核对（数据安全与备份线）`

---

## 1. 目标

打磨一键本机导出/恢复体验，并新增 macOS 可选 iCloud Drive 自动备份同步，保障换机零数据丢失。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `0ea39284c`（2026-12-30）：feat(account-hub): unify Account Hub UI with T159 backup and T160-K1 Focus Circle binding (T160-K2) (#2957)
- `07ca2e834`（2026-12-30）：feat(t159): polish local backup integrity/coverage and add optional iCloud Drive auto-backup (#2956)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/icloudBackupIpc.js`
- `focus-tiger/desktop/icloudBackupIpc.test.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/package.json`
- `focus-tiger/desktop/preload.js`
- `focus-tiger/docs/issue-entries/feat-t159-backup-polish-and-icloud-drive-auto-backup.md`
- `focus-tiger/docs/issue-entries/feat-t160-k2-unified-account-hub-ui.md`
- `focus-tiger/docs/local-backup-storage-registry.md`
- `focus-tiger/src/core/focusCircle/accountFocusCircleApi.js`
- `focus-tiger/src/core/focusCircle/accountFocusCircleApi.test.js`
- `focus-tiger/src/core/focusCircleMembership.js`
- `focus-tiger/src/core/focusCoinsAward.test.js`
- `focus-tiger/src/core/focusCoinsRedeem.test.js`
- `focus-tiger/src/core/localStateKeys.js`
- `focus-tiger/src/core/localStateKeys.test.js`
- `focus-tiger/src/core/practiceBackup/backupRegistryImprintBeside.test.js`
- `focus-tiger/src/core/practiceBackup/icloudBackupAutoController.js`
- `focus-tiger/src/core/practiceBackup/icloudBackupRendererBridge.js`
- `focus-tiger/src/core/practiceBackup/icloudBackupRendererBridge.test.js`
- `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
