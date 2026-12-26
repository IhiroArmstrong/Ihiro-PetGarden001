---
ledger: 云端 CORS · 官网域名只读放行公开自创仪式分享 GET /api/custom-ritual-shares/:id
kind: fix
status: 待合入
updated: 2026-12-26
---

# Cloud CORS：官网分享落地页只读读取公开仪式分享（2026-12-26，Asia/Shanghai）

分支 `fix/cloud-cors-allow-marketing-site-public-share`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md`。零 Playwright / 零 `npm install`。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 背景

`wrangler.jsonc` 默认 `ALLOWED_ORIGIN` 只有 `http://127.0.0.1:5173`。官网 `marketing-site/share.html` 分享落地页需要在浏览器里跨域只读 `GET /api/custom-ritual-shares/:id`，否则会被 CORS 拦截。

## 改动

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/lib/cors.ts` | 修改 | 新增公开分享条目路径判断、官网来源判定、只读响应 / 预检辅助函数 |
| `focus-tiger/cloud/src/index.ts` | 修改 | 仅在公开分享条目的 GET 与 GET 预检上接入官网来源 |
| `focus-tiger/cloud/src/lib/corsPublicShare.test.ts` | 新增 | 辅助函数 + Worker `fetch()` 路由层防回归单测 |
| `focus-tiger/docs/issue-entries/fix-cloud-cors-allow-marketing-site-public-share.md` | 新增 | 本记录 |

## 放行范围

- 来源：与 `SITE_ANALYTICS_ALLOWED_ORIGINS` 完全一致的 4 个官网域名（`https://twinsology.com`、`https://www.twinsology.com`、`https://samatia.net`、`https://www.samatia.net`），精确匹配。
- 路径：`/api/custom-ritual-shares/<单个非空段>`；集合根 `/api/custom-ritual-shares`、尾斜杠、子路径不放行。
- 方法：`GET`；`OPTIONS` 仅当 `Access-Control-Request-Method` 缺省或为 `GET`。预检请求 `POST` / `DELETE` 等不放行。
- 仅当既有 `resolveAllowedOrigin` 结果为 `null` 时才生效；已配置来源（含开发态未配置时的回显）行为完全不变。
- 放行时返回 `Access-Control-Allow-Origin: <origin>` 与 `Vary: Origin`（保留已有 Vary 值）；预检 `Access-Control-Allow-Methods: GET, OPTIONS`。
- `POST /api/custom-ritual-shares`、`DELETE /api/custom-ritual-shares/:id`、practice-backup、sanctuary、OTP、focus-circle 等其它路由，以及非白名单来源（`https://evil.example`、`https://samatia.net.evil.com`、`http://samatia.net` 等），CORS 行为不变。

未改 `customRitualShare.ts` 及其它禁碰文件。

## 结果

- cloud 单测：Node 24 470/470、Node 20 470/470，0 fail，0 skip。
- 5 项仓库门禁与 `bundle:pack` 见交付回报。
