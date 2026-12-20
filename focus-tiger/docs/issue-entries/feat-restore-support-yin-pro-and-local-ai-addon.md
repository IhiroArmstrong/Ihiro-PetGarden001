---
ledger: 恢复 Support Yin Pro 与 Local AI Companion Add-on 收费及 Worker 默认结账
kind: progress
status: 已实现待合并（未标已验）
updated: 2026-12-21
---

# feat/restore-support-yin-pro-and-local-ai-addon

- **分支**：`feat/restore-support-yin-pro-and-local-ai-addon`（基线 `origin/develop` `a5b759f27`）
- **背景**：解除 PR #1776（`9d68b3715`）的暂停销售状态，恢复 Support Yin 面板 Pro 卡片、Sanctuary Lifetime 用户的 Companion Add-on 卡片与 `MembershipUnlockUI` 加购推荐，以及 Cloudflare Worker 默认允许新结账（保留 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED=false|0` 熔断）。
- **零冲突边界**：未修改 `ConfideToYinUI.js`、`localeSliceModules.js`、`en/zh/ja.json`、`noticingOneLine*`、`companionEntitlement.js`、`main.js`、`TASKS.md`、`TEST_TRACKER.md`、`ISSUE_LEDGER.md`。
- **线上部署提醒**：本 PR 合并到 `develop` 后，需从本机执行 `wrangler deploy` 更新生产 Cloudflare Worker，生产环境才会切为默认允许 Pro / 加购新结账。
