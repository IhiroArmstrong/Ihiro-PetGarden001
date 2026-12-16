---
ledger: 2026-12-14 起 5173 批量测试
kind: fix-note
status: 未跟进
updated: 2026-12-16
branch: fix/5173-practice-days-upload
item: 38
---

# fix/5173-practice-days-upload · O 批第 38 项

## 问题

绑定邮箱后，本机已写出练习日和旅程记录，却没有再次上传；换浏览器用同一邮箱登录后看不到这些练习日。

## 根因

第一次登录会立刻 `force` 上传空快照，`lastUploadAt` / `lastUploadFingerprint` 停在空快照。

之后练习结束写本地数据的上传入口主要是 `commitPendingJourneyDraft`（Reflection 关闭时，含 Skip）。它调用的是：

```js
schedulePracticeBackupUpload({ storage });
```

默认 debounce 是 `PRACTICE_BACKUP_DEBOUNCE_MS`（**10 分钟**），且不带 `forceSoon`。

同时：

- **1 分钟 Breath（micro-ritual）**全程停在 `IDLE`，不会再次触发 Idle 的 2.5s `forceSoon`。
- **计时 Sit** 在 Reflection 之前就已 `setState(IDLE)` 并排过 2.5s / busy 重试；Reflection 关闭时的 10 分钟 schedule 会 **清掉** 那个短定时器。

因此手测「回到空闲约 1 分钟」仍看不到 `/api/practice-backup/put`，与观察一致。不是冷启动不上传已有本地数据本身，而是会话结束后的再次上传被排成了 10 分钟且盖住了 Idle/busy 的短路径。

未改 `homeLayoutV2TopBar.js` / `EmailJourneyRestorePanelUI.js`（第 36、37 项）。

## 修复

`commitPendingJourneyDraft` 调用 `schedulePracticeBackupUploadAfterJourneyCommit`（`practiceBackupSync.js`），与 Idle flush 相同短路径：约 2.5s debounce + `forceSoon`。`main.js` 只保留一行调用（B1 行数闸）。

## 本地验证

- 核对 worktree / 分支 / HEAD 后改动。
- 跑 `practiceBackupSync.test.js` smoke（不跑全量）。
- 未标已验。
