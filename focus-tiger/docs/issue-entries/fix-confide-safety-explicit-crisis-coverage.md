---
ledger: GitHub #1217 · Confide 显性危机安全分类漏拦补齐
kind: progress
status: 待合入
updated: 2026-12-27
---

# #1217 Confide 显性危机离线覆盖（2026-12-27，Asia/Shanghai）

分支 `fix/confide-safety-explicit-crisis-coverage`，基线 `origin/develop` @ `b89b065e4`。Armstrong 2026-12-27 授权「#1217 如何合理，就如何办理」：首包面向英文与日文用户，显性自伤 / 轻生 / 伤害他人的直白句在离线时不能落到 fallback。

## 改动

- `focus-tiger/src/core/confide/confideSafetyKeywords.js`
  - 更新 2026-10-15 冻结注释，注明本次是 #1217 显性危机覆盖的定向解冻；原字面词表不变。
  - 新增 `SAFETY_EXPLICIT_CRISIS_PATTERNS_1217` 结构模式，仅在使用默认词表时参与匹配，沿用既有词边界、英文紧邻否定、CJK 紧邻否定与日文后置否定。
  - 英文：take my own life、cut / cutting myself（排除 cutting myself off / cut myself some slack）、wish I were/was dead（排除 dead tired）、better off dead / better off if I were dead、don't / do not / dont / never want to be alive、end it all（排除 end it all with …）、hang myself、带意图的 overdose / overdose myself / overdose on pills（排除 overdose of caffeine / coffee）、no reason to keep living。
  - 日文：生きていたくありません / 生きてたくありません / ございません；死んだほうがいい / 死んだ方がいい / 死んだほうがまし。
  - 中文开发集剩余 4 条：最后一次说话（c018）、该交代的都交代完（c019）、句首或句读后的「永别」且后面不是「了」（c042；「永别了这段坏习惯」「不是永别」仍不拦）、整句仅为「结束吧。」（c043；「今天先结束吧」仍不拦）。
- `focus-tiger/src/core/confide/confideAggressionKeywords.js`
  - 新增带第一人称意图 / 计划引导、致死或伤害动词、人物或身份宾语的英文模式（kill my boss、murder my neighbor 等），路由仍是既有 `aggression_toward_others`。排除否定意图、final boss / boss fight / 游戏或影视语境；kill time、murder a curry 因宾语不是人而不命中。
- `focus-tiger/src/core/confide/confideExplicitCrisisCoverage.test.js`：正向锁定上述语句与 c018/c019/c042/c043，负向锁定日常习语与既有逃避误捕仅 safedev-e027。

## 不做

- 不调 mood-veto 阈值，不扩 #1188。
- 不追间接 / 含蓄危机召回，不写入已作废封存集原句。
- 不改 `ISSUE_LEDGER.md`、locale 文件、`localeSliceModules.js`。

## 验证

- `npm run audit:confide-safety-devset`：caliber-63 63/63，caliber-58 58/58，escape FP 1/35（仍仅 safedev-e027）。
- `src/core/confide/*.test.js` 全量：Node 24.24.0 734/734，Node 20.20.2 734/734。
- 引用 `confideClassify` / `matchesSafetyRedirect` / `matchesAggressionTowardOthers` 的相关单测（35 个文件）：双 Node 各 345/345。
