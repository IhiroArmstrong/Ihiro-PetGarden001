# 成长旅程分钟措辞改软 + 每日卡片兜底句替换

- 日期：2026-12-23（北京时间）
- 分支：`fix/journey-minute-wording-and-daily-card`
- 基准：`origin/develop` = `ac8afe6c8`
- 范围：仅文案（en / zh / ja）+ 写死旧句的测试断言；不改定位句 `GROWTH_JOURNEY_TRACK_HINT`、不改 Your Focus blurb 与详情里的改变/觉察展示、不改阶段分钟算法、不用记录自动判定阶段、不新增大模型总结；未改 `ISSUE_LEDGER.md`、未改 `localeSliceModules.js`。

## 背景
Armstrong 同意把成长旅程详情里偏「只标记坐了多久」的句子改软（保留「不是等级」，并说清 Your Focus 是用户自己选的方向），右侧入口副标题一起改软，并把每日卡片兜底句 "Minutes sat. Nothing extra." 换成不把这一天收成分钟的话。每日卡片第 1 条兜底句已由 Armstrong 于 2026-12-23 定为 "A gentle pause, remembered."（zh「一段轻轻的停顿，记下了。」，ja「やさしいひと休みを、書き留めました。」），以避开与第 0 条、第 3 条过于接近。其余三句仍是草稿，待 Armstrong 核对。

## 改动
| key | 位置 | en 改前 → 改后 |
|---|---|---|
| `GROWTH_JOURNEY_NOT_A_LEVEL` | `src/locales/slices/where-you-are-restore-copy.json` | "This is not a level. It only marks how long you have sat on this device." → "This is not a level. It marks how long you have sat on this device. Your Focus is the direction you chose." |
| `GROWTH_JOURNEY_DETAIL_HERE` | 同上 | "You are on the line of minutes you have sat on this device." → "This line follows the minutes you have sat on this device. Your Focus is the direction you chose." |
| `HOME_V2_RIGHT_PRACTICE_LOG_SUB` | `src/locales/slices/home-layout-v2-design-freeze.json` | "Your minutes and days" → "Quiet traces of time together" |
| `JOURNEY_DAILY_CARD_FALLBACK_1` | `src/locales/slices/ja-mixed-ui-copy.json` + `src/core/journeyDailyCard.js` 英文默认数组 | "Minutes sat. Nothing extra." → "A gentle pause, remembered." |

zh / ja 同步改写，全文见 PR 说明 / 回报。

## 同步更新的断言（断言数量不变）
- `src/core/growthJourneyDetail.test.js`：内联 zh 字典与两条断言改为新 zh 文案。
- `e2e/draft-step3/growth-journey-where-you-are-copy.spec.js`：`growth-journey-detail-here` 的 `toContainText` 正则由旧句片段改为新句片段（未运行 E2E）。

## 验证
- 相关定向单测、`npm run test:smoke`、`npm run docs:check`、`npm run check:bundle-prepush`：见汇报。

## 状态
每日卡片第 1 条已定稿。其余三句仍是草稿，待 Armstrong 核对；未标已验。
