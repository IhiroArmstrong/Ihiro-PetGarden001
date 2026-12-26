# INFRA_SNAPSHOT — 基础设施现状摘要（非 SSOT）

> `RULES_INDEX` → topicId **`infra-snapshot`**。只写「现在是什么」；历史演变见 `PROCESS.md` / tracker。  
> **不得**替代：Secret **值**、KV 内用户数据、Stripe 控制台实时态、分支/worktree 占用。  
> 隔离**规则**仍读 [`ENV_CONFIG.md`](./ENV_CONFIG.md) §1。

| 字段 | 值 |
|---|---|
| `snapshot_base` | `origin/develop` tip `2fb19eaf` |
| `snapshot_date` | 2026-10-11 |
| `generated_by` | `manual`（首期纯手工；`infra:snapshot-sync` 第二期） |

**过期判定**：`git diff <snapshot_base>..HEAD -- <stale_after_paths>` 非空 → 本节摘要过期，须读 SSOT 或重填摘要。

---

## §1 Cloud / Worker

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`cloud/wrangler.jsonc`](../cloud/wrangler.jsonc) · [`cloud/src/index.ts`](../cloud/src/index.ts) · [`cloud/.env.example`](../cloud/.env.example)

| 项 | 现状 |
|---|---|
| Worker name | `focus-tiger-cloud` |
| Public URL | `https://focus-tiger-cloud.ihiro.workers.dev`（163 / ihiro Cloudflare；**勿**用旁路 `*.focus-tiger.workers.dev`） |
| `ALLOWED_ORIGIN`（vars） | `http://127.0.0.1:5173`（支持逗号列表；可含 `focus-tiger://app`；**生产名单变更须 redeploy**）。本地旁支 `:5174` 不在名单内 → 浏览器 CORS 拦结账；Vite dev 用同源 `/api` 代理，不扩生产 Origin。Checkout POST `pageOrigin` 仅改写 loopback success/cancel；生产 Version `2e94d4c0`（2026-09-01）已含。 |
| KV bindings（9） | 见下表 |
| Checkout `vars` 接线 | Tip ✓ · Sanctuary ✓ · Membership ✓ · **Pro ✓** · **Companion Add-on ✓** · **Art Collection ✓** |
| Secrets required（**仅名称**） | `STRIPE_SECRET_KEY` · `STRIPE_WEBHOOK_SECRET` · `RESEND_API_KEY` · `RESTORE_OTP_PEPPER` |
| Secrets 生产态（名称级） | `RESTORE_OTP_PEPPER` + `RESEND_API_KEY` **已 put**（2026-08-13）；Stripe secrets 生产已用（Tip/Sanctuary/Membership 路径） |
| `RESEND_FROM` / `NEWSLETTER_FROM`（vars） | `Yin <restore@twinsology.com>` · `Yin <hello@twinsology.com>`（Newsletter **禁止**回退 restore@） |
| 品味层 | `schemaVersion: 1` overlay；`/api/emotion-weight` · `/api/daily-message` · `/api/quiet-line` · `/api/confide-copy` · **`/api/companion-channel-copy`**（英语四通道 · `overlayLive: true` 自 Version `8eb8e1f6` · #1546）；失败静默本地冻结表。**权重/ Honesty 门槛** → `TASTE_LAYER_KV`（git 冻表 `tasteLayerFreeze.ts` 兜底；KV 空=冻表）。花园数值 → `GROWTH_METRICS_KV`。**2026-09-16 生产分叉**（Version `f0ddf1b4`）：KV `honestyLongMinMinutes: 20` · `lotusFirstBloomMinutes: 20`（git 冻表仍 30 / 25）。审计：`REMOTE_PARAM_CANDIDATES.md` · changelogs |
| 生产 Worker Version | 见下表 **`prod_worker_version`**（`04a56014-…` · 2026-11-09 · cloud 源与 `2201ba5b` 相同 · 含 9-15b 与 Plan A 新结账 410）。客户端 `practiceBackupCloudEnabled` 仍为 false。 |
| OTP / Newsletter 人工备注 | 无效邮箱 → 400；2026-08-16 Newsletter KV 写入 **测试 OK**；`wrangler login` 前 Safari 切 CF 帐号；有 `CLOUDFLARE_API_TOKEN` 须先 `unset` |

