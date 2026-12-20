ledger: Marketing B2 官网自研第一方访问统计与只读看板（方案 A）
kind: progress
status: 跟进中
updated: 2026-12-20
---

# feat/marketing-site-b2-first-party-analytics

状态：**跟进中**（未标已验）。基线 `origin/develop` `950ea4993`。

## 背景
PO 2026-12-20 拍板 Marketing B2 改用方案 A：自研第一方轻量统计（Cloudflare Worker + 既有 `GROWTH_METRICS_KV`，$0/月），替代 Plausible。

## 改动
- 新增 `marketing-site/analytics.js`（27 行，无 Cookie、无第三方依赖）：仅生产域名（twinsology.com / www.twinsology.com / samatia.net / www.samatia.net，https）自动上报 `pageview`；`window.samatiaTrack` 支持 `download_click` / `gate_shown` / `gate_email_submitted` / `gate_waitlist_joined`；只发 8 个非个人字段；sendBeacon（text/plain）降级 fetch keepalive。
- 五个 HTML 仅在 `</body>` 前插入脚本标签；未改 `<head>` / viewport；未改 `styles.css`。`privacy.html` 新增官网访问计数说明（EN + JA）。
- Worker：新增 `focus-tiger/cloud/src/lib/siteAnalytics.ts`，`index.ts` 挂载 `POST /api/site-analytics/event`（+ OPTIONS）与 `GET /api/site-analytics/summary`；`types.ts` 增加可选 `SITE_ANALYTICS_READ_TOKEN`。KV 键前缀 `site-analytics:v1:day:<YYYY-MM-DD>`，TTL 180 天。
- 文档：更新 `task-briefs/task-marketing-b2-analytics.md`（§12 拍板记录），新增 `MARKETING_SITE_ANALYTICS.md`。
- 未改 `focus-tiger/src/`、`ISSUE_LEDGER.md`、`TASKS.md`、`TEST_TRACKER.md`。

## 验证
- `node --experimental-strip-types --test src/lib/siteAnalytics.test.ts`（focus-tiger/cloud）
- `node --test marketing-site/analytics-contract.test.js marketing-site/slice0-contract.test.js marketing-site/www-redirect.test.js`
- `npm run docs:check`
- 线上 Worker / Pages 部署与 secret 设置未执行，待合并后由 Armstrong 本机执行。
