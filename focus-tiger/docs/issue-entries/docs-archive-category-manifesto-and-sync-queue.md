---
ledger: 归档品牌新品类定位与反成瘾宣言，并同步统一架构任务排队表状态
kind: progress
status: 跟进中
updated: 2026-12-27
---

# docs/archive-category-manifesto-and-sync-queue

状态：**跟进中**（未标已验）。分支 `docs/archive-category-manifesto-and-sync-queue`，基线 `origin/develop` `b89b065e4577ebe1badb2b764e39d3f63e2f1bc1`。仅文档；未改产品代码、`marketing-site/`、locale、`ISSUE_LEDGER.md`。未 push、未开 PR。

## 改动
- 新增 `focus-tiger/docs/audit/samatia-category-positioning-and-manifesto-2026-12-27.md`：将 Coordie 定稿 `/workspace/samatia-docs-drafts/samatia-category-positioning-and-manifesto-2026-12-27.md`（Armstrong 2026-12-27 16:18 拍板锁定）逐字节归档。sha256 `b1579ea12d340cffd3173728caf7f4ff0fdde4bc504c8886cb9bd3f9f703d931`，`cmp` 与来源一致；`docs:check` / `rules:doc-check` 未对其报错，保持原文。
- 更新 `focus-tiger/docs/audit/ledgie-unified-architecture-task-queue-2026-12-26.md`：以 Ledgie 12-27 回填稿 `/workspace/docs-backfill-2026-12-26/ledgie-unified-architecture-task-queue-2026-12-26.md`（含 `#06b`、`#26`–`#29`）为底稿，对照 `git log origin/develop`（截至 `b89b065e4`）刷新状态列，并在文末新增「2026-12-27 状态刷新」对照表。
- 新增本过程记录片。

## 状态刷新摘要（仅指代码已合入 `develop`，均未标已验）
- `#01`：`#2652`、`#2653`、`#2658`、`#2663` 已合入。
- `#02`：9 项对应修复 `#2687`、`#2696`、`#2690`、`#2676`、`#2669`、`#2672`、`#2688`、`#2694`、`#2673` 已合入。
- `#03`：所列稳定性 / 支付 / 备份 / 工程文档加固对应 PR 已合入（明细见排队表刷新对照）。
- `#04`：`#2711` 已合入；`#05`：`#2708` 已合入；`#06b`：`#2749` 已合入。
- `#14`：`#2702`、`#2703`、`#2709`、`#2728` 已合入；`#15`：`#2704`、`#2713` 已合入。
- `#16`：部分合入（`#2699`、`#2723`）；纪念画第 2/3 档仍 `grantEnabled: false`，切片 `#1500`–`#1506` 关闭情况未在本次核对。
- `#26`：至尊金 / 银徽章素材预入库 `#2750`，功能仍待 R1.x；`#27`：45 张珍藏素材与重复方章替换 `#2751`，序列扩充仍待 R1.x。
- `#06`、`#07`–`#13`（模拟测试收尾、生产部署、Mac 真机、公证、官网上线）保持原待办状态。
- 排队表外登记：TTS `#2742` / `#2743` / `#2745` / `#2746`、官网对齐 `#2748`、首页取向高亮 `#2747`、T125 `#2752` 等 12-27 合入项。

## 验证
- `npm run docs:check`、`npm run rules:doc-check`、`npm run queue:check`、`npm run tasks:check`、`npm run copyright:header-check`
- `npm run bundle:pack -- --base origin/develop` 与隔离 `npm run bundle:verify`

## 状态
待 CI 与人工确认；未标已验。
