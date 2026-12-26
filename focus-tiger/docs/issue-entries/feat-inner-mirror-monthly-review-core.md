---
ledger: 'P2 · 清单 #18 / 共修路线 B5 · Inner Mirror 月回看核心汇总模块'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/inner-mirror-monthly-review-core · Inner Mirror 月回看核心汇总模块（2026-12-26，Asia/Shanghai）

基线：最新 `origin/develop` `b4436cb47fc6140dc0a3d65d119399b3074b06be`。未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md`。

## 范围

只新增 3 个文件，不修改任何现有文件（含 `innerMirrorMount.js`、`innerMirrorWeeklyReview.js`、UI 挂载点、`localeSliceModules.js`），与 #2634、甲、乙及同批已出绿包 0 文件重叠：

| 文件 | 处理 |
|---|---|
| `src/core/innerMirror/innerMirrorMonthlyReview.js` | 新增纯只读月度汇总模块。 |
| `src/core/innerMirror/innerMirrorMonthlyReview.test.js` | 新增定向单测（20 条）。 |
| `docs/issue-entries/feat-inner-mirror-monthly-review-core.md` | 本记录。 |

本刀只做核心汇总与单测，暂不接 `innerMirrorMount.js` 或任何 UI。

## 设计（对齐周回看）

- 复用 `innerMirrorThemeTable.js` 的封闭 7 个主题键、`innerMirrorCrisis.js` 的 `isInnerMirrorCrisis()`、`innerMirrorWeeklyReview.js` 的 `INNER_MIRROR_FORBIDDEN_JUDGMENTS`。
- 与周回看一致：`themeStatus === 'void'` 的条目不计；主题标记为 `corrected` / `void` 时默认隐藏该主题（`applyCorrectionGate: false` 可关闭）；少于 3 条有效记录时 `kind: 'not-enough'`，只回调用方给的 `notEnough` 文案。
- 输出只含规则键名、计数与本地日期，不含任何原文或更正后的文字。

## 导出

- `INNER_MIRROR_MONTHLY_WINDOW_MODES` = `['calendar', 'rolling30']`，`INNER_MIRROR_MONTHLY_ROLLING_DAYS` = 30，`INNER_MIRROR_MONTHLY_TOP_N_DEFAULT` = 3，`INNER_MIRROR_MONTHLY_MIN_ENTRIES` = 3，`INNER_MIRROR_MONTHLY_MAY_ENTER_GENERATION` = true。
- `resolveInnerMirrorMonthlyWindow({ mode, month, now })`：
  - `calendar`（默认）：自然月 `month`（`YYYY-MM`），未给或非法时取 `now` 所在本地月；`dayCount` 按闰年 2 月 29 / 平年 2 月 28 / 30 / 31 天月计算，12 月跨年到次年 1 月。
  - `rolling30`：以 `now` 本地日为终点（含）的最近 30 个本地自然日，可跨月、跨年。
- `buildInnerMirrorMonthlyReview(state, opts)`：返回 `{ kind, window, entryCount, activeDays, activeDates, topThemes, lines, observation, facts }`。
  - `entryCount`：窗口内有效、非 void、非危机条目数；`activeDays` / `activeDates`：去重后的本地 `YYYY-MM-DD`。
  - `topThemes`：按次数降序，次数相同按封闭主题表顺序，稳定且与输入顺序无关；`topN` 默认 3，非法值回默认。
  - `observation`：`{ stance: 'observational', diagnostic: false, evaluative: false }`，零诊断、零评分、零连续天数、零评价。
  - `lines`：仅用调用方传入的模板填 `{count}` / `{name}` / `{days}`，模块自身不内置文案。
- `innerMirrorDaysInMonth`、`innerMirrorEntryLocalDay`、`fillInnerMirrorMonthlyLine`、`monthlyReviewOutputText`、`monthlyReviewContainsForbiddenJudgment`、`monthlyReviewLeaksSourceText`。

## 日期口径

- 条目时间按本地日历日归档；纯日期 `YYYY-MM-DD` 按本地日解析（不当作 UTC 零点）。
- 不存在的日期（如 `2025-02-29`、`2026-04-31`）、无法解析的日期、非字符串时间戳视为损坏记录并跳过。

## 危机与容错边界

- 危机条目（`isInnerMirrorCrisis()` 命中原文或更正文字、`semanticCrisis === true`、`crisis === true`、安全路由）不进入条目数、活跃天数、主题计数或摘要；危机判定抛错时按危机处理，宁可少算也不泄漏。正常存储路径本就不会写入危机句，这里是对损坏 / 导入数据的二次防线。
- 容错：`state` 为 null / 非对象 / 非数组 `entries` 时按空处理；也可直接传条目数组。null、非对象、数组行跳过；`themes` 非数组、含非字符串、未知键、重复键、`__proto__` / `constructor` 均安全忽略或去重；`themeMarks` 损坏时忽略。
- 只读：不写存储，不修改传入的 state、entries 或行对象。

## 验证

- `node --test src/core/innerMirror/innerMirrorMonthlyReview.test.js`：Node 24 与 Node 20（v20.20.2）均 20/20 通过，0 skip。
- 覆盖：空记录 / 空月、自然月与近 30 天跨月 / 跨年边界、闰年 2024-02 与平年 2025-02、30 / 31 天月、top-N 稳定排序与并列、更正门、void 条目、危机边界、损坏数据、只读不改输入、零诊断 / 零评分不变量。