### KV bindings

| binding | prod `id`（前 8） | preview `id`（前 8） |
|---|---|---|
| `TIP_KV` | `e26fc50b` | `b9543c7c` |
| `SANCTUARY_KV` | `d337b4b1` | `d71d6fed` |
| `MEMBERSHIP_KV` | `33199491` | `5496acb3` |
| `OTP_KV` | `7d5acbe4` | `d0211c3d` |
| `PRACTICE_BACKUP_KV` | `f6f99774` | `5b9051e9` |
| `NEWSLETTER_KV` | `baeb661c` | `8e13fe05` |
| `YPE_PERSONALIZATION_KV` | `2b5d3c65` | `763411ae` |
| `GROWTH_METRICS_KV` | `70675d54` | `b1d457c5` |
| `TASTE_LAYER_KV` | `3653c059` | `f1df2e6d` |

### HTTP 路由（`index.ts` · 32 path handlers + webhook）

| 类 | paths |
|---|---|
| health | `GET /health` |
| Tip | `/api/create-tip-checkout-session` · `/api/verify-tip` |
| Sanctuary | `/api/create-sanctuary-checkout-session` · `/api/confirm-sanctuary-session` · `/api/verify-sanctuary` |
| Membership | `/api/create-membership-checkout-session` · `/api/confirm-membership-session` · `/api/verify-membership` · `/api/membership-entitlement` · `/api/create-membership-portal-session` |
| Pro | `/api/create-pro-checkout-session` · `/api/confirm-pro-session` |
| Companion Add-on | `/api/create-companion-addon-checkout-session` · `/api/confirm-companion-addon-session` · `/api/verify-companion-addon` |
| Art Collection | `/api/create-art-collection-checkout-session` · `/api/confirm-art-collection-session` · `/api/verify-art-collection` · `GET /api/art-collection-hd`（短时链接，付清且未退款才发文件）· 可选 R2 `ART_COLLECTION_HD`（键 `private/art-hd/{hdId}.png`，原图不进 Git）· Stripe `price_data`（无单独 Price id）· `charge.refunded` → 撤销拥有（保留 `revokedAt` 行） |
| Restore OTP | `/api/restore/request-otp` |
| Practice backup | `/api/practice-backup/request-otp` · `verify` · `put` · `get` · `delete` |
| Taste layer | `/api/daily-message` · `/api/emotion-weight` · `/api/quiet-line` · `/api/confide-copy` · `/api/calm-action-copy` · `/api/companion-channel-copy` · `/api/growth-metrics-config` |
| Funnel / YPE | `/api/monetization-funnel-ingest` · `/api/ype-personalization-ingest` · `/api/ype-personalization-delete` |
| Quiet Together | `/api/lantern-presence`（`TIP_KV` `lantern:v1:live` · TTL 120s） |
| Focus Circle | `/api/focus-circle`（`TIP_KV` `circle:v1:*` + `circle:v1:sit:{id}` + `circle:v1:here:{id}` + `circle:v1:online:{id}` + `circle:v1:witness:{id}` · 最多 8 人 · presence TTL 120s · `online_*` TTL 120s · was-here 日历日 · witness 滚动 24h） |
| Newsletter | `/api/newsletter/subscribe` · `/api/newsletter/unsubscribe` |
| Stripe | `POST /api/stripe-webhook` |

### 生产漂移（**仅用户口令「部署」+ redeploy 完成后人工更新**）

| 字段 | 值 |
|---|---|
| `prod_worker_version` | `0e4d8ecc-ff6d-4c1d-bb24-5866ea9d7ee5` |
| `prod_verified_at` | 2026-12-09（#2018 合入 develop 后 Worker deploy · T115 云 practice-backup **schema v3** 含 `in-app-notifications` · 含 T114 Newsletter digest publish/latest）。`wrangler deployments status` 100% Version `0e4d8ecc` · 创建 2026-12-08T17:03:32Z · 作者 `13709691005@163.com` · `https://focus-tiger-cloud.ihiro.workers.dev`。HTTP：`GET /health` → 200；`POST /api/practice-backup/put` 空体 → **400** `invalid_email`（路由存活，非 410）。未用真邮箱 OTP/写入快照。 |

