# test/core-practice-aggregate-badge-imprint-and-paper-edge-guard — 练习聚合 / 勋章 / 配置签名 / 印记 / 练习小报核心模块边界审计与补测

- 基线：`origin/develop` `7d81d0aeb6006ea23e92a90df49ddc3274d0719d`
- 执行：Fixie-修复丙（Grokie 派单）
- 状态：代码 + 离线单测已完成，已打 bundle 待 Grokie 汇总；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、任何既有测试文件、任何 locale 文件、`/workspace/next-batch-bundles/` 中已有 bundle 占用的文件。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/practiceAggregate.js` | 稳健。null / 抛错 / 损坏 storage 回全 0；NaN、负数、非数字字符串经 `Math.max(0, Number(x) || 0)` 归零；badge summary 对缺失 / 空串 / 非有限的 eligible 回退 lifetime，合法 0 保持 0；阈值对非正 / 非法值放行。观察项（未改）：注入的 lotus 替身若返回 `Infinity` 会透传为 `Infinity`，但真实 `LotusPondStore` 读取时已过滤非有限值，生产路径不可达。无真实 P2。 |
| `src/core/practiceBadgeAward.js` | 稳健。负数 / NaN 归零；`min/max` 缺失或负数回 0 并保证 max ≥ min；`mergeCatalogBadgeAwards` 将 target 钳到目录长度，只增不减，非法 prev 经 normalize 视为空。观察项（未改）：`computePracticeScore(null)` 会抛错，但所有调用方都传对象。无真实 P2。 |
| `src/core/practiceConfigSignature.js` | 稳健。null / undefined 归官方默认模板；custom 指纹按固定字段顺序拼装，与对象键顺序无关；原型键字符串按普通数据处理。观察项（未改）：`practiceConfigSignatureBannedTimeWords` 的 `\b` 对中文 / 日文词不生效（`晚间`、`朝の` 返回 false），但该函数当前在仓库内无调用方，不构成用户可见问题。无真实 P2。 |
| `src/core/practiceImprint.js` | **真实 P2，已修**（见下）。其余稳健：损坏 JSON / 非对象 / 抛错 storage 读为空态；原型键 id 被目录白名单过滤；配额写满或静默 no-op 时由 `unsavedPracticeImprint` 在本会话内保留已颁发 / 已揭示状态，不重复颁发；清除失败不让旧态复活；阈值边界、单调不撤销、未知 id 揭示均正确。 |
| `src/core/practicePaperCheckInRhythm.js` | 稳健。非法 today 回 `[]` / null；跨年、闰日窗口正确；非数组、非 end 阶段、无标签行忽略；同日多次取最新 ts，同 ts 后者胜；未知 / 原型标签回 tired 文案键。观察项（未改）：形如 `2026-02-31` 的“假日期”能通过格式正则并被 Date 归一到 3 月，但 todayKey 由 `localDayKey` 生成，不会出现这种值。无真实 P2。 |
| `src/core/practicePaperFacts.js` | 稳健。日期差跨年 / 闰日 / 反向正确；句子对 null / 空 / 非法条目 / 非法 today 回第 1 句，重复日期去重；Sit & Breath 对空 / 畸形日志回零，超大分钟钳到 90、负数钳到 1、非有限丢弃、无 NaN；隐藏开关对缺失 / 抛错 / 配额 / 静默 storage 返回 false 不假装成功。观察项（未改）：`getPracticePaperSentence({})` 这类非可迭代对象会抛错，调用方传的是数组；`localCalendarDayDiff` 遇假日期最多走 40000 步（约 47ms）后返回，不会死循环。无真实 P2。 |

## P2：印记卡在持久化 `awardedAt` 损坏时显示「Since fall NaN」

- 现象（离线复现）：印记存储中某已颁发 tier 的 `awardedAt` 为不可解析字符串（如 `"not-a-date"`）时，`readPracticeImprintState` 原样保留该字符串，`resolvePracticeImprint().menuEntries[].awardedAt` 返回 `"not-a-date"`；`PracticeImprintCardUI` 用 `new Date(entry.awardedAt)` 得到 Invalid Date 后交给 `formatPracticeImprintSeasonPhrase`，卡片季节文案显示 `Since fall NaN` / `始于 NaN 年秋`。
- 根因：读取时只校验 `awardedAt` 值为字符串，不校验能否解析为日期；格式化函数也不防御 Invalid Date。
- 最小修法（仅改 `practiceImprint.js`）：
  1. 读取存储时丢弃 `Date.parse` 结果非有限的 `awardedAt`，UI 侧 `entry.awardedAt` 变为 null，沿用「缺失时取当前时间」的既有回退；
  2. `formatPracticeImprintSeasonPhrase` 对非 Date / Invalid Date / 缺失入参回退到当前日期，保证任何调用方都不会渲染 `NaN`。
- 回归：`src/core/practiceAggregateBadgeImprintPaperEdgeGuard.test.js` 中「corrupt awardedAt timestamps are dropped…」与「season phrase falls back to today…」。

## 新增离线单测

- `focus-tiger/src/core/practiceAggregateBadgeImprintPaperEdgeGuard.test.js`：44 例，覆盖 6 个模块；存储键只用导出常量 `PRACTICE_IMPRINT_STORAGE_KEY` / `PRACTICE_PAPER_HIDDEN_KEY`，无未注册 `focus-tiger.*.v1` 字面量；无 `.skip` / `.only`；兼容 Node 20 与 Node 24。

## 验证

- Node 24 与 Node 20.20.2：新测试 + 相关既有测试（`practiceAggregate*.test.js`、`practiceBadgeAward.test.js`、`practiceConfigSignature.test.js`、`practiceImprint.test.js`、`practicePaperCheckInRhythm.test.js`、`practicePaperFacts.test.js`）+ `localStateKeyLiteralScan.test.js` 均 114/114 通过。
- `npm run check:bundle-prepush`：见回报。

## 改动文件

- `focus-tiger/src/core/practiceImprint.js`
- `focus-tiger/src/core/practiceAggregateBadgeImprintPaperEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-core-practice-aggregate-badge-imprint-and-paper-edge-guard.md`
