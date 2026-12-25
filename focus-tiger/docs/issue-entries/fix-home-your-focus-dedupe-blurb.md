# 首页左侧 Where / YOUR FOCUS 去掉重复说明

- 日期：2026-12-26（北京时间）
- 分支：`fix/home-your-focus-dedupe-blurb`
- 基准：`origin/develop` = `beb3313ae45aabbf5a8da9f70ecd5aeb6e5fdae8`
- 范围：仅 `focus-tiger/src/ui/GrowthJourneyDetailUI.js`、定向单测 `focus-tiger/src/ui/homeYourFocusDedupeBlurb.test.js` 与本碎片。未改 locale 文案、未改 `localeSliceModules.js`、未改 `ISSUE_LEDGER.md`。

## 背景
1440×900 首页走查图里，左侧 `WHERE YOU ARE` 卡内 `YOUR FOCUS` 下方连续出现两段近义说明：

1. `GROWTH_JOURNEY_NOT_A_LEVEL`（`growth-journey-detail-not-level`）："This is not a level. It marks how long you have sat on this device. Your Focus is the direction you chose."
2. `GROWTH_JOURNEY_DETAIL_HERE`（`growth-journey-detail-here`）："This line follows the minutes you have sat on this device. Your Focus is the direction you chose."

两句都在说「这台设备上坐过的时间」和「Your Focus 是你自己选择的方向」。首页左栏嵌入详情时会隐藏分钟轨道（`this.track.hidden = true`），第二句里的 “This line” 在左栏并没有对应的可见线，因此在首页左栏属于重复。

详情弹层仍显示分钟轨道，第二句在那里是对这条线的说明，所以不删文案 key，只在嵌入首页左栏时隐藏第二段。

## 改动
- `GrowthJourneyDetailUI._refresh`：`this.hereEl.hidden = Boolean(this._v2WhereScrollHost)`。嵌入首页左栏时隐藏重复句；未嵌入的详情弹层保持显示。
- 保留第一句，因为它额外说明「这不是等级」。
- EN / ZH / JA 原文都留在 `src/locales/slices/where-you-are-restore-copy.json`，三语一致，不改文案文件。

zh：
- 保留：「这不是等级。它记下你在这台设备上坐了多久。Your Focus 是你自己选择的方向。」
- 首页左栏不再显示：「这条线记着你在这台设备上坐过的分钟。Your Focus 是你自己选择的方向。」

ja：
- 保留：「等級ではありません。この端末で座った時間を示すものです。「いまのテーマ」は、あなたが選んだ方向です。」
- 首页左栏不再显示：「この線は、この端末で座った分数に沿っています。「いまのテーマ」は、あなたが選んだ方向です。」

## 已知草稿
`e2e/draft-step3/growth-journey-where-you-are-copy.spec.js` 仍断言首页左栏 `growth-journey-detail-here` 可见。该稿标注 DRAFT、不在 `test:pr-smoke`。本次未改该草稿，也未跑全量 E2E。

## 状态
未标已验。
