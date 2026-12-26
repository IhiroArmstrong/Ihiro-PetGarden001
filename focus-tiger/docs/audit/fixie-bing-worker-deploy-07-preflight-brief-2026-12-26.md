# 排队表 #07 生产 Worker 一次性部署 + #10 / #11 线上核验 · Mac 单次开工说明（2026-12-26）

- **日期**：2026-12-26（UTC+8）
- **整理**：Fixie-修复丙
- **基线**：`origin/develop` `9b1f8e4e3`（`9b1f8e4e3989e50544123b3e977bc6b2cc6797f9`），仓库 `/workspace/samatia-develop`
- **覆盖队列**：`#07` 生产 Cloudflare Worker 一次性 `wrangler deploy`；`#10` Focus Circle 生产双端点验；`#11` 付费结账与加密云备份生产端到端核验（并标出须等 `#12` R2/DMG、`#13` 官网的项）
- **推荐模型与思考强度**：L2 常规运维，推荐 **Composer 2.5** 或 **Grok 4.7 (Medium)**。理由：部署目录、KV、secrets 键名、拍板项和校验脚本参数都已在共享电脑静检定型，Mac 上只是按顺序执行一次标准发布和命令行验收，不需要高强度跨模块推理。
- **只读声明**：本次只读 `9b1f8e4e3` 的文件，并在本地跑了静态预检和 `--dry-run`。没有改仓库，没有执行 `wrangler deploy`，没有访问任何生产地址，没有读取任何 secret 值（下文只列键名），没有出包，没有 push。
- **部署授权**：`focus-tiger/cloud/README.md` 写明，生产 Worker 部署须 Armstrong 当回合明确说「部署」；合入 develop 或 CI 绿不等于授权。本说明只是准备材料。

---

## 1. 静检结论与配置缺口汇总

本地静态结果：`check-first-pack-worker-preflight.mjs`（静态）15/15 PASS；`verify-first-pack-launch-readiness.mjs --dry-run` PASS（#11 价格、#11 加密备份离线往返、#13 本地 share.html 接线通过；#12 DMG 为 skipped-dry-run）。

**没有发现会让部署本身失败的配置错误**（10 个已配置 KV 的 id 都是 32 位十六进制，没有占位符；Sanctuary Price ID 正确）。但有 **5 项需要在部署前确认或拍板**：

