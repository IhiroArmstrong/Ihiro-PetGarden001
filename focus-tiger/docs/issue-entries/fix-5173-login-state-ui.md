---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-16
---

# fix/5173-login-state-ui · N 批第 36、37 项

本支修 5173 批量测试 **N 组**：登录态没有立刻反映到顶栏与 Account 页。不改第 38 项上传逻辑（O 批，Fixie-修复甲）。不改 `ISSUE_LEDGER.md` 已有行。不能标已验。

## 范围

| # | 问题 | 改动 |
|---|---|---|
| 36 | 登录成功后右上角仍写 Sign in | `homeLayoutV2TopBar.js`：导出 `notifyPracticeAccountChanged` / `PRACTICE_ACCOUNT_CHANGED_EVENT`；`bindAccountRefresh` 监听同页事件。账号卡在验证成功、退出、删除云端副本成功后派发该事件，顶栏立刻重画。 |
| 37 | Account 页仍显示已填验证码 | `EmailJourneyRestorePanelUI.js`：Account 步隐藏并清空验证码；仅在 Delete cloud copy 已发出新 OTP、等待输入时（`_awaitingDeleteCode`）再显示空框。避免旧登录码被删除流程误用，也不挡「无码先发码」。 |
| 26 的验证码点 | 与 37 同一处 | 只处理框留下且未清空；**不**动第 26 项说明文案。 |

## 测试

- `node --test src/ui/homeLayoutV2TopBar.test.js`
- `node --test src/ui/EmailJourneyRestorePanelUI.test.js`

## 不做

- 不改 `practiceBackup` 上传排程（第 38 项）。
- 不合 PR。
