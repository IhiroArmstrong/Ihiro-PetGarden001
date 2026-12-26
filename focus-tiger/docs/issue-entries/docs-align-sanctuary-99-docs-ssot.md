---
ledger: Sanctuary Lifetime $99.99 含本地 AI、Support 收口四张卡 · 活跃文档口径对齐
kind: progress
status: 跟进中
updated: 2026-12-26
---

# docs/align-sanctuary-99-docs-ssot

状态：**跟进中**（未标已验）。分支 `docs/align-sanctuary-99-docs-ssot`，基线 `origin/develop` `8f1d63107`（含 #2634）。仅文档；未改 `src/`、`desktop/`、`cloud/`、`marketing-site/`，未改 `ISSUE_LEDGER.md` 已有行，未推远端、未开 PR。

## 背景

#2634（`8f1d63107`）已合入 develop：Sanctuary Lifetime 改为 **US$99.99** 并**直接包含本机 Local AI**；Support 面板收口为 **4 张卡**（Sanctuary Lifetime · Yin Membership · Samatia Pro · Buy Yin a Tea），**$29.99 AI Companion Add-on 第五卡已下架**。#2634 记录中写明历史文档里的 $89.99 说明（`docs/YIN_SANCTUARY.md` 等）当时未更新。本刀只对齐**现行口径**。

## 已更新的活跃文档

- `docs/YIN_SANCTUARY.md`：Pricing 展示价 89.99 → 99.99，并补一行 #2634 权益（直接含本机 Local AI）。
- `docs/FREE_PAID_MATRIX.md`：范围示例价 $89.99 → $99.99；心智模型全局规则后补 #2634 现行口径；A6 顶部补 #2634 现行口径；Support 卡序表第 5 行改为「已下架」；表 D 场景 Q 行「三/五卡」→「三/四卡」。带日期的 2026-08 / 2026-12-18 段落保留原貌。
- `docs/SHARED_RESOURCES.md`：`sanctuary-entitlement.v1` 行「不含桌面本地智能体」改为 #2634 起 Sanctuary Lifetime 直接含本机 Local AI；`companion-entitlement.v1` 行补 Sanctuary Lifetime 也解锁桌面生成。
- `docs/INFRA_SNAPSHOT.md`：Support Modal 卡 5 → 4；Sanctuary Lifetime Price id 改为 `price_1UqkpVFuIhgJPGLia3HjRy1w`（与 `cloud/wrangler.jsonc` 一致）并注明 US$99.99。
- `docs/MVP_PRODUCT_DEFINITION.md` §五：在 2026-12-18 现状注之前补一条 2026-12-26 现状注；2026-08-20 补与第 5、6 条保留原貌。
- `docs/SCENARIO_TESTS.md` / `docs/SCENARIO_TESTS_GWT.md`：场景 Q 的 Sanctuary 价格 $89.99 → $99.99；Lifetime 已买后「第五卡出现」「见第五卡」「第五卡仍在」改为第五卡不再出现、Support 为四张卡；Web 底注条件去掉第五卡。
- `docs/PAYMENT_MANUAL_TEST_CHECKLIST.md` §B1：约 US$89.99 → 约 US$99.99。
- `docs/KNOWN_RISKY_TEST_CHECKLIST.md`：第 25–27、26、27 行的 Sanctuary 测试价 $89.99 → $99.99。
- `docs/HOME_LAYOUT.md`、`docs/HOME_INVENTORY.md`、`docs/HOME_UX_ARCHITECTURE.md`、`docs/MENU_CHROME_CENSUS.md`、`docs/qa/EXPLORE_CHARTER.md`：Support 付费「五卡 / 五张卡」现行描述改为四卡 / 四张卡（右栏五卡等无关的「五卡」不动）。

## 有意保留原貌（历史 / 归档 / 审计 / 账本）

- `docs/PROCESS.md`、`docs/FEATURE_CONFLICT_REVIEW.md`、`docs/PRODUCT_POSITIONING.md`：带日期的决策与跟进记录。
- `docs/TEST_TRACKER.md`、`docs/tracker-entries/`、`docs/task-entries/`、`docs/task-briefs/`、`docs/tracker-no-auto-classification.json`：历史任务 / 验收记录。
- `docs/YIN_TIP_JAR.md`：2026-08 部署记录中的当时金额。
- `docs/REMOTE_PARAM_CANDIDATES.md`、`docs/MACOS_HIG_AUDIT_ROUND1.md`：审计快照。
- `docs/archive/`、`docs/audit/`、`docs/delivery/`、`docs/user-journey/` 日期映射、`docs/ISSUE_LEDGER.md`、已合 `docs/issue-entries/*`。
- `docs/SCENARIO_TESTS_R1.md`、`docs/PRACTICE_PAPER.md`：本刀禁改（另有在架包）。
- `docs/TASKS.md`：队列治理文档，2026-12-21 PO 拍板记录保留。
- `docs/samatia-stripe-dashboard-checklist.txt`：只列 Dashboard 产品名，不写现行价格或卡数。

## 校验

- `npm run docs:check`、`npm run rules:doc-check`、`npm run queue:check` 结果见交付回报。