| # | 发现 | 性质 | 部署前动作 |
|---|---|---|---|
| G1 | 排队表 #07 写「12 个 KV 绑定」，但 `wrangler.jsonc` 的 `kv_namespaces` 只有 **10** 个。`Env` 里另有 `T54_RESEARCH_KV?`、`CO_PRACTICE_RESEARCH_KV?` 两个可选绑定，`wrangler.jsonc` 没有配置它们。缺绑定时 `/api/t54-research-ingest`、`/api/co-practice-research-ingest` 返回 503 `misconfigured`。Focus Circle 数据存在 `TIP_KV`（`routes/focusCircle.ts:355`），没有单独的 Circle KV。 | 口径差异，不是阻塞 | 按 10 个必绑 + 2 个可选研究 KV 核对。用 `npx wrangler deployments status` 看线上当前绑定；如果线上已绑这两个研究 KV，确认本次部署是否会把它们解绑，再决定。 |
| G2 | `"ALLOWED_ORIGIN": "http://127.0.0.1:5173"`（`wrangler.jsonc:171`）。产品只发 macOS 桌面端，桌面端结账回跳走 Worker 自己的 `/checkout/desktop-return` 桥接页，所以回环地址本身不一定是问题。 | 需线上实测 | 部署后用 preflight `--live` 的 CORS 预检确认官网 origin 能读公开分享。 |
| G3 | 所有结账 success/cancel/portal URL 都指向 `http://127.0.0.1:5173/?product=1...`。`lib/checkoutReturnUrls.ts` 规定：桌面端带 `returnSurface: "desktop"` 时改写到 Worker 的 `/checkout/desktop-return` 桥接页；只有回环 pageOrigin 才会被改写，生产域名不会。 | 设计如此（桌面端） | #11 实测时确认付款完成后能回到桌面 App。 |
| G4 | `$29.99` 加购路由 `POST /api/create-companion-addon-checkout-session` 默认**开放**：`wrangler.jsonc:166` 仍配置 `STRIPE_COMPANION_ADDON_PRICE_ID = price_1U6GnXFuIhgJPGLiNlXs0IKe`，开关变量 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED` 不在 `vars` 里。界面上已经没有加购入口，但直接调接口仍可能创建结账。 | **需 Armstrong 拍板** | 见 §2.6。 |
| G5 | `PRACTICE_BACKUP_WRITES_DISABLED` 为 `true`/`1` 时，5 条 practice-backup 路由返回 410。它不在 `vars` 里，源码默认放开。如果线上（Dashboard）曾把它设成 true，#11 的备份闭环会失败。 | 需线上核对键名 | 部署前在 Dashboard 或用只读方式确认线上没有把它设为 `true`/`1`。 |

另外两点说明：
- R2：`wrangler.jsonc` 只绑了 `ART_COLLECTION_HD` → `focus-tiger-art-hd`。引导冥想媒体桶 `focus-tiger-guided-media` 只出现在注释里，没有绑定；目录路由读的是 `TASTE_LAYER_KV`。这不影响 #07。
- Dashboard 上单独设置、但不在 `wrangler.jsonc` `vars` 里的普通变量，部署后是否保留取决于 wrangler 版本和参数。本机没有安装 wrangler，未能核对 `--keep-vars` 的行为。部署前请在 Mac 上看一眼 `npx wrangler deploy --help`，并记下线上现有变量的**键名**。

---

## 2. 部署前静检清单

### 2.1 部署目录、依赖与命令

| 项 | 值 |
|---|---|
| 部署目录 | `focus-tiger/cloud`（`wrangler.jsonc` 在此目录；Worker 名 `focus-tiger-cloud`，`main: src/index.ts`，`compatibility_date: 2026-07-21`） |
| 依赖 | `devDependencies`：`wrangler ^4.176.2`（lock 解析为 4.176.2）、`typescript ^7.1.2`、`@cloudflare/workers-types ^5.20261217.1` |
| 部署命令 | `npm run deploy`（即 `wrangler deploy`），或 `npx wrangler deploy` |
| 生产地址 | `https://focus-tiger-cloud.ihiro.workers.dev`（README 与 launch-readiness 脚本注释一致） |
| 帐号 | 须在已 `wrangler login` 的 Mac 上，针对 **163 / ihiro** 帐号。禁止 `wrangler deploy --temporary`（会落到旁路帐号） |
| 只读前置命令 | `npx wrangler whoami`；`npx wrangler secret list`（只输出键名）；`npx wrangler deployments list` / `npx wrangler deployments status`（记下当前版本 ID，供回滚）；`npx wrangler deploy --dry-run`（只打包，不上传） |

### 2.2 KV 绑定逐项核对（配置 10 个 + 可选 2 个）

| # | binding | id | preview_id | 静态结论 |
|---:|---|---|---|---|
| 1 | `TIP_KV`（Focus Circle、灯笼在线也存在这里） | `e26fc50b134e4eaeb59a3f4a551f3415` | `b9543c7cef3b4e68a4e96cf0a8811375` | 已配置 |
| 2 | `SANCTUARY_KV` | `d337b4b132e147d193e8e6ec03e12b9a` | `d71d6fed42a249a5a749b3ae5f268857` | 已配置 |
| 3 | `MEMBERSHIP_KV` | `331994910f30411393e241c1252d85e6` | `5496acb38b20430b936e700e598d3c6a` | 已配置 |
| 4 | `OTP_KV` | `7d5acbe48de44cefac2bc041809c1f27` | `d0211c3d14e44798b41833c06e6d0f27` | 已配置 |
| 5 | `PRACTICE_BACKUP_KV` | `f6f99774f3274f9f9e57c5f985a6b0b4` | `5b9051e902a240b19f050291f6de75ca` | 已配置 |
| 6 | `NEWSLETTER_KV` | `baeb661cb8f2450ab4a87d6f23af6896` | `8e13fe05705841c9939c3164bfb9a3bd` | 已配置 |
| 7 | `YPE_PERSONALIZATION_KV` | `2b5d3c65fe714991bc31cd60e163dd5e` | `763411aeaade493eb2a74986e14491ec` | 已配置 |
| 8 | `GROWTH_METRICS_KV` | `70675d549f4645829ee6beb2c58a84d9` | `b1d457c584fa451d8897665065b65548` | 已配置 |
| 9 | `TASTE_LAYER_KV` | `3653c0594828421fac8fbc7982711f86` | `f1df2e6d335e4e1f933d205c0a90ba94` | 已配置 |
| 10 | `CUSTOM_RITUAL_SHARE_KV` | `c94f3e4d8f5646c4bccd548762156b89` | `1210913900ae45cb915241522495ec50` | 已配置 |
| 11 | `T54_RESEARCH_KV`（可选） | 未配置 | 未配置 | `Env` 标为可选；缺失时该研究写入路由返回 503 |
| 12 | `CO_PRACTICE_RESEARCH_KV`（可选） | 未配置 | 未配置 | `Env` 标为可选；缺失时该研究写入路由返回 503 |

