---
ledger: focus-tiger/cloud · P2 · npm run typecheck 长期报错，掩盖 stripeWebhook 缺 import 之类的运行时问题
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-cloud-typecheck-cleanup

状态：**跟进中**（未标已验；只跑类型检查、cloud 单测、wrangler dry-run 与轻量门禁，未部署、未开 Vite / Chromium）。基线 `origin/develop` `4b851ed4a`。未改 `ISSUE_LEDGER.md`。

## 基线现状
- `focus-tiger/cloud` 在 `4b851ed4a` 上 `tsc --noEmit` 共 128 条错误：113 条 TS5097（`.ts` 后缀 import 未开启 `allowImportingTsExtensions`），其余 15 条为真实类型错误。

## 改法
- `cloud/tsconfig.json`：新增 `allowImportingTsExtensions: true`（保留 `noEmit: true`），清掉 113 条 TS5097；`module` 由 `es2022` 改为 `esnext`，清掉 `tasteCompanionChannelCopyFreeze.ts` 的 TS2823（`with { type: "json" }` import attribute）。仅影响类型检查，wrangler 打包不受影响。
- `src/index.ts`、`src/routes/growthMetricsConfig.ts`、`src/routes/guidedMeditationCatalog.ts`：补 `import type { Env }`。
- `src/types.ts`：`Env` 补可选字段 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED?: string`（补上 Env import 后暴露出来的 TS2559；纯类型声明，不改运行时）。
- `src/routes/growthMetricsConfig.ts`、`src/routes/guidedMeditationCatalog.ts`：`json({ error: "invalid_json" }, { status: 400 })` 改为 `json({ error: "invalid_json" }, 400)`。`json` 第二个参数是状态码数字，传对象会让 `new Response` 抛 RangeError，带 JSON content-type 且 body 非法的请求原本会 500 而不是 400。
- `src/lib/artCollectionCatalog.ts`：`ArtCollectionWork.hdId` 改为可选 `hdId?: string`。整套 edition set 本来就没有单一私有 HD 对象，`artHdTarget` 已用 `if (!work?.hdId) return null` 处理缺失，返回对象不变。

## 范围避让
- 未改 `cloud/src/routes/stripeWebhook.ts` 与 `cloud/package.json`（由 `fix-p1-cloud-stripe-webhook-imports` 负责）。本分支单独 typecheck 只剩该文件已知的 6 条缺 import 错误；与 `c99e069ee` 合并后全仓 0 错误。

## 验证
- `tsc --noEmit`（tsc 5.9.3）：单分支仅剩 `stripeWebhook.ts` 6 条；合并 P1 包后 0 条。
- `focus-tiger/cloud` `npm test`：225/225 通过。
- `wrangler deploy --dry-run`：exit 0。
- `npm run check:bundle-prepush`：8/8 通过。