| 源码 `develop` 有 · 生产 Version **可能未含** | 说明 |
|---|---|
| （本 Version `2e94d4c0` 起）漏斗 ingest layout / YPE L2 ingest / Pro+Add-on Checkout / `pageOrigin` 回跳 | 2026-09-01 本机 Redeploy 已从 `fix/overlay-three-questions` 上传；Safari 结账回跳仍须人工 |
| 请茶 `STRIPE_PRICE_ID` US$4.99 | 2026-08-20 起已在生产 vars |
- **切 Live 前（客户端）**：`npm run build` 后须 `npm run build:verify-no-qa-boot`；`desktop/scripts/pack.js` 在 `FT_QA_BOOT`/`VITE_FT_QA_BOOT` 为开时拒绝打包（见 `scripts/release-build-qa-guard.test.js`）。
| Plan A 新结账闸 + 9-15b | **develop（2026-12-21）**：源码默认**允许** Pro / 加购新结账（未设 env 或 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED=true|1`）；仅 `false|0` 时 410 熔断。**线上已部署（2026-12-21 上午从本机部署，部署当时的 Worker version `738dd696-8e88-499d-9b4b-5e00986bbff6`）**：线上已允许 Pro 和加购新结账；HTTP 探针复查 POST `/api/create-pro-checkout-session` 与 POST `/api/create-companion-addon-checkout-session` 均返回 200 并带 Stripe checkout URL，GET `/health` 为 200。客户端已恢复第四/五卡展示。会员门户未关。 |
| T93 D2 practice-backup 源码默认开闸 | **已部署** Version `3c393134`。缺 `PRACTICE_BACKUP_WRITES_DISABLED` 时 OTP/快照路由允许。审计环境可设该变量保持 410。 |

---

## §2 Entitlement & Monetization

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`src/core/entitlement/entitlementRegistry.js`](../src/core/entitlement/entitlementRegistry.js) · [`companionAddonSku.js`](../src/core/entitlement/companionAddonSku.js) · [`FREE_PAID_MATRIX.md`](./FREE_PAID_MATRIX.md)

| 项 | 现状 |
|---|---|
| `FEATURE_CATALOG` keys | **22**（free tier: 3 · subscription-tier: 19） |
| 非 catalog SKU | `companion.addon.lifetime`（**禁止**进 catalog / `isEntitled` 互覆盖） |
| Pro planId | `focus-tiger-pro`（`companionEntitlement.js`） |
| Support Modal 卡 | **4**（Sanctuary Lifetime · Yin Membership · Samatia Pro · Buy Yin a Tea；#2634 起 $29.99 Companion Add-on 第五卡已下架，Sanctuary Lifetime 直接含本机 Local AI） |
| 接线差距（压缩） | **部分接线**：Daily Wisdom Phase B 印花 · Journey Daily Card · Membership webhook 续费 · 多数 UI 未统一改读 `isEntitled`（仪式菜单等已接）→ 详表 [`FREE_PAID_MATRIX.md`](./FREE_PAID_MATRIX.md) |

### `FEATURE_CATALOG` 速查

| key | tier | type |
|---|---|---|
| `journey.log` | free | persistent |
| `content.daily-wisdom` | free | ongoing |
| `milestone.glow.played` | free | persistent |
| `ritual.morning.access` | subscription | ongoing |
| `ritual.emotional-reset.access` | subscription | ongoing |
| `ritual.work-transition.access` | subscription | ongoing |
| `ambient.deep.play` | subscription | ongoing |
| `ritual.custom.access` | subscription | ongoing |
| `theme.seasonal.access` | subscription | ongoing |
| `ritual.morning.history` | subscription | persistent |
| `ritual.emotional-reset.history` | subscription | persistent |
| `ritual.work-transition.history` | subscription | persistent |
| `ritual.morning.memento` | subscription | persistent |
| `ritual.emotional-reset.memento` | subscription | persistent |
| `ritual.work-transition.memento` | subscription | persistent |
| `ritual.morning.copy-unlocked` | subscription | persistent |
| `ritual.emotional-reset.copy-unlocked` | subscription | persistent |
| `ritual.work-transition.copy-unlocked` | subscription | persistent |
| `ritual.morning.sfx-unlocked` | subscription | persistent |
| `ritual.emotional-reset.sfx-unlocked` | subscription | persistent |
| `ritual.work-transition.sfx-unlocked` | subscription | persistent |

### Stripe Price（非 Secret · 仓库已记）

| 产品 | Price id | 顾客可见 Product name（T87-D · Dashboard） | 备注 |
|---|---|---|---|
| Tip / Tea | `price_1U4nanFuIhgJPGLidoTdxobW` | （保持现网中性名） | US$4.99 · vars 已接线 |
| Sanctuary Lifetime | `price_1UqkpVFuIhgJPGLia3HjRy1w` | （保持现网中性名） | vars 已接线 · US$99.99 一次（#2634 改价，含本机 Local AI） |
| Yin Membership | `price_1U2r5lFuIhgJPGLiEPOhJbst` | **Samatia · Yin Membership** | vars 已接线 |
| Samatia Pro | `price_1U6EB1FuIhgJPGLiuciuX1to` | **Samatia Pro** | US$12.99/月 · vars 已接线 |
| Companion Add-on（历史 · 已退役） | `price_1U6GnXFuIhgJPGLiNlXs0IKe` | （Brief 未强制改名） | **历史**：曾为 US$29.99 一次 · SKU `companion.addon.lifetime`。**现行**：该加购已退役（#2634 起 Support 第五卡下架）；Sanctuary Lifetime 为 US$99.99 一次（`price_1UqkpVFuIhgJPGLia3HjRy1w`，已含本机 Local AI） |

PO 逐步操作：[`samatia-stripe-dashboard-checklist.txt`](./samatia-stripe-dashboard-checklist.txt)。内部 `planId` 仍为 `focus-tiger-pro`。

---

## §3 Locale & i18n tier

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`src/locales/localeRegistry.js`](../src/locales/localeRegistry.js)

| 项 | 现状 |
|---|---|
| `ready`（选择器可见） | `en` · `ja` |
| `draft`（库内保留、选择器隐藏） | `zh` · `es` · `de` · `fr` |
| `DEFAULT_LOCALE` | `en` |
| v1.0 对外宣称 | English + Japanese |

---

## §4 Local AI / Confide 口头白名单

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`CONFIDE_EXECUTABLE_INTENTS.md`](./CONFIDE_EXECUTABLE_INTENTS.md) · 规划 [`LOCAL_AI_SCENARIOS_V1.md`](./LOCAL_AI_SCENARIOS_V1.md) · Operating 方向锁 [`LOCAL_AI_OPERATING_LAYER.md`](./LOCAL_AI_OPERATING_LAYER.md)（无运行时）

| ID | 数据 / 动作 | 状态 |
|---|---|---|
| CI-00 | `practice_facts` · PracticeDaysStore | live |
| CI-01 | `memory_forget` · 单条删 `yin-personal-memory.json` | live |
| CI-02 | `presence_facts` · 14 日 Presence 封闭标签 | live |

层序：`Safety → 仪式语料 → 情绪桶 → CI 白名单 → L3`。Web/窄屏 **检索不生成**。

---

## §5 Desktop companion L0

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`desktop/companion/l0Config.js`](../desktop/companion/l0Config.js)

| 项 | 现状 |
|---|---|
| Model id（默认） | `Gemma-4-E4B-it-UD-Q4_K_XL` |
| File（默认） | `Gemma-4-E4B-it-UD-Q4_K_XL-unsloth.gguf` |
| Expected bytes（默认） | ~3.9 GB（`4_215_695_776` · unsloth QAT） |
| 回退 jc | `FT_COMPANION_L0_MODEL=gemma4-e4b-jc` → `Gemma-4-E4B-it-Q4_K_M.gguf`（`5_335_290_592` B · jc-builds） |
| 回退 Qwen | `FT_COMPANION_L0_MODEL=qwen3-1.7b` → `Qwen3-1.7B-Q4_K_M.gguf`（`1_107_409_472` B · unsloth） |
| Locked | 2026-09-17 PO：jc/un A/B 后换 unsloth QAT 默认；jc 保留可回退 |
| Legacy（卸载） | `Qwen_Qwen3-0.6B-Q4_K_M.gguf` |
| 状态条代号 | `Model4E4`（Gemma）· `Model317`（Qwen 回退） |

---

## §6 Ambient 免费子集

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`src/audio/ambientEntitlement.js`](../src/audio/ambientEntitlement.js)

| 项 | 现状 |
|---|---|
| Catalog key | `ambient.deep.play`（subscription-tier · lifetime ∪ subscription 覆盖） |
| 免费内置曲（5） | `singing-bowl` · `divine-life-society` · `somnia-variation-3` · `dreamland` · `frozen-in-love` |
| 用户自传曲 | 始终免费（不走 entitlement） |

---

## §7 Local state & contracts（计数级）

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`src/core/localStateKeys.js`](../src/core/localStateKeys.js) · [`DOC_CODE_CONTRACT.md`](./DOC_CODE_CONTRACT.md)

| 项 | 现状 |
|---|---|
| `localStorage` 白名单 | **`FOCUS_TIGER_LOCAL_STORAGE_KEYS` 长度以源文件为准**（L-01 契约测试锁集合相等）；2026-10-23 增 `focus-tiger.session-presence-ring.v1` |
| 最近新增（参考） | `focus-tiger.session-presence-ring.v1` · `focus-tiger.brand-yin-way-first-reflect.v1` · `focus-tiger.ype-companion-style.v1` · `focus-tiger.ype-cloud-personalization-consent.v1` · `focus-tiger.ype-personalization-pack.v1` |
| Practice-backup 快照 keys（6） | `journey-log` · `practice-days` · `milestone-glow` · `entitlement-ownership` · `ritual-completions` · `mustard-seed-seal`（schema v1） |
| Practice-backup opt-in key | `focus-tiger.practice-backup.v1`（**不**进 6-key 快照） |
| DOC_CODE_CONTRACT 强绑 ID | G-01–G-04 · H-01 · L-01 · S-01 · F-01 · D-01–D-04 · A-01 · V-01 |

---

## §8 CI & repo hygiene（指针）

`last_sync`: 首版 · commit `fc61fd7f` · 2026-08-27  
`SSOT`: [`WORKFLOW.md`](../../WORKFLOW.md) · [`.github/workflows/`](../../.github/workflows/)

| 项 | 现状 |
|---|---|
| 默认分支 | `develop` |
| PR `--base` | `develop`（禁默认打 `main`） |
| `.env*` 已提交？ | **否**（仅 `.env.example`） |
| 客户端云 API | **可选**；`VITE_CLOUD_API_BASE_URL` → 公开 Worker；未配则本地 |
| CI `secrets.*` | **无**（`pr-smoke` / `focus-tiger-e2e-full` 仅需 `CI=true`） |
| 全量 e2e GitHub Secrets | **不需要** |
| Workflows（6） | `pr-smoke` · `focus-tiger-e2e-full`（schedule+dispatch）· `focus-tiger-doc-contract-check` · `focus-tiger-visibility-contract` · `pr-merge-conflict-check` · `dependency-audit` |
| `schedule` cron | 读**默认分支** YAML（现为 `develop`；UTC 02:00） |
| 营销站公开域 | `https://twinsology.com`（apex；`marketing-site/` Slice 0；Pages **`twinsology-marketing`** · `twinsology.com` + `www` Active · 2026-09-03 关单） |
| Rules 主题数 | 见 [`RULES_INDEX.md`](./RULES_INDEX.md) 机器块（`npm run rules:doc-sync` 刷新） |