预检脚本的 `REQUIRED_KV_BINDINGS` 正好是上表 1–10，本次 10/10 PASS。R2 绑定：`ART_COLLECTION_HD` → `focus-tiger-art-hd`。

### 2.3 `vars` 全量（非 secret）

| 键 | 值 | 备注 |
|---|---|---|
| `STRIPE_PRICE_ID` | `price_1U4nanFuIhgJPGLidoTdxobW` | Tip $4.99 |
| `STRIPE_SANCTUARY_PRICE_ID` | `price_1UqkpVFuIhgJPGLia3HjRy1w` | **Sanctuary $99.99**，见 §2.4 |
| `STRIPE_MEMBERSHIP_PRICE_ID` | `price_1U2r5lFuIhgJPGLiEPOhJbst` | 月付 |
| `STRIPE_MEMBERSHIP_YEARLY_PRICE_ID` | `price_1UftOEFuIhgJPGLiCCWi98s3` | 注释写明是 Test Mode 年付 $47.99 |
| `STRIPE_PRO_PRICE_ID` | `price_1U6EB1FuIhgJPGLiuciuX1to` | 保留 |
| `STRIPE_COMPANION_ADDON_PRICE_ID` | `price_1U6GnXFuIhgJPGLiNlXs0IKe` | $29.99 加购，见 §2.6 |
| `CHECKOUT_*`、`SANCTUARY_CHECKOUT_*`、`MEMBERSHIP_CHECKOUT_*`、`MEMBERSHIP_PORTAL_RETURN_URL`、`PRO_CHECKOUT_*`、`COMPANION_ADDON_CHECKOUT_*`、`ART_COLLECTION_CHECKOUT_*` | 全部是 `http://127.0.0.1:5173/?product=1...` | 见 G3 |
| `ALLOWED_ORIGIN` | `http://127.0.0.1:5173` | 见 G2 |
| `RESEND_FROM` | `Yin <restore@twinsology.com>` | 预检要求非空，PASS |
| `NEWSLETTER_FROM` | `Yin <hello@twinsology.com>` | 预检要求非空，PASS |

`SITE_ANALYTICS_ALLOWED_ORIGINS` **不是**环境变量，而是 `src/lib/siteAnalytics.ts` 里的代码常量：`https://twinsology.com`、`https://www.twinsology.com`、`https://samatia.net`、`https://www.samatia.net`。

代码里还识别这些可选变量（都不在 `vars` 中）：`ALLOWED_ORIGINS`（`ALLOWED_ORIGIN` 的别名）、`PRACTICE_BACKUP_WRITES_DISABLED`、`PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED`。

### 2.4 `$99.99` Sanctuary Price ID

- `wrangler.jsonc:155`：`"STRIPE_SANCTUARY_PRICE_ID": "price_1UqkpVFuIhgJPGLia3HjRy1w"`
- `routes/createSanctuaryCheckoutSession.ts:20`：`const priceId = (env.STRIPE_SANCTUARY_PRICE_ID || "").trim();`，价格只来自这个变量，代码里没有写死的兜底价。
- `check-first-pack-worker-preflight.mjs` 的 `EXPECTED_SANCTUARY_PRICE_ID` 和 `verify-first-pack-launch-readiness.mjs` 的 `SANCTUARY_PRICE_ID` 都是 `price_1UqkpVFuIhgJPGLia3HjRy1w`，本次都 PASS。
- 覆盖风险：代码里没有 secret 能覆盖它。但如果线上 Dashboard 把 `STRIPE_SANCTUARY_PRICE_ID` 设成了别的普通变量值，而部署又保留了 Dashboard 变量，线上就可能不是这个值。部署后在 Dashboard 核对这个**键的值是否等于** `price_1UqkpVFuIhgJPGLia3HjRy1w`，并在 #11 实测结账页显示 $99.99。

