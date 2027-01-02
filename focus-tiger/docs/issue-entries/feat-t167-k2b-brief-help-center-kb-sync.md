---
ledger: T167-K2B Brief 入仓与帮助中心、知识库 EN/JA 同步
kind: progress
status: 待合入
updated: 2027-01-02
---

# feat/t167-k2b-brief-help-center-kb-sync（2027-01-02，Asia/Shanghai）

分支 `feat/t167-k2b-brief-help-center-kb-sync`，基线 `origin/develop` `db0fd66ce85e7d8844ad3a0d7ff19ec87f94399e`。未 push、未开 PR、未标已验。

## Epic

T167 主挂 `Relates to #1495（人机共修）`。依据：`docs/planning/task-lines-issue-map.md` 人机共修切片父 Epic #1495，以及 `docs/planning/epic-bodies-po-2026-11-01.md` 对 #1495 的定义。对照表尚未单列 T167。

## 同步范围

- 新增 `docs/task-briefs/task-t167-human-ai-co-practice-hacp.md`。
- 新增 `KB-FUNC-0084`–`KB-FUNC-0089`，覆盖 HACP 与 6 个子菜单。
- 三处同步：`src/locales/slices/help-center.json`（EN/JA/ZH）、`src/core/confide/productKnowledgeCatalog.json`、`docs/product-knowledge-base.md`。

## 口径

- 右边栏第 1 位改为 `HACP · Human-AI Co-Practice` / `人机共修` / `人機共修`，右边栏仍为 5 张卡，`Sit with Yin` 进入第 1 个子菜单。
- 子菜单具体按钮名与 Quiet Inquiry 的 4 组主题名，派单未给出，帮助文案不另编。
- 英文用户文案不用宗教词。Gentle Shared Theme 写明默认私密，无排行、无连续打卡、无积分。

## 未改动

`src/ui/*`、`src/main.js`、冻结的 `en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 品牌定位并入

问号 `?` 打开独立简介卡 `#onboarding-app-purpose`，不与帮助中心共用。两处首页顶部都加了 HACP 品牌定位区。帮助中心文章页不显示该区。

英文逐字：

    Samatia
    Powered by HACP
    Human-AI Co-Practice
    A new way for humans and AI to grow together through mindfulness, reflection, and daily practice.

`enUiNonReligiousCopyGuard` 不把 mindfulness 列为禁词，实测通过。官网 `index.html` / `ja.html` 放在 Hero 之后。

因此本刀额外改了 `src/ui/OnboardingHintsUI.js`、`src/ui/HelpCenterUI.js`、`marketing-site/index.html`、`marketing-site/ja.html`、`marketing-site/styles.css`。新增目录条目后，`docs/audit/entry-signal-native-title-baseline.json` 只更新了 Help Center 提交按钮因插入行而下移的行号，`scripts/audit-kb-live-gap.js` 与 `docs/kb-live-gap-audit.md` 登记了 KB-FUNC-0084–0089。
