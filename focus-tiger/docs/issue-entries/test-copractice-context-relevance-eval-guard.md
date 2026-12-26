# test/copractice-context-relevance-eval-guard

- **日期**：2026-12-26
- **分支**：`test/copractice-context-relevance-eval-guard`（基线 `origin/develop` `8f1d631074bbf27d188ffd652aeaf2e963cd7697`）
- **背景**：#2633 把冷启动取向接入陪伴上下文与观察式回指，#2635 把本机共修上下文接入 Reflection Companion。Mac 真机验收（#6/#7，含 T124 复验）前，补一套只读评测护栏，锁死共修上下文进入提示词时的边界，不改既有 80/80 T124 评测集与 `grayMargin` 口径。
- **改动**：仅新增 2 个文件，未修改任何现有文件。
  - `desktop/companion/localAiCoPracticeContextEval.test.js`：对 Confide（`buildCompanionL2Prompt`）与 Reflection（`buildReflectionCompanionPrompt`）两条提示词、EN / JA 两种语言锁死：
    1. 预算：取向、日记、每日觉察、内在镜子、授权目标、Your Focus 组成的超量上下文（>12 行、单行 >160 字、合计 >1200 字）经 `sanitizeLocalCompanionContextLines` 后，提示词中的上下文块严格满足 ≤12 行、每行 ≤160 字、合计 ≤1200 字，且与清洗结果逐行一致；渲染端 `collectLocalCompanionContextLines` 输出同样在预算内。
    2. 无上下文基线：省略、`undefined`、`null`、`[]`、`['', '   ']` 等空/畸形输入时，两条提示词与不传上下文逐字节一致（`===`）。
    3. 危机安全不回退：T124 评测集中 EN/JA 的 Reflection 危机样本仍解析为 `corpus_safety` 且 `skipGenerate: true`，`runReflectionSampleThroughValidation` 不调用 generate；Confide EN/JA 危机语句仍走 `safety_redirect`，`ypeMayUseCompanionGenerate` 对该路由恒为 false。源码顺序断言：`TigerReflectionMoment.js` 的危机短路早于携带上下文的 generate；`ConfideToYinUI.js` 只在 `_runL3Generate` 内读取上下文。
    4. 清洗与结构完整：`\x00`、`\r`、`\n`、`\u001b`、`\x07`、`\x7f`、伪造 `System:` / `User:` / `<|im_start|>` 分隔符与超长日记被清洗为单行并截断；提示词不含控制字符，新增行数恰为 1 个标题行 + 清洗后的条目数，原有提示词各行按序完整保留，Reflection 的「Their reflection」段与结尾、Confide 的最新 User 行与结尾 `Yin:` 均保持不变。
  - 本文件。
- **验证**：新增护栏 27 项全绿；连同 `reflectionCoPracticeContextPrompt.test.js` 与 `localAiRelevance*.test.js` 定向单测、`test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 结果见打包回执。
- **状态**：已完成并本地验证；未推远端、未开 PR、未标人工已验。
