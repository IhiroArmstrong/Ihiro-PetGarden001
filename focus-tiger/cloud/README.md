# Focus Tiger · Cloudflare Workers (`cloud/`)

独立 API（TypeScript + Wrangler）。含历史 stub 路由 + **Buy Yin a Tea · Tip Jar** + **Yin's Sanctuary Lifetime** + **Yin Membership**（Stripe Checkout + 分 KV）。

权威产品/部署说明：[`../docs/YIN_TIP_JAR.md`](../docs/YIN_TIP_JAR.md) · [`../docs/YIN_SANCTUARY.md`](../docs/YIN_SANCTUARY.md) · [`../docs/YIN_MEMBERSHIP.md`](../docs/YIN_MEMBERSHIP.md) · 密钥隔离：[`../docs/ENV_CONFIG.md`](../docs/ENV_CONFIG.md)。

## 前置

- Node.js 18+（建议 20+）
- 在本目录安装依赖：

```bash
cd focus-tiger/cloud
npm install
```

## 本地启动

```bash
cd focus-tiger/cloud
npm run dev
# 等价：npx wrangler dev
```

默认监听 **`http://127.0.0.1:8787`**（以终端输出为准）。

健康检查：

```bash
curl -s http://127.0.0.1:8787/health
# {"ok":true,"service":"focus-tiger-cloud"}
```

## 路由一览

| Method | Path | 说明 |
|---|---|---|
| `GET` | `/health` | 健康检查 |
| `POST` | `/api/daily-message` | 品味层日签池 overlay（`schemaVersion: 1`） |
| `POST` | `/api/emotion-weight` | 品味层权重 overlay（`schemaVersion: 1`） |
| `POST` | `/api/growth-metrics-config` | 成长指标远程参数 overlay（`schemaVersion: 1` · `dailyScoreCapMinutes` + 莲花阶梯系数） |
| `POST` | `/api/monetization-funnel-ingest` | 意愿漏斗 opt-in 快照（含可选 `layout`）→ `TIP_KV` 键 `funnel:v1:{day}:{clientId}`（TTL 90d） |
| `POST` | `/api/lantern-presence` | Quiet Together 匿名 presence：`action` = `peek` \| `heartbeat` \| `leave`；`sessionId` UUID；`TIP_KV` `lantern:v1:live`（TTL 120s） |
| `POST` | `/api/focus-circle` | Focus Circle：`action` = `create` \| `join` \| `leave` \| `status` \| `presence_peek`（含 `hereTodayOthers`） \| `presence_heartbeat` \| `presence_leave` \| `was_here_mark` \| `identity_set` \| `witness_*`；`witness_peek` 含 `identities` + trace `authorMemberId`；`TIP_KV` `circle:v1:*` + `circle:v1:sit:{id}` + `circle:v1:here:{id}` + `circle:v1:identity:{id}` + `circle:v1:witness:{id}`（最多 8 人；presence TTL 120s；witness 滚动 24h） |
| `POST` | `/api/create-tip-checkout-session` | Stripe Checkout（`mode: payment`）→ `{ url }` |
| `POST` | `/api/create-sanctuary-checkout-session` | Stripe Checkout（`mode: payment` Lifetime）→ `{ url }` |
| `POST` | `/api/create-membership-checkout-session` | Stripe Checkout（`mode: subscription`）→ `{ url }` |
| `POST` | `/api/confirm-sanctuary-session` | `{ sessionId }` → 服务端校验后解锁 |
| `POST` | `/api/confirm-membership-session` | `{ sessionId }` → 校验 subscription active；成功可返回 `email`+`deviceToken` |
| `POST` | `/api/membership-entitlement` | `{ email, deviceToken }` → subscription entitlement（provider 轮询） |
| `POST` | `/api/create-membership-portal-session` | `{ email, deviceToken }` → Stripe Billing Portal `{ url }` |
| `POST` | `/api/stripe-webhook` | Stripe 验签 → tip/sanctuary（payment）+ Membership 订阅生命周期（`MEMBERSHIP_KV`） |
| `POST` | `/api/verify-tip` | `{ email }` → `{ tipped, … }` |
| `POST` | `/api/restore/request-otp` | `{ email, purpose }` → 恒 `{ ok: true }`；有权益时写 OTP 哈希并用 `waitUntil` 调 Resend（防时序侧信道） |
| `POST` | `/api/verify-sanctuary` | `{ email, code }` → OTP 通过后才 lookup → `{ unlocked, … }` |
| `POST` | `/api/verify-membership` | `{ email, code }` → OTP 通过后才 lookup；成功可返回 `deviceToken` |
| `POST` | `/api/practice-backup/request-otp` | `{ email }` → 恒 `{ ok: true }`；**无权益门闩**；`purpose: practice-backup` |
| `POST` | `/api/practice-backup/verify` | `{ email, code }` → `{ deviceToken }`（~30d） |
| `POST` | `/api/practice-backup/put` | `{ email, deviceToken, envelope }` → 仅接受 T121 v2 加密信封（≤96 KiB UTF-8 字节），旧明文 `snapshot` 返回 400 `invalid_envelope`，超限返回 413 `envelope_too_large`；写 `PRACTICE_BACKUP_KV` 最新整包 |
| `POST` | `/api/practice-backup/get` | `{ email, deviceToken }` → `{ ok: true, envelope }`（v2 加密信封；无或非 v2 时 `envelope: null`） |
| `POST` | `/api/practice-backup/delete` | `{ email, code }` 或 `{ email, deviceToken }` → 删云端快照（关闭备份） |
| `POST` | `/api/newsletter/subscribe` | `{ email, locale? }` → `{ ok: true }` 仅当欢迎信已发过或 Resend 接受；失败 **502** `welcome_unsent`（名单仍写入，无 `welcomeSentAt` 可重发） |
| `GET`/`POST` | `/api/newsletter/unsubscribe` | `?token=` → HTML 退订页（GET）或 `{ ok: true }`（POST one-click）；从 KV 删除 |
| `POST` | `/api/co-practice-research-ingest` | T81 练习研究周聚合白名单 JSON → `CO_PRACTICE_RESEARCH_KV` 键 `cpr:v1:{studyId}:{week}`；未知字段丢弃；越界 400；体 ≤32 KiB |
| `DELETE` | `/api/co-practice-research-ingest` | `Authorization: Bearer <studyId>`（UUIDv4）→ 删该 studyId 下全部周行 |

