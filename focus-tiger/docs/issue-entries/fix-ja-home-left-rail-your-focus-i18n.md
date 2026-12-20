---
ledger: JA 首页左栏 Your Focus 与 5 个成长阶段名日文化
kind: progress
status: 跟进中
updated: 2026-12-20
---

# JA 首页左栏「いまのテーマ」与 5 个成长阶段名日文化

分支 `fix/ja-home-left-rail-your-focus-i18n`，基线 `origin/develop` `8f11d00ff`（含 PR #2308）。本片不改 `ISSUE_LEDGER.md` 已有行，不标已验。模拟点击 ≠ 人工验收。

## 改动

仅改 `src/locales/slices/growth-journey-your-focus.json` 的 `ja` 段（`en` / `zh` 不动）：

| key | 改前 | 改后 |
|---|---|---|
| YOUR_FOCUS_HEADING | Your Focus | いまのテーマ |
| GROWTH_JOURNEY_FOCUS_TITLE_BEGIN | Begin | はじまり |
| GROWTH_JOURNEY_FOCUS_SUB_BEGIN | Beginning the Journey | 歩みをはじめる |
| GROWTH_JOURNEY_FOCUS_TITLE_NOTICE | Notice | 気づき |
| GROWTH_JOURNEY_FOCUS_SUB_NOTICE | Awakening Awareness | 気づきが目覚める |
| GROWTH_JOURNEY_FOCUS_TITLE_PRACTICE | Practice | 練習 |
| GROWTH_JOURNEY_FOCUS_SUB_PRACTICE | Cultivating Practice | 練習を育てる |
| GROWTH_JOURNEY_FOCUS_TITLE_STEADY | Steady | 落ち着き |
| GROWTH_JOURNEY_FOCUS_SUB_STEADY | Finding Inner Steadiness | 内なる安定を見つける |
| GROWTH_JOURNEY_FOCUS_TITLE_INTEGRATED | Integrated | なじむ |
| GROWTH_JOURNEY_FOCUS_SUB_INTEGRATED | Living the Practice | 暮らしに溶け込む |
| JOURNEY_MENU_EXPLAIN_BODY | …左の Your Focus とは別の選択です。 | …左の「いまのテーマ」とは別の選択です。 |

`ja` 段其余值检查后无拉丁字母残留。

## 单测

- `src/ui/homeLayoutV2JourneyMenu.test.js`：日语说明正文断言由 `/Your Focus/` 改为 `/いまのテーマ/` 且不含 `Your Focus`；新增 1 条断言锁定 ja 标题与 5 阶段主词/副标题日文化、无英文残留，并确认 en/zh 仍为英文阶段词。
- `src/locales/jaCopyGuards.js` 仍把 `YOUR_FOCUS_HEADING` / `GROWTH_JOURNEY_FOCUS_TITLE_*` / `GROWTH_JOURNEY_FOCUS_SUB_*` 列为「各语言保持拉丁字母」的 allowlist（Growth Journey K0）。日文化后这些豁免不再需要，但该文件不在本刀允许范围，未改；allowlist 只是豁免、不强制英文，校验仍通过。后续可另开小刀清理。

## 验证

- 定向单测 56/56 通过（journeyMenu、yourFocusPicker、jaCopyGuards、mergeLocaleSlices、i18n、growthJourneyDetail、growthJourneyHomeLine）。
- `check-locale-slices` 103 片 OK；`docs:check` OK；`audit:entry-signal-lint` OK。
- 1280×800 `/?product=1` ja：左栏标题「いまのテーマ」；打开选择器后 5 阶段 DOM 文本全部日文；点选「はじまり」后左栏显示「はじまり / 歩みをはじめる」。
- 旁观（非本刀引入）：1280×800 下打开选择器时左栏可视区域只完整露出前 2 项与第 3 项一部分，其余需在左栏内滚动查看；选择器自身无裁切（scrollHeight = clientHeight）。
