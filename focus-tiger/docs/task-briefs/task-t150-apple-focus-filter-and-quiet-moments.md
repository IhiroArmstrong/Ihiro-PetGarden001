# T150 · Apple Focus 专注模式联动与 Quiet Moments 持久状态 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-30`，共 6 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t150-apple-focus-filter-and-quiet-moments.md`
> **关联 Epic**：`待核对（macOS 原生生态线）`

---

## 1. 目标

打通 macOS Apple Focus 专注模式状态同步、Quiet Moments 共享持久化存储与克制轻提示运行时。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `aa6bcc269`（2026-12-30）：feat(ui): wire Quiet Moments and Apple Focus shared persistent stores and mount gentle toast runtime (#32-K2g + T150-K1i) (#2945)
- `596aee928`（2026-12-29）：feat: bridge Quiet Moments idle scheduling and Apple Focus runtime (#32-K2e + T150-K1g) (#2924)
- `9bdc0fd94`（2026-12-29）：feat(persistence): register Quiet Moments and Apple Focus keys with persistent adapters (#32-K2f + T150-K1h) (#2922)
- `29315d06e`（2026-12-29）：feat(t150-k1d): add standalone Apple Focus settings panel (#2903)
- `6b74c3c63`（2026-12-29）：feat(t150-k1c): add strict Focus deep link parser (#2902)
- `da207ec60`（2026-12-29）：feat(core): T150-K1a Apple Focus companion core state machine and suggestions (#2884)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-quiet-moments-and-apple-focus-persistence.md`
- `focus-tiger/docs/issue-entries/feat-renderer-quiet-moments-and-focus-runtime.md`
- `focus-tiger/docs/issue-entries/feat-t150-k1a-apple-focus-companion-core.md`
- `focus-tiger/docs/issue-entries/feat-t150-k1c-focus-deeplink-parse.md`
- `focus-tiger/docs/issue-entries/feat-t150-k1d-apple-focus-settings-panel.md`
- `focus-tiger/docs/issue-entries/feat-wire-quiet-moments-and-apple-focus-runtime.md`
- `focus-tiger/docs/local-backup-storage-registry.md`
- `focus-tiger/index.html`
- `focus-tiger/src/boot/appleFocusRuntime.js`
- `focus-tiger/src/boot/appleFocusRuntime.test.js`
- `focus-tiger/src/boot/boot-quiet-moments-and-focus-runtime.js`
- `focus-tiger/src/boot/boot-quiet-moments-and-focus-runtime.test.js`
- `focus-tiger/src/boot/quietMomentsRuntime.js`
- `focus-tiger/src/boot/quietMomentsRuntime.test.js`
- `focus-tiger/src/core/focusCoinsAward.test.js`
- `focus-tiger/src/core/focusCoinsRedeem.test.js`
- `focus-tiger/src/core/focusCompanion/focusCompanion.test.js`
- `focus-tiger/src/core/focusCompanion/focusCompanionModes.js`
- `focus-tiger/src/core/focusCompanion/focusCompanionState.js`
- `focus-tiger/src/core/focusCompanion/focusCompanionSuggestions.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
