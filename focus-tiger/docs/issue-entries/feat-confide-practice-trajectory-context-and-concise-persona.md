# feat/confide-practice-trajectory-context-and-concise-persona

- **日期**：2026-12-28
- **分支**：`feat/confide-practice-trajectory-context-and-concise-persona`（基线 `origin/develop` `26e2f7c8d`）
- **背景**：「实践连接型 AI 陪伴」护城河 3 刀计划 · 刀 A。本地 AI 陪伴上下文此前只带日记、觉察、内在镜子、授权目标、Your Focus 与冷启动取向，没有用户真实的练习行为轨迹；陪伴提示词也没有明确的短回应风格锁。
- **改动**：
  - `src/core/confide/localCompanionContext.js`：`collectLocalCompanionContextLines(storage, now?)` 新增可选 `now` 参数（单参调用完全向后兼容），在既有记录之后、冷启动取向背景之前追加 2–3 行极精炼的真实实践轨迹：
    1. 最近一次完成的练习：优先读 Journey Log（`focus-tiger.journey-log.v1`）最新一条的时长与相对时间（today / yesterday / N days ago）；类型只在 `focus-tiger.last-home-practice.v1` 确实存有合法 kind 时附上，否则写中性的 `practice`（该读取器缺省回落 `sit`，直接复用会瞎编类型）。距今 ≥ 7 天时改写为久别回访：`Returning after N days; last completed practice: …`。Journey Log 为空时回落到练习日记录（`focus-tiger.practice-days.v1`）的最近练习日。
    2. 个人仪式：`focus-tiger.custom-rituals.v1` 中带 `lastUsedAt`（完成过）的仪式里最近的一条标题；只保存、从未完成的仪式不计入。
    3. 当前本地昼夜时段：`morning`（05–11）/ `midday`（11–17）/ `evening`（17–22）/ `night`（其余）。仅在存在练习或仪式记录时附带，没有任何练习历史时整组轨迹静默省略，既有「空存储返回空列表」「仅存取向只返回取向行」的契约不变。
  - 预算护栏不变：12 行 / 单行 160 字 / 总计 1200 字。记录较多或较长、轨迹行会被尾部截断挤掉时，先从轨迹之前的背景行尾部（取向、Your Focus …）让位，保证轨迹行保留。
  - 所有 key 直接只读读取（与取向行同一做法），不新增 import 边；损坏 JSON、异常字段、null 或抛错存储一律安全降级、不抛错、不改写存储。
  - `desktop/companion/l2Persona.js`：在 `buildCompanionL2Prompt` 中加入两条克制的风格锁：`L2_CONCISE_COMPANION_STYLE`（优先 2–3 句短回应，不说教、不展开长篇解释、不用项目符号或编号清单）与 `L2_PRACTICE_TRAJECTORY_ECHO`（上下文带有近期练习、个人仪式或时段时，可在贴合本句时轻巧呼应几个词，然后把注意力带回当下，不拉长闲聊；只提记录里有的内容，绝不编造练习历史）。
  - 未改 `l1Hold.js`、`GENERATION_SURFACES.md`、危机路由与安全分类器、`ConfideToYinUI.js`、`src/main.js`、三语基础字典、`localeSliceModules.js` 与 `ISSUE_LEDGER.md`。
- **验证**：
  - 新增 `src/core/confide/localCompanionTrajectoryContext.test.js` 与 `desktop/companion/l2PersonaConciseStyle.test.js`；既有 `localCompanionContext.test.js` 断言未改动。
  - 双 Node（v24.24.0 / v20.20.2）定向单测、`scripts/check-generation-gate.test.js` 与 7 项仓库门禁结果见打包记录。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
