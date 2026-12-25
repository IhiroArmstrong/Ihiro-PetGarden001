# fix: PR #2589 合并 develop 后 test:pr-smoke 失败（循环依赖 TDZ + restless 兜底）

- **日期**：2026-12-25
- **分支**：`fix/2589-smoke-followup`（基于 PR #2589 head `b02a2ce3966aaa55094c832be27c016abbdb8077`）
- **范围**：`feat/co-practice-non-gen-closed-loop` 合入含 #2588 的 develop 后，`test:pr-smoke` 的真实失败修复。

## 根因与修复

1. **循环依赖 TDZ**：本包让 `adaptiveNextPractice.js` 静态引入 `growthState/growthStateV1.js`。`FocusSession.js` 早已引入 `adaptiveNextPractice.js`（`consumeAdaptiveNextSitMinutes`），于是形成
   `inviteOutcomeStore → InterventionOrchestrator → FocusSession → adaptiveNextPractice → growthStateV1 → yinAdaptationStore → coPracticeSessionJoinLedger → inviteOutcomeStore`。
   `coPracticeSessionJoinLedger.js` 在模块顶层用 `INVITE_OUTCOME_KINDS` 构造 `B_JOIN_KINDS`，此时 `inviteOutcomeStore` 尚未完成求值，抛 `ReferenceError: Cannot access 'INVITE_OUTCOME_KINDS' before initialization`，连带多个测试文件加载失败（含 `collectionContractDurationRestoreEdgeGuard` 里的 CoPracticeContractPanelUI / FocusDurationPickerUI edge guards）。
   - 修复：`B_JOIN_KINDS` 改为首次调用时惰性构造（`getBJoinKinds()`），取值与原来完全一致。
   - 为什么不直接拆环：把 `readAdaptiveCoPracticeContext` 拆到独立模块可以拆掉这条环，但 `relativeImportCycleCount` 会从锁定基线 12 降到 11，而 `scripts/b1-architecture-gate.test.js` 要求与基线严格相等；功能 PR 又禁止改 `docs/audit/b1-architecture-gate-baseline.json`。因此保留静态依赖图，只消除 TDZ。
2. **restless 无信号兜底**：本包在 `selectAdaptiveNextPractice` 的 restless 分支末尾加了无条件 `ground` 兜底。当没有 restless 信号、且 `catalog.sameDurationMinutes` 无效（如 0）时，原来返回 `null`，现在返回 `ground`，违反 `ritualArrivalIdleAdaptiveEdgeGuard.test.js` 既有断言。
   - 修复：去掉这个无条件兜底，恢复「无有效同时长分钟数则返回 null」。有信号时（begin/steady、重复 restless、接地类目标、低帮助感）仍按原逻辑选 `ground`。
3. **CoPracticeContractPanelUI / FocusDurationPickerUI edge guards**：失败堆栈均为上述 TDZ，不是独立回归；TDZ 消除后通过。

未删断言、未 `t.skip`、未放宽既有守卫。
