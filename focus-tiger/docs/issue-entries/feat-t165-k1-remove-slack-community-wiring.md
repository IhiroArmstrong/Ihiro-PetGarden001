---
ledger: "T165-K1 全仓去 Slack 化清理与社群入口收口"
kind: progress
status: 跟进中
updated: 2026-12-31
---

# T165-K1 去 Slack 社群接线（2026-12-31，Asia/Shanghai）

分支 `feat/t165-k1-remove-slack-community-wiring`，基线 `origin/develop` @ `d57cc0e436ac3a79c4a32502c6c0d6ce09bcaa60`。未 push、未开 PR、未合入、未标已验。不改 `ISSUE_LEDGER.md`。

## 改动

- `focus-tiger/src/core/communityLink.js`：删除 `COMMUNITY_SLACK_INVITE_URL`。保留 `COMMUNITY_EXTERNAL_URL = https://samatia.app/#community` 与 `openCommunityExternalLink`，因为 `main.js` 的 Join our community 仍打开营销站社区段。`main.js` 本身没有 Slack 文案，未改，仍为 7630 行。
- `communityLink.test.js`：补断言，确认不再导出该常量，源码不再含外部邀请。
- 官网 `marketing-site/index.html`、`ja.html`：`#community` 去掉邀请按钮与说明，改为 App 内 The Quiet Circle 实时共修 + 可选邮件订阅 Stay in touch / つながる。五空间列表是旧外部实验室的频道说明，一并换成这两条路径。
- `marketing-site/README.md` 与 `slice0-contract.test.js` 同步上述口径，并锁住社区段不再出现外部邀请链接或按钮。
- 文档：`FROM_APP_TO_CULTURE.md`、`SLACK_COMMUNITY_GUIDELINES.md`、`NEWSLETTER_CAPTURE.md`、`product-knowledge-base.md` 补现行入口说明。历史决策叙述保留，这些文件本来就没有邀请 URL。

## 扫描后未改

- `help-center.json` 的 “not slacking” 是普通英文，不是社群入口。该文件也在待推的 T164 包改动清单里，避免重叠。
- `homeLayoutV2DesignFreezeSkeleton.js`、`t136K1bLeftRailQuietReflection.test.js`、`homeV2WhereCardBottomClip.test.js` 里的 slack 是布局余量。
- `confideSafetyKeywords.js` 与 `confideExplicitCrisisCoverage.test.js` 的 “some slack” 是安全词排除，不是社群。
- `kbLiveEntryRegistry.js` 只登记 `communityLink.js` 路径，没有 Slack 文案。
- `confideProductKnowledge.test.js` 已断言社区短答不含邀请域名，保留。
- 未改冻结 `en.json` / `ja.json` / `zh.json`，未提交 `localeSliceModules.js`，未碰 `focus-tiger/cloud/`、Quiet Circle 面板、`ISSUE_LEDGER.md`。
- 历史记录 `TEST_TRACKER.md`、审计证据与旧 issue-entry 仍留有旧邀请 URL，属于历史台账，本刀未改。

未进行人工验收。
