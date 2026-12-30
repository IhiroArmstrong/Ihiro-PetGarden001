ledger: 防漏区 P0 第一方转化漏斗埋点缺口（download_click 与 first_sit_complete）
kind: progress
status: 跟进中
updated: 2026-12-30
---

# feat/p0-first-party-funnel-download-and-first-sit

状态：**跟进中**（未标已验）。基线 `origin/develop` `7dfe0a5f62404d437f4071dbfa3b11f229db79e7`。

## 背景
`docs/audit/samatia-product-ideas-risks-audit-2026-12-30.md` 防漏区 P0：`download_click` 已在官网白名单但没有任何页面元素调用；定价 Brief 阶段一事件名 `first_sit_complete` 未在源码中出现。

## 官网 download_click
- 盘点 `marketing-site/*.html`：目前唯一的下载入口是分享页 `share.html` 的 `#share-download`「Download Samatia for Mac」（指向首页 `./`）。首页 EN/JA 主按钮仍是已拍板的 `Get early access`（mailto），公开 DMG 地址尚未就位，按 2026-12-25 拍板本刀不新增 `.dmg` 链接、不改主按钮文案。
- `analytics.js` 增加一个捕获阶段的委派点击监听：点击带 `data-analytics-event="download_click"` 的元素或其内部，或直接指向 `.dmg` 的链接时，发送 `download_click`。仍只发既有 8 个非个人字段，页面由来源 `pathname` 区分（query 中的分享码不发送）；不新增字段，后端 `siteAnalytics.ts` 无需改动。脚本仍 < 50 行，无 Cookie、无存储、无第三方。
- `share.html`：给 `#share-download` 加 `data-analytics-event="download_click"`，并在 `</body>` 前加载 `./analytics.js`（此前分享页未加载统计脚本）。
- `analytics-contract.test.js` 新增：遍历全部 HTML 的下载入口均已绑定且所在页加载 `analytics.js`；mailto 早期访问 / 候补 CTA 不计入；点击下载入口只发一次 `download_click` 且字段恰为 8 项、不含分享码；其他点击不发送；非生产域名保持静默。`share.test.js` 的下载入口断言放宽为允许附加属性。

## 客户端 first_sit_complete
- 口径确认：既有 `first_practice_complete`（#2645，经 `RetentionFunnelStore.noteAppOpen` 安装的练习完成观察器，覆盖计时静坐、Honesty check-in、微练习、自定义练习、引导冥想）就是「首次完成一次练习」。本刀在同一时刻补记定价 Brief 名称 `first_sit_complete`。
- `monetizationIntentFunnel.js`：`first_sit_complete` 加入事件白名单与里程碑列表（只存裸事件名 + 时间戳，维度为 null）。
- `monetizationFunnelSteps34Callsites.js`：`noteMonetizationFunnelPracticeComplete` 在记 `first_practice_complete` 后幂等补记 `first_sit_complete`（`recordMilestoneOnce`，重复完成不会重复计）；启动时若已有 `first_practice_complete` 而缺 `first_sit_complete`，回填一次。
- 复用既有 `focus-tiger.monetization-funnel.v1`，**未新增 localStorage key**。上传仍受 Privacy 漏斗 opt-in 控制。
- `cloud/src/lib/monetizationFunnelKv.ts`：上报白名单与里程碑列表同步加入 `first_sit_complete`，避免同意上报时被丢弃。未执行 `wrangler deploy`。
- 未改 `main.js`（仍 7630 行）、冻结主 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 待 PO 确认
- 首页 `Get early access` 是否应计入 `download_click`：本刀按「下载入口」口径未计入；DMG 按钮就位后只需给按钮加 `data-analytics-event="download_click"` 即自动绑定。
- `first_sit_complete` 与 `first_practice_complete` 同时存在，聚合时二者应视为同一激活口径，不要相加。