`CO_PRACTICE_RESEARCH_KV` 与 T54 / YPE / backup **分绑**；deploy 前 `wrangler kv namespace create CO_PRACTICE_RESEARCH_KV`（见 `wrangler.jsonc` 头注释）。**POST 不认证参与者身份**——见 [`../docs/research/DATA_DICTIONARY.md`](../docs/research/DATA_DICTIONARY.md) S3 注记。

### 限流

| 路由 | 限流 |
|---|---|
| 默认 API | 60/min（内存；按 IP / Bearer） |
| `/api/verify-*` / `/api/confirm-*` | **10/min/IP**（单独桶） |
| `/api/restore/request-otp` | **5/min/IP** + KV 层 60s/email cooldown + 5/hour/email |
| `/api/newsletter/subscribe` | **5/min/IP**（防 Resend 刷信） |
| `/api/newsletter/unsubscribe` | **10/min/IP** |
| `/api/stripe-webhook` | **豁免全局**；仍 **300/min/IP**（防 HMAC 刷量） |
| `/api/co-practice-research-ingest` | **20/min/IP**（研究 ingest / 撤回） |

`daily-message` / `emotion-weight` 现为 **schemaVersion 1 冻结表 overlay**（前端可选接线）。未知 `schemaVersion` 或不完整池 → 客户端静默用本地表。生产 Worker **须明确「部署」** 后才从历史 mock 换成 v1。**2026-08-20 本机 deploy**：`https://focus-tiger-cloud.ihiro.workers.dev` Version **`5b5b3451-4c35-4d9b-b27b-622b72ed673e`**；`POST /api/emotion-weight` 已含 `schemaVersion: 1`。**同日 #378**：`POST /api/monetization-funnel-ingest` 的 layout 白名单已合 `develop`，**尚未**进该 Version。用户书面「部署」；Cloud Agent **无** `CLOUDFLARE_API_TOKEN`，**禁止** `wrangler deploy --temporary`。产品范围与四问见 [`../docs/PROCESS.md`](../docs/PROCESS.md) Backlog「云端品味层」。

## 品味层接口

