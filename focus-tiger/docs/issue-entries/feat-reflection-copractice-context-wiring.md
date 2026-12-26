# feat/reflection-copractice-context-wiring

- **日期**：2026-12-26
- **分支**：`feat/reflection-copractice-context-wiring`（基线 `origin/develop` `673a1688e62e7e06a575a2f1cf3f0a0ab63181bb`）
- **背景**：人机共修断口 B。Confide 本地陪伴已把本机共修上下文（日记、每日觉察、内在镜子、授权目标、Your Focus，以及 #2633 接入的冷启动取向）送进提示词；#811 Reflection Companion 的生成提示词此前只有本次三问答案，没有这些本机记录。
- **改动**：
  - `src/ui/TigerReflectionMoment.js`：新增只读 `readReflectionCoPracticeContextLines(storage)`，复用 `collectLocalCompanionContextLines`（不改 `localCompanionContext.js`）。存储抛错、缺失或返回非数组时降级为 `[]`，不影响 Reflection。用户主动邀请 Reflection Companion 且真正调用 `generate` 时，在 `purpose: reflection_companion` 载荷里附带 `localCompanionContext`。危机句、未付费、非 en/ja、无桥、模型未就绪等原有提前返回路径不变，仍不调用 `generate`。
  - 桥接：`desktop/preload.js` 的 `generate(payload)` 与 `desktop/companion/l1Ipc.js` 的 `desktop:companion-generate` 原样透传 payload 对象，无需改动；免费前 3 次试用与付费判定在 IPC 层按发送方 localStorage 决定，不读该字段。
  - `desktop/companion/l1Runtime.js`：`reflection_companion` 分支把 `payload.localCompanionContext` 传给 `buildReflectionCompanionPrompt`。
  - `desktop/companion/l2Persona.js`：`buildReflectionCompanionPrompt` 新增可选 `localCompanionContext`，用桌面侧 `sanitizeLocalCompanionContextLines` 清洗并限长（最多 12 行、每行 160 字、合计 1200 字，去控制字符），非空时在「Their reflection」之前插入一段背景块；省略、null、空数组或畸形输入时不插入，提示词与改动前逐字一致。
  - 未改 `localCompanionContext.js`、`ConfideToYinUI.js`、`companionEntitlement.js`、`OnboardingHintsUI.js`、`localeSliceModules.js`、基础三语字典与 `ISSUE_LEDGER.md`；未新增 `generate()` 调用点，未新增文案 key。
- **验证**：
  - 定向单测：新增 `src/ui/reflectionCoPracticeContextWiring.test.js`（9 项）与 `desktop/companion/reflectionCoPracticeContextPrompt.test.js`（8 项）；连同 `TigerReflectionMoment.test.js`、`reflectionCompanionInviteStartModel.test.js`、`reflectionLocalModelColdStartHint.test.js`、`reflectionFreeLocalAiTrialNotice.test.js`、`reflectionCompanionShipping.test.js`、`confide/localCompanionContext.test.js`、`l2PersonaEdgeGuard.test.js`、`promptFamilyForModelPath.test.js`、`localCompanionContextSanitize.test.js`、`l2MedicationDosageBoundary.test.js`、`companionMainEntitlementGateFreeTrial.test.js`、`l1IpcChannelEdge.test.js` 共 183 项全绿。
  - `test:smoke` / `docs:check` / `rules:doc-check` / `queue:check` 与 `bundle:pack` 门禁见打包回执。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