---

## §9 Agent 速查：接任务前先读哪节

| 任务类型 | 读摘要 § | 过期 / 改动则读 SSOT |
|---|---|---|
| 云 / Worker / OTP / Newsletter | §1 | `wrangler.jsonc` · `index.ts` · `ENV_CONFIG` §1 规则 |
| 付费 / `isEntitled` / Support 卡 | §2 | `entitlementRegistry.js` · `FREE_PAID_MATRIX.md` |
| 语言 / locale tier | §3 | `localeRegistry.js` |
| Confide CI / 口头可执行 | §4 | `CONFIDE_EXECUTABLE_INTENTS.md` · Operating 边界 `LOCAL_AI_OPERATING_LAYER.md` |
| Electron L0 下载 / 模型 | §5 | `l0Config.js` |
| Ambient 免费曲 / 深库锁 | §6 | `ambientEntitlement.js` |
| 新 localStorage key / 备份范围 | §7 | `localStateKeys.js` · `practiceBackupSnapshot.js` |
| 分支 / CI / env 提交政策 | §8 | `WORKFLOW.md` · `ENV_CONFIG.md` §1 |
| **生产是否已 deploy** | §1 生产漂移表 | **不得**只信摘要；须 `prod_worker_version` 行 + 用户口令「部署」 |