### 2.5 Secrets 键名清单（只列键名）

**必填（首包支付、恢复、备份、邮件依赖）**

| 键名 | 缺失时的表现 |
|---|---|
| `STRIPE_SECRET_KEY` | 各结账、确认、portal 路由不可用 |
| `STRIPE_WEBHOOK_SECRET` | `/api/stripe-webhook` 无法验签 |
| `RESEND_API_KEY` | 恢复 OTP、备份 OTP、newsletter 邮件发不出 |
| `RESTORE_OTP_PEPPER` | `requestRestoreOtp.ts` 直接返回 503 `RESTORE_OTP_PEPPER not configured`；备份 OTP 同样依赖它 |

**选填（运维或官网统计用，不影响首包主链路）**

| 键名 | 用途 |
|---|---|
| `NEWSLETTER_DIGEST_PUBLISH_SECRET` | `POST /api/newsletter/digest/publish` 的 Bearer |
| `SYSTEM_MAINT_PUBLISH_SECRET` | `POST /api/system-maint/publish` 的 Bearer |
| `SITE_ANALYTICS_READ_TOKEN` | `GET /api/site-analytics/summary` 读 token，未设置时返回 503 |

`wrangler.jsonc` 头部注释列出的 secrets 是前 4 个；`types.ts` 另外列出两个 publish secret。核对方法：在 `focus-tiger/cloud` 执行 `npx wrangler secret list`，只看键名是否齐全，不要打印或复制值。

### 2.6 公开分享只读 CORS 核对

- `src/lib/cors.ts` `resolveMarketingPublicShareOrigin`：只有同时满足以下条件，才给营销站 origin 放行：
  1. 配置的 `ALLOWED_ORIGIN` 没有放行这个请求（`configuredOrigin === null`）；
  2. 请求的 `Origin` 与 `SITE_ANALYTICS_ALLOWED_ORIGINS` 完全一致；
  3. 路径正好是单段的 `/api/custom-ritual-shares/<id>`（集合根路径和子路径都不匹配）；
  4. 方法是 `GET`，或者是 `OPTIONS` 且 `Access-Control-Request-Method` 为空或为 `GET`。请求 POST/DELETE 的预检不放行。
- `src/index.ts`：OPTIONS 预检命中营销站时返回 `marketingPublicSharePreflightResponse`（只允许 `GET, OPTIONS`）；`GET` 命中时用 `withMarketingPublicShareCors` 附加响应头。
- 因此 `ALLOWED_ORIGIN` 是回环地址时，营销站读公开分享仍然可以放行。最终以部署后的线上探测为准。
- 线上探测点：
  - `check-first-pack-worker-preflight.mjs --live`：`OPTIONS /api/custom-ritual-shares/probe12345`，带 `Origin: https://twinsology.com` 和 `Access-Control-Request-Method: GET`；要求状态码 2xx，且 `access-control-allow-origin` 为 `https://twinsology.com` 或 `*`。
  - `verify-first-pack-launch-readiness.mjs`（#13 部分）：`GET /api/custom-ritual-shares/launchreadinessprobe`，带站点 origin。

### 2.7 `$29.99` 加购路由：部署前请 Armstrong 拍板

代码原文（`focus-tiger/cloud/src/index.ts:621-632`）：

    if (url.pathname === "/api/create-companion-addon-checkout-session") {
        if (request.method !== "POST") {
            return withCors(
                errorJson(405, "method_not_allowed", "Use POST"),
                origin,
            );
        }
        if (isPlanAOption1NewCheckoutDisabled(env)) {
            return withCors(planAOption1NewCheckoutDisabledJson(), origin);
        }
        return withCors(
            await handleCreateCompanionAddonCheckoutSession(request, env),
            origin,
        );
    }

开关实现（`focus-tiger/cloud/src/lib/planAOption1NewCheckoutDisabled.ts`）：

    * Default open; set PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED=false or 0 to pause again.
    ...
        const raw = env?.PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED;
        if (raw === "false" || raw === "0") return true;
        if (raw === "true" || raw === "1") return false;
        return false;

