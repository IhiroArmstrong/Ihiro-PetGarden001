---
ledger: Testie T31 观察项 O-1 · 日文 Practice imprints 残留「勲章の印」改为「記念の印」
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/ja-keepsake-imprints-copy-polish

分支 `fix/ja-keepsake-imprints-copy-polish`，基线 `origin/develop` `22ebfd5dd`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

日文界面 Practice imprints 页签 `YIN_COIN_TAB_IMPRINTS` 仍显示「勲章の印」，帮助中心 KB-FUNC-0063 的日文标题与正文也沿用「勲章の印」。「勲章」带军事/奖励感，与珍藏/纪念印的雅致克制口径不一致。

## 排查（`focus-tiger/src/locales/` 内 `勲章`）

- `src/locales/ja.json:459` `YIN_COIN_TAB_IMPRINTS`
- `src/locales/slices/help-center.json:698` `HELP_CENTER_ARTICLE_KB_FUNC_0063_TITLE`
- `src/locales/slices/help-center.json:699` `HELP_CENTER_ARTICLE_KB_FUNC_0063_BODY`（2 处：开头与「…タブ」）
- `src/locales/packs/` 无残留。

locales 之外另有两处提及，不在本刀范围、未改：
- `src/core/confide/productKnowledgeCatalog.json:1526`：KB-FUNC-0063 的检索关键词 `勲章の印`（用户沿用旧说法仍能命中；是否同步由后续决定）。
- `docs/issue-entries/feat-copy-unify-badge-to-keepsake.md:17`：历史过程记录。

## 本支修法

- `ja.json` 是冻结总账：`node scripts/check-locale-slices.js` 禁止在功能改动里改 `en/zh/ja.json`（总账对齐只能单独一支，且新值须与已有切片一致）。因此**不直接改 `ja.json`**，新增切片 `src/locales/slices/ja-keepsake-imprints-copy.json` 覆盖 `YIN_COIN_TAB_IMPRINTS`：JA 改为「記念の印」；EN `Practice imprints`、ZH `勋章印记` 与总账原值完全相同，不改变英文和中文显示。运行时合并后日文页签显示「記念の印」。
- `src/locales/slices/help-center.json`：JA `HELP_CENTER_ARTICLE_KB_FUNC_0063_TITLE` 与 `HELP_CENTER_ARTICLE_KB_FUNC_0063_BODY` 中的「勲章の印」全部改为「記念の印」（共 3 处）。EN / ZH 不动。
- `src/locales/jaCopyGuards.test.js` 新增 3 条守卫：合并后的日文字典不含 `勲章`；所有切片 JA 值不含 `勲章`；页签与帮助中心标题/正文为「記念の印」，且新切片的 EN / ZH 与总账一致。

## 未改动

`ja.json`（冻结总账）、存储键、代码标识符、`localeSliceModules.js`（生成文件，不提交）、`tasteUiCopySlicesFreeze.ts`、`why-samatia-deck.json`、`FocusCoinsPanelUI.js`、`InAppFeedbackModalUI.js`、`localStateKeys.js`、`focus-tiger/desktop/*`、`marketing-site/*`、`ISSUE_LEDGER.md`。
