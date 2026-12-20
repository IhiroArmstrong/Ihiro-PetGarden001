# 官网第一方访问统计（Marketing B2 · 方案 A）

- 方案：**自研第一方轻量统计**，Cloudflare Worker `focus-tiger-cloud` + 既有 KV `GROWTH_METRICS_KV`，**$0/月**；不用 Plausible / Umami。PO 2026-12-20 拍板。
- 无 Cookie、无指纹、不跨站追踪；只存**按日聚合计数**，不存 IP、邮箱、原始 UA 或任何个人标识。
- 范围：仅 `marketing-site/` 五个页面；不接入 `focus-tiger/src/` App 本体或 Electron。

## 组成

| 部分 | 位置 | 说明 |
|---|---|---|
| 前端脚本 | `marketing-site/analytics.js` | 五页在 `</body>` 前以 `<script defer src="./analytics.js">` 引入；自动发 `pageview`；暴露 `window.samatiaTrack(name)` |
| 上报端点 | `POST /api/site-analytics/event` | 过滤爬虫 UA；白名单事件；清洗字段；国家取 `request.cf.country` |
| 只读看板 | `GET /api/site-analytics/summary` | 受 `SITE_ANALYTICS_READ_TOKEN` 保护 |
| 存储 | `GROWTH_METRICS_KV` 键 `site-analytics:v1:day:<YYYY-MM-DD>`（UTC） | TTL 180 天；不触碰该 KV 其它既有键 |

### 生产域名判定
仅在 `https://` 且主机名为 `twinsology.com`、`www.twinsology.com`、`samatia.net`、`www.samatia.net` 时上报。`localhost` / `127.0.0.1` / `file:` / `*.pages.dev` 预览默认不上报。
覆盖方式（单测 / 按需验证）：`window.__SAMATIA_ANALYTICS_CONFIG__ = { enabled: true, endpoint: "..." }`，或 `<script ... data-enabled="true" data-endpoint="...">`。
上报地址默认 `https://focus-tiger-cloud.ihiro.workers.dev/api/site-analytics/event`（见 `focus-tiger/cloud/README.md`）。

## 看板访问方式

1. 运维先设置 secret：`cd focus-tiger/cloud && npx wrangler secret put SITE_ANALYTICS_READ_TOKEN`（值不入仓）。
2. 浏览器直开（只读 HTML）：
   `https://focus-tiger-cloud.ihiro.workers.dev/api/site-analytics/summary?days=7&token=<口令>`
   或用请求头 `Authorization: Bearer <口令>`（推荐，避免口令出现在 URL / 浏览历史）。
3. 参数：`days=7|30`（允许 1..90，默认 7）；`format=html|json`（默认 html）。
4. 未配置口令 → **503**；缺少或口令错误 → **401**；响应带 `Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow`。
5. 看板内容：PV 与 4 个转化事件计数、设备占比、语言、来源域名、UTM source/medium/campaign、国家、热门页面、按日趋势。维度拆分只统计 `pageview`。

## 事件字典

| 事件名 | 含义 | 谁发 |
|---|---|---|
| `pageview` | 页面加载 | `analytics.js` 自动 |
| `download_click` | 点击下载 / 获取 App CTA | 营销站（CTA 就位后绑定 `samatiaTrack('download_click')`） |
| `gate_shown` | 手机 App 引导门展示 | B3 |
| `gate_email_submitted` | 提交「发下载链接到邮箱」（只计数，不传邮箱） | B3 |
| `gate_waitlist_joined` | 提交 iPhone 候补 | B3 |

白名单之外的事件名：前端静默忽略，后端返回 400 且不写 KV。

上报字段（仅此 8 项）：`event`、`pathname`（去 query/hash）、`lang`（en/ja）、`device`（mobile/tablet/desktop）、`referrerHost`（仅域名）、`utm_source`、`utm_medium`、`utm_campaign`。其余字段一律丢弃。

## UTM 命名规范

| 来源 | `utm_source` | `utm_medium` 示例 |
|---|---|---|
| Product Hunt | `producthunt` | `social` |
| Reddit | `reddit` | `social` / `community` |
| 邮件 | `email` | `newsletter` |

`utm_campaign`：小写 kebab-case，含批次，如 `mac-launch-2026-q1`。**禁止**在 UTM 中放邮箱或用户 id。
示例：`https://samatia.net/?utm_source=producthunt&utm_medium=social&utm_campaign=mac-launch-2026-q1`

## 已知限制

- KV 读改写非原子，高并发下可能少量少计；对官网量级可接受。
- 爬虫过滤基于 UA 关键字与空 UA，不能完全杜绝伪装流量。
- 线上生效需重新部署 Worker（`focus-tiger/cloud`）与 Pages（`marketing-site`）。
