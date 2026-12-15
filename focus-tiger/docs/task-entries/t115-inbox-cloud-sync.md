---
kind: feature
updated: 2026-12-08
id: t115-inbox-cloud-sync
status: 实现中（feature/t115-inbox-cloud-backup）
---

T115：登录后跨设备同步站内消息（T93 云备份扩展）。云快照 schema **v3** 增加 `focus-tiger.in-app-notifications.v1`；本地导出 schema **v10**；D1 合并 union 收件箱行。邮箱登录合并成功时：保留 **EMAIL-RESTORE**，若云端带来新消息行则再入 **BACKUP-INBOX-SYNC**（每日 dedupe）。Brief 提纲见 [`task-t112-notifications-brief.md`](../task-briefs/task-t112-notifications-brief.md) §10 T115。