---

## 漂移触发路径（`stale_after_paths`）

以下路径相对 `snapshot_base` 有 diff 时，摘要视为过期：

```
cloud/wrangler.jsonc
cloud/src/index.ts
cloud/.env.example
src/core/entitlement/**
src/locales/localeRegistry.js
src/core/localStateKeys.js
src/audio/ambientEntitlement.js
desktop/companion/l0Config.js
docs/CONFIDE_EXECUTABLE_INTENTS.md
.github/workflows/**
```

（第二期可将 `infra:snapshot-check` 接此列表做 WARN/FAIL。）

---

## §9 前端 + Worker 部署配对清单（A18 · 非 SSOT 活表）

> **何时填**：同一任务 PR 同时改了 **客户端**（`focus-tiger/src/**`、Vite 壳、Electron 打包配置等）与 **`focus-tiger/cloud/**`**（Worker 路由、KV、R2、vars）。只改一侧可留空表，但汇报里须写「未触达 Worker / 未触达前端」。  
> **完成标准**：合入或部署后更新本表；**只部署一半**时 Agent 收尾必须写明哪一半未生效（例：Worker 已 redeploy、5173 仍是旧 bundle）。

### 模板（复制到任务 `issue-entries/` 或 PR 描述；旁路格式见 `.cursor/rules/focus-tiger-issue-ledger.mdc` · `RULES_INDEX` → `issue-ledger`）

