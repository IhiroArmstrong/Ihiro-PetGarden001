---
ledger: 排队表 #07 生产 Cloudflare Worker 部署前静检脚本（加固）
kind: progress
status: 待合入
updated: 2026-12-28
---

# chore/cloud-deploy-preflight-feedback-and-share-cors · 生产 Worker 部署只读预检加固

分支 `chore/cloud-deploy-preflight-feedback-and-share-cors`，基线 `origin/develop` `3b0bf4154`。只出本地 bundle，未 push、未开 PR、未部署 Cloudflare、未标已验。不改 `ISSUE_LEDGER.md` 已有行。

## 已有覆盖（#2779 之后，不重复造轮子）

`focus-tiger/cloud/scripts/check-worker-deploy-preflight.mjs` 原本已经检查：

- `POST /api/feedback` 路由注册、限定 POST、调用 `handleFeedback`、OPTIONS 预检、`FEEDBACK_KV ?? GROWTH_METRICS_KV` 回退；
- `types.ts` 声明管理员通知键 `ADMIN_NOTIFY_WEBHOOK_URL`、`ADMIN_FEEDBACK_EMAIL`，并列出 #28/#29 通知键名（只列键名）；
- 公开分享 `GET /api/custom-ritual-shares/:id` 的营销站只读 CORS 接线（`resolveMarketingPublicShareOrigin`、`withMarketingPublicShareCors`、预检限定 `GET, OPTIONS`）；
- Sanctuary Lifetime `$99.99`：`STRIPE_SANCTUARY_PRICE_ID`、`types.ts` 声明、结账路由读取、展示价 `99.99`，以及 wrangler 生效值里没有已退役旧价。

## 本次新增（4 项只读静态检查）

- `feedback.admin-notify`（#28）：`routes/feedback.ts` 定义 `notifyAdmins`，存库后调用 `await notifyAdmins(env, …)`，并读取 `env.ADMIN_NOTIFY_WEBHOOK_URL`、`env.ADMIN_FEEDBACK_EMAIL`、`env.RESEND_API_KEY`。只核对键名，不读、不打印任何值。
- `art-edition.config`（#29）：`lib/artEditionCatalog.ts` 的 `ART_EDITION_LIMIT = 100`，`ART_EDITION_SETS` 恰好 4 套且每套 `editionLimit` 为 100、套 id 不重复；`lib/artEditionMilestoneNotify.ts` 的 `ART_EDITION_MILESTONE_THRESHOLDS` 为 `[1, 10, 80]`；`routes/stripeWebhook.ts` 与 `routes/confirmArtCollectionSession.ts` 都调用 `notifyArtEditionMilestoneAfterSale`。
- `cors.public-share-origins`（#2672）：`lib/cors.ts` 从 `./siteAnalytics` 引入 `SITE_ANALYTICS_ALLOWED_ORIGINS`，且 `resolveMarketingPublicShareOrigin` 用它匹配；该列表包含 `https://twinsology.com`、`https://www.twinsology.com`、`https://samatia.net`、`https://www.samatia.net`，且全部为 https。
- `price.legacy-source`（`$99.99`）：在原有 wrangler 生效值检查之外，扫描 `cloud/` 下源码文本文件，确认没有已退役旧价残留。跳过测试文件、`README.md`、`.env.example`（其中保留的是 companion add-on 预留价注释，不是 Sanctuary 旧价）与注释；旧价模式沿用脚本里由片段拼出的写法，脚本与单测本身不写出旧价字面量。

CLI 输出格式与退出码不变：0 通过、1 有 FAIL、2 参数错误。仍不联网、不读 `.env` / `.dev.vars`、不读环境变量值。

## 单测

`check-worker-deploy-preflight.test.mjs` 由 11 项增至 17 项：真实 cloud 目录新增 4 项均 PASS；夹具补齐新增契约文件后通过；反馈不再调用 `notifyAdmins` / 不再读 webhook 键名失败；Art Edition 上限改为 50、只剩 3 套、单套上限改为 10、里程碑改为 `[1, 10, 50]`、确认路由不再调用里程碑通知失败；来源列表缺 `twinsology.com` 或缺 `samatia.net`、CORS 不再用该列表匹配失败；cloud 源码出现旧价失败，仅注释提及不算；原有「输出不含注入的秘钥值」用例继续覆盖。

## 验证

- 真实 `focus-tiger/cloud`：15 PASS、0 FAIL、6 INFO，退出码 0。
- 预检单测 Node v24.24.0 与 v20.20.2 均 17/17 通过。
- 未改生产路由、`wrangler.jsonc`、`package.json`、`focus-tiger/src/*`。

## 未做

- 未部署、未访问线上 Worker、未运行 `wrangler secret list`（须在 Mac 上人工核对键名）。本记录不等于人工已验。
