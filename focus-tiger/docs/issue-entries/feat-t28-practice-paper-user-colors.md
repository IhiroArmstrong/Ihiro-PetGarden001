# feat/t28-practice-paper-user-colors

- **日期**：2026-12-26
- **分支**：`feat/t28-practice-paper-user-colors`（基线 `origin/develop` `b4436cb47fc6140dc0a3d65d119399b3074b06be`）
- **背景**：T28「观察纸用户自评色标」Brief 已点头（PO 2026-11-27）。V1 禁色只是 MVP；观察纸可以显示用户自己点的「顺 / 乱 / 倦」自评色标，但不是体检红绿灯。
- **改动**：
  - 新增 `src/core/practicePaperUserColors.js`：只读把 T65 近七日格子（`getPracticePaperCheckInRhythm`，只读 T52 `phase === 'end'`）的标签映射为温和色调：`ease`（顺）→ `warm-beige` 暖米 `#e8d3b0`；`restless`（乱）→ `misty-blue` 雾蓝 `#b9c6d3`；`tired`（倦）→ `pale-ochre` 浅赭 `#d9b98a`；没打卡、旧数据无三态 → `neutral` 中性空点。T65 空窗（近窗 0 条结束打卡）仍返回 null，整块不出现。不新增打分公式、账本或存储键。
  - `src/ui/GrowthJourneyDetailUI.js`：在 `practice-paper-check-in-rhythm` 每个格子里加一个 8px 只读色点（`data-testid=practice-paper-check-in-dot`，`data-tone`），原有文字标签保留在色点下方，颜色不是唯一信息；空日显示透明底 + 柔和描边的中性空点。未新增文案 key。
  - `docs/PRACTICE_PAPER.md`：更新页首旧 V1 禁色句（写明 T28 已点头与映射），T65 禁止行改为「红黄绿告警色」，去掉「T28 健康色（搁置）」，新增「用户自评色点（T28）」小节。
  - 新增定向单测 `src/core/practicePaperUserColors.test.js`。
  - 未改基础三语字典、`localeSliceModules.js`、`growth-state.json`、`ISSUE_LEDGER.md` 及任务禁用文件。
- **验证**：定向单测 `practicePaperUserColors.test.js`、`practicePaperCheckInRhythm.test.js`、`practicePaperFacts.test.js`、`growthJourneyDetailRhythm.test.js`、`practiceAggregateBadgeImprintPaperEdgeGuard.test.js` 共 90/90 通过；其余门禁见打包记录。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。Brief 变体「375 详情卡仍可滚、可关」为手测项，待人工验收。
