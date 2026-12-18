---
ledger: Focus Circle / 共修研究本地持久化 · 配额写失败假成功与损坏值回读覆写
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/copractice-circle-quota-writeback-integrity

## 本支

- `focusCircleMembership`: `leaveFocusCircle` / 本地清会员在 `removeItem` 抛 `SecurityError` 或清不掉时改为 `storage_failed`，不再 `ok: true` 却残留会员；清会员失败不再误派 `FOCUS_CIRCLE_CHANGE_EVENT`。
- `focusCirclePassiveShare`: 配额写失败返回旧偏好且 `persisted: false`，不派发变更事件；拒绝数组 JSON 冒充偏好对象。
- `coPracticeResearchConsent` / `coPracticeResearchUpload`: 授予写失败抛 `storage_failed`（产品 UI 走既有失败文案）；撤销 `removeItem` 失败返回 `revoked: false`；`revokeCoPracticeResearchAndDeleteRemote` 在本地未清掉时不标 `localCleared`、不继续删远端。
- `focusCircleIdentity`: 隐藏成员表遇数组损坏时重建对象映射后再写入，避免 `JSON.stringify([])` 丢掉命名键。
- `focusCircleBeside`: `writeBesideSnapshot` 写失败不派发圈子变更事件，避免监听方用旧存储回读覆写。
- `coPracticeResearchWeekLedger` / `FirstSitPrompt` / `WeeklySchedule`: 归一化拒绝数组冒充对象，账本周键跳过 `__proto__` / `constructor` / `prototype`。

## 单测

- 新增/扩展：`coPracticeResearchConsent.test.js`、`focusCirclePassiveShare.test.js`、`focusCircleMembership.test.js`、`focusCircleIdentity.test.js`。

## 仍须

- 人工：隐私面板退圈子 / 被动分享开关在配额满或隐私模式是否有明确失败反馈。
- 不改 `ISSUE_LEDGER.md` 已有行。
