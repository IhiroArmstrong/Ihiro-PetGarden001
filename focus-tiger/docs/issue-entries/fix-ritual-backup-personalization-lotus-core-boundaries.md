---
ledger: Wave 11-Z 仪式/备份/个性化/莲池 8 核心文件运行时边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/ritual-backup-personalization-lotus-core-boundaries

## 本支

- `stableBreathCompanionPrefs.js` · `readStoredCompanionModePreference`（P1）：`CompanionModePicker.writeStoredMode` 持久化的是原始模式字符串（如 `stepAway`），而读取端直接 `JSON.parse(raw)`，对原始字符串抛 `SyntaxError` 后落入 catch 一律回落 `stay`。结果：用户保存的 Companion 偏好被忽略，`resolveHighlightCompanionMode` 在无稳定维度时恒为 `stay`；用户再次选择自己已保存的 `stepAway` / `acrossTools` 会被 `noteCompanionModeManualPick` 误判为「偏离高亮」而记为 qualifying vote，干扰稳定 Companion 维度的投票晋升。修复：`JSON.parse` 前先用 `isValidCompanionMode(raw)` 接受原始字符串；旧 JSON 对象形态 `{"mode":...}` 与非法值回落行为不变。
- 回归：`src/core/stableBreathCompanionPrefs.boundaries.test.js`（4 条，修前 2 红 → 修后全绿）。

## 体检结论（其余 7 个白名单文件）

- `RitualFlow.js`：纯状态机，`isRitualId` 用 `hasOwnProperty`，无 timer/listener；未见明确 P0/P1。
- `growthMetricsRegistry.js`：静态注册表 + CI schema 校验；未见明确 P0/P1。
- `practiceBackup/localBackupStorageRegistry.js`：静态清单 + CI 审计辅助；未见明确 P0/P1。
- `memorialSealDirectory.js`：目录常量 + 查找；未见明确 P0/P1。
- `yinPersonalizationEngine.js`：存储读写有 try/catch，rankHint 过滤非有限值；未见明确 P0/P1。
- `lotusPondMath.js`：非有限值、负值、超上限均有兜底；未见明确 P0/P1。
- `sessionPresenceSummary.js`：存储访问均在 try/catch 内（含默认参数 `resolveStorage`）；未见明确 P0/P1。

## 仍须

- 未标已验；待人工/QA 复核 Companion 偏好再次选择时的投票计数。
- ISSUE_LEDGER 已有行不改写。