结论：
- 关闭这条路由的唯一现成开关是普通变量 **`PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED`**，设为 `false` 或 `0` 后返回 410 `plan_a_new_checkout_disabled`。它不在 `wrangler.jsonc` 里，所以仓库默认是**开放**。
- **同一个开关也管 `POST /api/create-pro-checkout-session`**（`index.ts:657`）。如果 Pro 结账在首包里需要可用，就不能用这个开关关加购。
- 加购处理函数要求 `STRIPE_SECRET_KEY`、`STRIPE_COMPANION_ADDON_PRICE_ID`、成功和取消 URL 都存在，否则返回 503。现在 Price ID 已配置，所以路由是可用的。
- 界面侧：Support 卡和会员解锁界面已经没有加购入口（`companionAddonRetired = true`），风险只在直接调用接口。

**请 Armstrong 在部署前三选一**：
1. 保持现状（休眠：界面无入口，接口仍开放）；
2. 设置 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED=false`（会同时暂停 Pro 结账）；
3. 另开代码改动，只关加购路由（需要新的修复刀，不在本次部署范围内）。

本次没有替 Armstrong 做决定。

---

## 3. Mac 单次执行步骤

前提：Armstrong 当回合明确说「部署」；`#02`、`#03` 已合入 develop（Grokie 已确认 `#2658`、`#2698`–`#2711` 合入 `9b1f8e4e3`）；§2.7 已拍板。以下命令块内部没有嵌套代码块，可以直接整段复制。

### 3.1 部署前：登录态、版本、secret 键名、静态预检（只读）

    cd <Mac 上的仓库>/focus-tiger
    git rev-parse HEAD
    node scripts/check-first-pack-worker-preflight.mjs
    node scripts/verify-first-pack-launch-readiness.mjs --dry-run

    cd cloud
    npm ci
    npx wrangler --version
    npx wrangler whoami
    npx wrangler secret list
    npx wrangler deployments list
    npx wrangler deployments status
    npx wrangler deploy --dry-run --outdir /tmp/ft-worker-dryrun

核对：
- `HEAD` 是 `9b1f8e4e3` 或更新的 develop，且包含 `9b1f8e4e3`。
- 两条静态脚本都输出 `RESULT: PASS`。
- `whoami` 显示 163 / ihiro 帐号。
- `secret list` 的键名包含 §2.5 的 4 个必填项。
- 把 `deployments status` 显示的当前版本 ID 记下来，作为回滚目标。
- 看线上绑定和变量键名，对照 G1、G5 和 §2.4。
- `npm ci` 只在 `focus-tiger/cloud/node_modules` 缺失时执行。

### 3.2 一次性部署

    cd <Mac 上的仓库>/focus-tiger/cloud
    npm run deploy
    npx wrangler deployments status

只部署一次。失败就停下看报错，不要连续重试。如果 §2.7 选了方案 2，要在部署前或部署后按 Armstrong 的决定设置 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED`，并确认它确实生效。

### 3.3 部署后立刻可验（#07 之后，不等 #12）

    cd <Mac 上的仓库>/focus-tiger
    node scripts/check-first-pack-worker-preflight.mjs --live https://focus-tiger-cloud.ihiro.workers.dev
    curl -sS -i https://focus-tiger-cloud.ihiro.workers.dev/health
    node scripts/verify-focus-circle-live-e2e.mjs --live https://focus-tiger-cloud.ihiro.workers.dev --prefix smoke-e2e-

| 检查 | 通过标准 | 归属 |
|---|---|---|
| preflight 静态 15 项 | 全部 PASS | #07 |
| `live.cors_preflight` | OPTIONS 2xx，且 `access-control-allow-origin` 为 `https://twinsology.com` 或 `*` | #07 公开分享只读 CORS |
| `live.daily_message` | POST 返回 200，且响应里有 `message` 或 `pool` | #07 线上健康 |
| `GET /health` | 200，响应为 `{"ok":true,"service":"focus-tiger-cloud"}` | #07 |
| Circle 步骤 1 | A 建圈，邀请码是合法的 6 位 | #10 接口层 |
| Circle 步骤 2 | B 用 6 位码加入，`memberCount >= 2` | #10 接口层 |
| Circle 步骤 3 | A、B 心跳，`onlineCount >= 2` | #10 接口层 |
| Circle 步骤 4 | A 标记今天来过，B 读到 `hereTodayOthers >= 1` | #10 接口层 |
| Circle 步骤 5 | A 留下见证短句，B 能读回同一条 trace | #10 接口层 |
| Circle 步骤 6 | finally 清理：B、A 依次退出 | #10 接口层 |

