---
ledger: T166 Help Center 与知识库短答全量同步（T139–T165）
kind: progress
status: 待合入
updated: 2027-01-02
---

# feat/t166-help-center-kb-sync（2027-01-02，Asia/Shanghai）

分支 `feat/t166-help-center-kb-sync`，基线 `origin/develop` `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`。未 push、未开 PR、未标已验。

## 同步范围

- 刷新 `KB-FUNC-0003`、`KB-FUNC-0015`、`KB-FUNC-0031`、`KB-FUNC-0051`、`KB-FUNC-0052`、`KB-FUNC-0055`、`KB-FUNC-0068`。
- 新增 `KB-FUNC-0070`–`KB-FUNC-0083` 共 14 条，覆盖 Voice OS（⌘K / ⌘⇧Y）、Hot Keys（⌘/）、Account Hub、iCloud Drive 备份、The Quiet Circle 实时共修、Reflection Companion、成长作品集、Personal Ritual Builder 五套模板、Quiet Wisdom Cards、菜单栏、Apple Shortcuts / Focus / Widgets、和纸木质安静空间与默认 Tatami Room 及 9 款白天背景、办公室真静音与授权音景、`samatia.app` 与三档会员。
- 三处同步：`src/locales/slices/help-center.json`（EN/JA/ZH）、`src/core/confide/productKnowledgeCatalog.json`、`docs/product-knowledge-base.md`。
- 帮助中心文章由 catalog 的 `helpCenterVisible` 自动生成，未改 UI 代码。

## 口径说明

- 规格写三档为「月付 / 年付 / Sanctuary Lifetime」。主干没有年付档。本刀按主干写成 Yin Membership（月付）、Samatia Pro（月付）、Sanctuary Lifetime（一次买断），并写明旧 Companion Add-on 已不再提供。
- 英文用户文案不用 zen 等宗教词；安静空间写作 Quiet Space。收藏类不写 Badge。
- 为让帮助中心搜索 `iCloud` 与 `samatia.app` 能命中，`KB-FUNC-0003` 增加关键词 `iCloud`，`KB-FUNC-0083` 增加 `samatia`。原有 `Account Hub`、`Hot Keys`、`iCloud Drive Backup` 的首位命中保持不变。

## 未改动

`docs/task-briefs/`、`docs/audit/`、`src/main.js`、冻结的 `en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
