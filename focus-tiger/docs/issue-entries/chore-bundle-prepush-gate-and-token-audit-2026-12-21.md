---
ledger: 2026-12-21 全体 Bot 工作流与 Token 审计 · 出包前轻量门禁与新增纪律入仓
kind: progress
status: 跟进中
updated: 2026-12-21
---

# chore/bundle-prepush-gate-and-token-audit-2026-12-21

状态：**跟进中**（未标已验）。基线 `origin/develop` `46b6ac51e`。仅新增门禁脚本、文档与过程记录；未改产品代码（`main.js` 未动），未改 `ISSUE_LEDGER.md` 已有行。

## 背景
2026-12-21 全体 Bot 工作流与 Token 审计建议固化出包前轻量门禁，并补入 2026-12-21 拍板的 4 条新增纪律（对应共享技能 `token-cost-and-pr-merge-pacing` §6）。

## 改动
- 新增 `scripts/check-bundle-prepush.mjs` 与 `package.json` 脚本 `check:bundle-prepush`：串行跑 `check:test-weakening`、`docs:check`、`tasks:check`（已含任务文档守卫，故不重复跑 `assemble-tasks.js --guard`）、`audit:b1-architecture-gate`、`check:z-index`，以及 `src/locales/jaCopyGuards.test.js`、`src/core/samatiaUserFacingResidualScan.test.js`、`src/core/glassGrowthOverlayCardRegistry.test.js`；逐项打印 PASS/FAIL 与耗时，任一失败非零退出并列出失败项；支持 `--base <ref>` 透传给 test-weakening。
- 新增定向单测 `scripts/check-bundle-prepush.test.js`。
- `docs/BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md` 新增第五节，写入 2026-12-21 的 4 条纪律。
- 审计报告原样归档为 `docs/audit/bot-workflow-discipline-and-token-audit-2026-12-21.md`。
- 新增本过程记录片。

## 状态
待 CI 与人工确认；未标已验。
