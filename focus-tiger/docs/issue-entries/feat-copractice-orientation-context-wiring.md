# feat/copractice-orientation-context-wiring

- **日期**：2026-12-26
- **分支**：`feat/copractice-orientation-context-wiring`（基线 `origin/develop` `cf306c18bf68fe3beed563990be987676e9223c7`）
- **背景**：共修闭环静检发现断口 A——`#2606` 已持久化的需求取向（`focus-tiger.cold-start-goal-choice.v1`）没有进入本地 AI 陪伴上下文，也没有进入 60 秒起手式回顾卡读取的 `readAdaptiveCoPracticeContext` 路径；全新用户走完 60 秒起手式只能看到固定通用句。Armstrong 已拍板「本机数据直通共修闭环、用户体验第一」，断口 A 接通。
- **改动**：
  - `src/core/confide/localCompanionContext.js`：只读读取已保存取向；D1–D4（`study-work` / `breath` / `mindfulness` / `confide`）追加一行温和背景 `Orientation they chose at the start: …`，放在日记、觉察、内在镜子、授权目标与 Your Focus 之后，不覆盖授权目标；若某条授权目标文字已包含同一取向描述则不重复追加。`browse`、D5 `growth-journey`、空存储、损坏存储、读取抛错均不追加、不抛错，也不改写存储。直接读 key，不引入对 `coldStartGoalGate.js` 的新 import 边。
  - `src/core/adaptiveNextPractice.js`：`readAdaptiveCoPracticeContext` 返回 `orientation`（仅 D1–D4，否则 null）；`resolveAdaptiveObservationalBackRef` 在目标 > Your Focus > 近期觉察/变化 > 结束标签全部落空时，才用已有的 `ADAPTIVE_NEXT_BACKREF_FOCUS` 句式填入对应取向标签（`COLD_START_ORIENT_D1..D4_LABEL`，三语已存在）。因此 60 秒起手式回顾卡（`coldStartSixtySecondStarter.js` 调用同一 resolver，`endLabel` 为 null）无需改动即可显示贴合取向的观察式回指；已有目标 / Your Focus / 觉察 / 结束标签的结果完全不变。
  - 未改 `coldStartSixtySecondStarter.js`、`ConfideToYinUI.js`、`TigerReflectionMoment.js`、`OnboardingHintsUI.js`、`coldStartOpeningStageBootstrap.js`、`localeSliceModules.js`、基础三语字典与 `ISSUE_LEDGER.md`；未新增文案 key。
- **验证**：
  - 定向单测：`adaptiveNextPractice.test.js`、`confide/localCompanionContext.test.js`、`ui/coldStartSixtySecondStarter.test.js`、`coldStartGoalGate.test.js` 全绿；新增覆盖 D1–D4、`browse`、D5、空存储、损坏存储、读取抛错、与授权目标共存/去重、优先级不被取向覆盖，以及 60 秒回顾卡在仅存取向时显示取向标签。
  - `docs:check` / `rules:doc-check` / `queue:check` / `audit:b1-architecture-gate` / `check:test-weakening` 与 `bundle:pack` 门禁见打包记录。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。断口 B（Reflection 接线）待 `feat/reflection-free-local-ai-trial-ui` 合入后另开一刀。