注意：
- `verify-focus-circle-live-e2e.mjs` **没有 dry-run 模式**。它会在目标 Worker 上真实建圈、加入、写心跳和见证，最后自动退出清理。只能在 #07 部署完成后，对生产 Worker 执行一次。
- 它只覆盖接口层，不覆盖界面。#10 还要人工或模拟双端点验：两人真实建圈和加入、同坐在线、今天来过、见证短句、退出、**旁座 8 位码**，以及首发时单人或低在线状态下界面是否温和、不显得像报错。
- `verify-first-pack-launch-readiness.mjs` 在非 dry-run 模式下，如果没给 `--dmg-url`，#12 项会 FAIL；没给 `--site-url`，#13 项会 FAIL。所以 #07 之后**不要**只带 `--worker-url` 跑它，否则会把「还没到 #12」误报成失败。这个阶段用 `--dry-run` 加上面的 `curl /health`。

### 3.4 #11 生产端到端（#07 之后，需要真实付款和桌面 App）

    cd <Mac 上的仓库>/focus-tiger
    node scripts/verify-first-pack-launch-readiness.mjs --dry-run

| 检查 | 通过标准 | 方式 |
|---|---|---|
| Sanctuary 价格 | 配置为 `price_1UqkpVFuIhgJPGLia3HjRy1w`，没有 $29.99 / $89.99 残留 | dry-run 自动 |
| 加密备份客户端往返 | 信封 v2 AES-256-GCM；密文不含明文；错误口令和被篡改的密文都被拒绝；正确口令能还原 | dry-run 自动（离线） |
| $99.99 结账 | 桌面 App 发起 Sanctuary 结账，Stripe 页面显示 $99.99，付款后经 `/checkout/desktop-return` 回到 App 并解锁 | 人工，真实付款 |
| 恢复 OTP | 换设备或重装后，用邮箱 OTP 恢复 Sanctuary 权益；顺便确认 `#2576` OTP 前导零 | 人工 |
| 加密云备份闭环 | 客户端加密写入 → 另一台或重装后恢复 → 内容一致；确认没有 410 | 人工 |

脚本不会创建结账，也不会写生产备份数据，所以 #11 的真实闭环只能人工完成。

### 3.5 须等 #12 / #13 的项

| 检查 | 等待原因 |
|---|---|
| `dmg-download-availability`（#12） | 需要 #12 把签名公证后的 DMG 上传到 R2，并给出 `--dmg-url`；可选 `--expected-sha256`、`--min-dmg-bytes`（默认 10 MiB） |
| `site-share-cors-and-deeplink` 的线上部分（#13） | 需要 #13 官网上线 `share.html`，并给出 `--site-url`。其中 Worker 分享路由 CORS 这一部分，#07 之后已由 preflight `--live` 覆盖 |

#12、#13 完成后的完整命令：

    cd <Mac 上的仓库>/focus-tiger
    node scripts/verify-first-pack-launch-readiness.mjs --worker-url https://focus-tiger-cloud.ihiro.workers.dev --site-url https://twinsology.com --dmg-url <R2 DMG 地址> [--expected-sha256 <64 位 hex>]

---

## 4. 回滚与异常止损

1. 部署前先记下 `npx wrangler deployments status` 的版本 ID。部署后如果 `/health`、CORS 预检或 Circle smoke 任一 FAIL，先停止后续 #10 / #11 人工验收，再用 `npx wrangler rollback <部署前版本 ID>` 回到上一版本（以 Mac 上 `npx wrangler rollback --help` 显示的用法为准），然后回报 Grokie。
2. 如果 `secret list` 缺少 4 个必填键名中的任何一个，不要部署。补 secret 须由 Armstrong 在 Mac 上操作，本说明不涉及任何 secret 值。
3. 如果 `whoami` 不是 163 / ihiro 帐号，或者命令提示要走 `--temporary`，立即停止，不要部署。
4. 如果结账页金额不是 $99.99，或者备份路由返回 410，不要反复重试付款。先核对线上 `STRIPE_SANCTUARY_PRICE_ID` 和 `PRACTICE_BACKUP_WRITES_DISABLED` 这两个键（见 §2.4、G5），再决定是否回滚。