| 字段 | 值 |
|---|---|
| `task` / `PR` | （例）`#NNNN` · 分支名 |
| `client_paths` | （例）`src/api/focusCircle.js` |
| `cloud_paths` | （例）`cloud/src/index.ts` `POST /api/focus-circle` |
| `client_deployed` | `yes` / `no` / `n/a`（仅文档） |
| `worker_deployed` | `yes` / `no` · Version id（口令「部署」后填） |
| `paired_verified` | `yes` / `no` — 两端同 commit 或 develop tip 上交叉验过 |
| `half_deploy_note` | 若 `paired_verified=no`，写清**哪一半**用户仍看不到 |

### 当前登记（手工 · 过期则看 §1 `prod_worker_version`）

| task / PR | client | cloud | paired | 备注 |
|---|---|---|---|---|
| **#1546** companion-channel-copy step 4 | `develop` `6605a4f9`（客户端 overlay live） | `cloud` `POST /api/companion-channel-copy` · Version `8eb8e1f6` | `worker=yes` · `client=develop`（Electron/5173 仍看本地 bundle） | Worker 已口令「部署」；**已部署站点**须 main/发布 bundle 含 #1546 才全链路；5173+develop 可验 |

**漂移**：`cloud/**` 已在 `stale_after_paths`；配对表不替代 redeploy 口令与 `prod_worker_version` 行。