| Method | Path | 必需 JSON 字段 | 响应要点 |
|---|---|---|---|
| `POST` | `/api/daily-message` | `locale`, `localDate` | `{ schemaVersion: 1, locale, pool[14], message, variantSeed }` |
| `POST` | `/api/emotion-weight` | `emotionKey`, `sessionPhase` | `{ schemaVersion: 1, riseInterruptPool, welcomePool, lightCompletePool, honestyLongMinMinutes: 30, variant, weight }` |

## 成长指标远程参数（试点）

| Method | Path | 必需 JSON 字段 | 响应要点 |
|---|---|---|---|
| `POST` | `/api/growth-metrics-config` | 可选 `{ clientSchema: 1 }` | `{ schemaVersion: 1, dailyScoreCapMinutes, lotusFirstBloomMinutes, lotusEarlyStepMinutes, lotusEarlyBloomLast, lotusLaterStepMinutes, lotusRingCapacity }` — KV 空时返回 git 冻表 |

**首次 deploy 前**（占位 id 须替换）：

```bash
cd focus-tiger/cloud
npx wrangler kv namespace create GROWTH_METRICS_KV
npx wrangler kv namespace create GROWTH_METRICS_KV --preview
# 将输出的 id / preview_id 写入 wrangler.jsonc → GROWTH_METRICS_KV
```

改生产值（例 180→240）→ 见 [`../docs/growth-metrics-kv-changelog.md`](../docs/growth-metrics-kv-changelog.md)（**禁止**写回 git 冻表）。

**首次 deploy 前**（`TASTE_LAYER_KV` 占位 id 须替换）：

```bash
cd focus-tiger/cloud
npx wrangler kv namespace create TASTE_LAYER_KV
npx wrangler kv namespace create TASTE_LAYER_KV --preview
# 将输出的 id / preview_id 写入 wrangler.jsonc → TASTE_LAYER_KV
```

`/api/emotion-weight` 读 `taste-layer:v1:params`；KV 空或无效 → git 冻表（含 `honestyLongMinMinutes: 30`）。改生产值 → [`../docs/taste-layer-kv-changelog.md`](../docs/taste-layer-kv-changelog.md)（**禁止**写回 `tasteLayerFreeze.ts` / `sceneAnimationDispatcher.js`）。

## 目录结构

```
cloud/
  wrangler.jsonc      # TIP_KV + SANCTUARY_KV + MEMBERSHIP_KV
  src/
    index.ts
    types.ts
    lib/http.ts | validate.ts | cors.ts | stripe.ts | tipKv.ts | sanctuaryKv.ts | membershipKv.ts
    middleware/rateLimit.ts
    routes/…
```

## 部署摘要

> **何时允许执行**：见仓库根 `WORKFLOW.md`「生产 Worker Redeploy」（`RULES_INDEX` → `prod-worker-deploy`）。须用户当回合明确说「部署」；合入 `develop` / CI 绿 **不**授权本步。  
> Cloud Agent / CI **没有** `CLOUDFLARE_API_TOKEN` 时 **不得** `wrangler deploy --temporary`（会落到旁路帐号，不是 `focus-tiger-cloud`）。须在已 `wrangler login` 的本机、针对 **163 / ihiro** 帐号执行。

```bash
# Membership / Focus Tiger Base monthly Price → wrangler.jsonc vars.STRIPE_MEMBERSHIP_PRICE_ID
# Yearly Price (US$47.99, interval=year, same product) → STRIPE_MEMBERSHIP_YEARLY_PRICE_ID
# Test Mode id price_1UftOEFuIhgJPGLiCCWi98s3 is in wrangler vars; prod Worker picks it up on「部署」only.
# Checkout body `{ plan: "yearly" }` uses the yearly Price; omitted plan stays monthly.
# Focus Tiger Pro Price price_1U6EB1FuIhgJPGLiuciuX1to is reserved in docs — do not add checkout until L1
# companion.addon.lifetime Price price_1U6GnXFuIhgJPGLiNlXs0IKe is reserved in docs — do not add checkout until L1
npx wrangler kv namespace create MEMBERSHIP_KV
npx wrangler kv namespace create MEMBERSHIP_KV --preview
# 替换 wrangler.jsonc 占位 id
npx wrangler secret put STRIPE_SECRET_KEY   # 若尚未配置
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npm run deploy
```

前端：`VITE_CLOUD_API_BASE_URL=<worker base>`。

**密钥**：客户端禁止 Secret；Worker 用 `wrangler secret put`。
