---
ledger: "T158 samatia.app 主域名全链路收口 + 首页 Today 卡 quiet days 轻修"
kind: progress
status: 跟进中
updated: 2026-12-30
---

# T158 samatia.app 主域名收口与 Today 卡 quiet days（2026-12-30，Asia/Shanghai）

分支 `feat/t158-samatia-app-domain-and-quiet-days`，基线 `origin/develop` @ `d2e19be0279ef75ab5f471530b519f212fe56b35`。未 push、未开 PR、未合入、未标已验。不改 `ISSUE_LEDGER.md`。

## samatia.app 收口范围

- 官网 `marketing-site/`：`index.html`、`ja.html`、`privacy.html`、`wellness.html` 的 canonical / hreflang / og:url / og:image，以及 `share.html` 的 og:url / og:image / twitter:image，统一改为 `https://samatia.app`。
- 重定向 `marketing-site/www-redirect.js`：`SAMATIA_APEX` 改为 `samatia.app`，新增 `SAMATIA_LEGACY_APEX = 'samatia.net'`。`www.samatia.app` 始终 301 到 `samatia.app`。`SAMATIA_CANONICAL_LIVE` 打开后，`twinsology.com`、`www.twinsology.com`、`samatia.net`、`www.samatia.net` 301 到 `samatia.app`（保留路径与查询）；未打开时维持原行为（`www.twinsology.com` → `twinsology.com`，`www.samatia.net` → `samatia.net`），避免 samatia.app DNS 未就绪时把现网域名跳走。
- 官网统计 `marketing-site/analytics.js` 生产域名加入 `samatia.app` / `www.samatia.app`，旧域名保留。
- 应用内官网 / 分享链接：分享页 `customRitualShareClient.js` → `https://samatia.app/share.html`；分享回链 `customRitualShareSiteBacklink.js` 与 `custom-rituals-library.json` 三语 → `https://samatia.app`；Focus Circle 邀请 `focusCircleInviteCopy.js` → `https://samatia.app`；社区入口 `communityLink.js` 与 `menuReachabilityContract.js` → `https://samatia.app/#community`；iPhone 候补名单 `iphoneCompanionWaitlistEntry.js` → `https://samatia.app/#iphone-companion-waitlist`。
- 分享卡页脚：`instagram4x5Composer.js` 的 `SOCIAL_SHARE_FOOTER_TEXT`（Quiet Wisdom 卡、成长作品集 PNG、静心圈纪念卡共用）与 `desktop/portfolioPdf/portfolioPdfHtml.js` → `Made with Samatia · samatia.app`；明信片 `quietRoomPostcardExport.js` → `samatia.app`；对应切片 `quiet-wisdom-cards.json`、`social-share.json`、`t140-free-postcard-export.json` 三语同步。
- 接收解析 `customRitualShareReceive.js`：扁平粘贴的回链识别同时接受 `samatia.app` 与旧的 `twinsology.com`，旧分享文本仍可导入。
- 云端 CORS：`cloud/src/lib/siteAnalytics.ts` 允许来源与 `cloud/scripts/check-worker-deploy-preflight.mjs` 必需来源加入 `https://samatia.app` / `https://www.samatia.app`，旧来源保留兼容。
- 桌面白名单：`desktop/ipcGuard.js` 的 `isAllowedExternalUrl` 放行全部 https，`samatia.app` 已可用（`desktopHardeningTrayAndFaultTolerance.test.js` 已有断言），无需改动。`desktop/main.js`、`desktop/preload.js` 无 `samatia.net` / `twinsology.com` 官网引用，未触碰。

## 保留 / 跳过

- 邮箱 `hello@twinsology.com` 保持不变（含冻结主 JSON 中的隐私文案）。
- 基础设施域名 `updates.twinsology.com`、`media.twinsology.com` 不变。
- 历史记录 `marketing-site/samatia-dns-cutover.txt`、`focus-tiger/docs/**` 历史条目不改。
- 运维脚本默认探测来源 `scripts/check-first-pack-worker-preflight.mjs`、`scripts/verify-first-pack-launch-readiness.mjs` 仍以 `twinsology.com` 为默认站点（可用参数覆盖），未改。
- `marketing-site/README.md` 仅更新当前 canonical 说明；DNS 切换步骤仍是历史说明。

## 首页 Today 卡

- `home-layout-v2-phase2.json`：EN `{count} practice days` / `{count} practice day` → `{count} quiet days` / `{count} quiet day`；JA `練習 {count} 日` → `静かな日 {count}`；ZH `练习 {count} 天` → `{count} 个安静的日子`。
- 0 分钟时仍显示 `0 min`（现状），未做隐藏；未加任何打卡或连续天数。是否把 0 分钟改为留白待确认。
- 同步更新 `homeLayoutV2LeftLive.test.js`、`td03ClusterCGuidedTitleJaRepaintHud.test.js` 的断言，未删减断言。

未进行人工验收。
