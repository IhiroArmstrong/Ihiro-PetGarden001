---
ledger: 排队表 #07 生产 Cloudflare Worker 部署前静检脚本
kind: progress
status: 待合入
updated: 2026-12-28
---

# chore/cloud-worker-deploy-preflight-check · #07 生产 Worker 部署前静检脚本

分支 `chore/cloud-worker-deploy-preflight-check`，基线 `origin/develop` `22ebfd5dd`。只出本地 bundle，未 push、未开 PR、未部署 Cloudflare、未标已验。不改 `ISSUE_LEDGER.md` 已有行。

## 目的

落实「Mac 线上运维先在共享电脑静检无误，再一次跑完」：在部署生产 Worker 之前，离线只读核对 KV 绑定、Sanctuary Lifetime $99.99 价格合同、公开仪式分享只读 CORS 与 `POST /api/feedback` 路由，并列出部署前须在 Mac 上用 `npx wrangler secret list` 人工核对的 secret **键名**。

## 与仓库真实配置的差异

- 派单写 `wrangler.toml`，仓库实际配置文件是 `focus-tiger/cloud/wrangler.jsonc`（没有 `wrangler.toml`）。脚本优先读 `wrangler.jsonc` / `wrangler.json`，也支持 `wrangler.toml` 的 `[[kv_namespaces]]` 与 `[[env.<name>.kv_namespaces]]`。
- `$99.99` 金额本身不写在云端代码里：云端合同是 `wrangler.jsonc` 的 `STRIPE_SANCTUARY_PRICE_ID = price_1UqkpVFuIhgJPGLia3HjRy1w`（`docs/INFRA_SNAPSHOT.md` 记为 US$99.99）。展示价在 `src/ui/SanctuaryUnlockUI.js` 的 `SANCTUARY_LIFETIME_PRICE_USD = '99.99'`，脚本只读它做一致性交叉核对；该文件不存在时记 INFO。

## 改动（仅新增 3 个文件）

- `focus-tiger/cloud/scripts/check-worker-deploy-preflight.mjs`
  - 离线只读：不联网、不需要 Cloudflare token、不读 `.env` / `.dev.vars`、不读环境变量值、不打印任何秘钥值。
  - 导出 `runWorkerDeployPreflight({ cloudDir })`、`formatChecklist`、`stripJsonc`、`parseWranglerToml`。CLI 直接执行时打印清单；`--json` 输出 JSON；`--cloud-dir` 指定目录。退出码 0 通过、1 有 FAIL、2 参数错误。
  - KV：解析默认环境与 `env.*` 的全部 `kv_namespaces`；`binding` / `id` 非空、无重复 binding、无重复 id、无占位符（TODO / REPLACE / YOUR_ / PLACEHOLDER / CHANGE_ME / xxx / 00000000 等）、id 为 32 位十六进制；与 `types.ts` `Env` 中必需 `KVNamespace` 一致，未在 `types.ts` 声明的绑定记 FAIL。可选 `T54_RESEARCH_KV`、`CO_PRACTICE_RESEARCH_KV` 未绑定记 INFO；`FEEDBACK_KV` 未绑定时说明回退 `GROWTH_METRICS_KV`。
  - 价格：`STRIPE_SANCTUARY_PRICE_ID` 等于 `price_1UqkpVFuIhgJPGLia3HjRy1w`（含 env 覆盖）、`types.ts` 已声明、`createSanctuaryCheckoutSession.ts` 读取该变量、展示价 `99.99`、生效配置值无 `29.99` / `89.99` 残留（注释不计）。
  - 路由：公开分享 `GET /api/custom-ritual-shares/:id` 的营销站只读 CORS（`resolveMarketingPublicShareOrigin`、`withMarketingPublicShareCors`、`marketingPublicSharePreflightResponse` 限定 `GET, OPTIONS`、OPTIONS 列表含 `isCustomRitualSharePath`）；`POST /api/feedback` 注册、限定 POST、调用 `handleFeedback`、OPTIONS 预检、`routes/feedback.ts` 存在且含 `FEEDBACK_KV ?? GROWTH_METRICS_KV` 回退。
  - Secrets 清单（只列键名）：必需 `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`、`RESEND_API_KEY`、`RESTORE_OTP_PEPPER`；可选 `NEWSLETTER_DIGEST_PUBLISH_SECRET`、`SYSTEM_MAINT_PUBLISH_SECRET`、`SITE_ANALYTICS_READ_TOKEN`；#28/#29 管理员通知 `ADMIN_NOTIFY_WEBHOOK_URL`、`ADMIN_FEEDBACK_EMAIL`、`RESEND_API_KEY`、`RESEND_FROM`。`types.ts` 缺 `ADMIN_NOTIFY_WEBHOOK_URL` 或 `ADMIN_FEEDBACK_EMAIL` 声明记 FAIL。
- `focus-tiger/cloud/scripts/check-worker-deploy-preflight.test.mjs`：`node:test` 11 项，覆盖真实仓库通过、CLI 退出码与 `--json`、重复 binding、占位符 id、重复 id、缺必需绑定、缺管理员通知声明、缺 `/api/feedback`、缺公开分享只读 CORS、错误价格、注入环境变量与 `.env` 后输出不含秘钥值、JSONC / TOML 解析。
- 本记录。

## 验证

- 真实 `focus-tiger/cloud`：11 PASS、0 FAIL、6 INFO，退出码 0（Node v24.24.0 与 v20.20.2）。
- 新增单测两版 Node 均 11/11 通过。
- 未改任何生产路由、`wrangler.jsonc`、`package.json`。

## 未做

- 未部署、未访问线上 Worker、未运行 `wrangler secret list`（须在 Mac 上人工核对键名）。本记录不等于人工已验。
