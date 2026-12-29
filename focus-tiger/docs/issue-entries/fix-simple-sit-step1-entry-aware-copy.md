---
ledger: 五步静坐第 1 步开场语按入口区分（直接进入不假设刚做完呼吸）
kind: progress
status: 跟进中
updated: 2026-12-29
---

# fix/simple-sit-step1-entry-aware-copy（五步静坐第 1 步开场语按入口区分）

基线：`origin/develop` `19cf76ab6005228ab3227018b2090c99af2002fb`。未 push、未开 PR、未标已验。

## 背景

Testie T64b 发现：从首页右栏直接点开五步 `Sit with Yin` 时，第 1 步（`transition`）正文仍写「The breathing is done. Let the moment settle, and arrive just as you are.」（JA「呼吸の時間が終わりました。」），但用户刚进来并没有做过呼吸。Armstrong 已拍板按入口区分开场语。

## 改动

- `src/ui/SimpleSitUI.js`：
  - `open(openOpts)` 新增可选 `afterBreathing`；构造参数 `createSimpleSitUI({ afterBreathing: true })` 作为回退默认。
  - 每次 `open()` 重新计算本次入口：本次 `open` 显式传布尔 `afterBreathing` 时以它为准；否则回退构造参数；都没有时视为直接进入。因此上一次 `open({ afterBreathing: true })` 不会残留到下一次普通 `open()`。
  - 直接进入时，第 1 步标题 / 正文读取新切片 `FIX_SIMPLE_SIT_STEP1_DIRECT_TITLE` / `FIX_SIMPLE_SIT_STEP1_DIRECT_BODY`；`afterBreathing: true` 时沿用 `simple-sit-five-step.json` 原有 `SIMPLE_SIT_STEP_TRANSITION_*`。
  - 第 2–5 步、开场 / 收尾轻语（`SIMPLE_SIT_VOICE_OPENING` / `SIMPLE_SIT_VOICE_CLOSING`）、T135-K3 收尾「记一句给阿寅」入口、T138-K1 首次练习收尾提示均未改。
- 新增三语切片 `src/locales/slices/fix-simple-sit-step1-entry-copy.json`：
  - EN：`Now, simply be here.` / `Take a moment to arrive, just as you are, and let this quiet time begin.`
  - ZH：`现在，只是在这里。` / `慢慢安顿下来，就这样来到当下，让这段安静的时光开始。`
  - JA：`さあ、ただここにいましょう。` / `このひとときをゆっくりと落ち着かせて、そのまま今ここにいましょう。`
- 未改冻结 `en.json` / `zh.json` / `ja.json`，未提交生成文件 `localeSliceModules.js`，未改 `ISSUE_LEDGER.md`。

## 接线说明

本刀只在 `SimpleSitUI` 内提供入口区分。当前各入口（右栏、共享单例等）调用 `open()` 时不传 `afterBreathing`，因此默认显示直接进入开场语，正好修正 T64b 所见问题。将来若有「呼吸练习结束后衔接五步静坐」的入口，需要该入口显式传 `open({ afterBreathing: true })`；本刀按 0 冲突边界未改任何调用方（`homeLayoutV2RightWire.js`、`sharedSimpleSitUI.js` 等）。

## 测试

- `src/ui/SimpleSitUI.test.js` 新增 5 个用例：默认 `open()` 三语显示直接进入开场语且不含 “breathing is done” / 「呼吸の時間」/「呼吸结束」；`open({ afterBreathing: true })` 三语沿用原文案；先 `afterBreathing: true` 再 `close()` 再默认 `open()` 回到直接进入（含未关闭直接重开、显式 `false`）；构造参数回退与单次覆盖；直接进入时第 2–5 步与开场轻语不变。既有断言未改动。

未标已验，待人工确认。
