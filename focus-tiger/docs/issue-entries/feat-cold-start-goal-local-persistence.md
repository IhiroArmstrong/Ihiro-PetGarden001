---
ledger: 首包任务包 2B：需求取向轻量持久化；冷启动取向选择从 sessionStorage 升级为 localStorage 持久保存，读取时兼容旧 session 值（有 session 无 local 时迁入 local）
kind: progress
status: 待合入
updated: 2026-12-25
---

# 需求取向选择持久化到 localStorage（包 2B，2026-12-25，Asia/Shanghai）

分支 `feat/cold-start-goal-local-persistence`，基线 `origin/develop` @ `391963d6b77bb9d3ad96dbd0715185ed06db7dfe`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

冷启动取向卡 / Why Samatia 第 5 页写入的需求取向选择只存在 `sessionStorage` 键 `focus-tiger.cold-start-goal-choice.v1`。刷新或次日重新打开后选择丢失，后续「需求取向贯穿日常」（例如首页按取向预选）没有可读的持久取向。

## 改动

- `src/core/coldStartGoalGate.js`
  - `setColdStartGoalSessionChoice(sessionStorage, choice, localStorage?)`：继续镜像写 sessionStorage；传入 localStorage 时同时把选择持久写入 localStorage 同名键 `focus-tiger.cold-start-goal-choice.v1`（新增导出 `COLD_START_GOAL_CHOICE_LOCAL_KEY`）。无效选择仍被忽略，不覆盖已存选择。
  - `getColdStartGoalSessionChoice(sessionStorage, localStorage?)`：不传 localStorage 时保持旧的仅 session 读法；传入时：local 有有效值则以 local 为准（陈旧 session 值不覆盖）；local 无有效值而 session 有有效值时返回 session 值并迁入 local；legacy `focus` / `calm` 与损坏值按无效处理并清掉；任何 storage 异常都不抛出。
  - `COLD_START_GOAL_RESET_LOCAL_KEYS` 加入该键，使 `day1-flower-card` 场景重置同时清掉持久选择（否则下次读取会把选择迁回）。
- `src/ui/ColdStartGoalCardUI.js`、`src/ui/WhySamatiaDeckUI.js`：写入选择时把各自的 `this._storage`（localStorage）作为第三个参数传入。
- `src/core/coldStartSteppedHintsState.js`：`readOrientationDirection(sessionStorage, localStorage?)` 传入 localStorage 时走上面的持久读取 + 迁移逻辑；不传时保持旧读法。
- `src/ui/coldStartSteppedHintsController.js`：读取取向时同时传入 sessionStorage 与 localStorage，使逐步轻提示在刷新 / 次日仍能拿到取向。
- `src/core/localStateKeys.js`：`focus-tiger.cold-start-goal-choice.v1` 登记进 `FOCUS_TIGER_LOCAL_STORAGE_KEYS`，一键清空 / DEV 重置会清掉持久选择。该键仍保留在 `DEV_RESET_SESSION_KEYS`（清 session 镜像）和字面量例外表（例外表 shrink-only 且测试锁定 12 条，未改）。
- `src/core/localStateKeys.test.js`：模块 key 清单补上 `COLD_START_GOAL_CHOICE_LOCAL_KEY`（白名单孤儿检查要求）。
- `src/core/practiceBackup/localBackupStorageRegistry.js`：该键归入 `LOCAL_BACKUP_RESET_ONLY_KEYS`（不导出）。理由：与同组冷启动门闩键（seen / options-seen / stepped-hints）一致，属于本机引导状态，不是练习记录。
- `docs/SHARED_RESOURCES.md`：补一行该键说明。
- `src/core/coldStartGoalGate.test.js`：新增 7 项持久化定向测试。

## 范围说明

- 首页默认时长 / 氛围按取向预选本轮未做：目前没有任何首页代码读取取向选择；要做预选需要在首页布局接线处（`src/ui/homeLayoutV2.js` 及其时长 / 氛围相关子模块）读取持久取向并映射默认值，且 `OnboardingHintsUI.js` 在待推包中。本轮只做持久化读写。
- 未改 `ConfideToYinUI.js`、`customRitualShareReceive.js`、locale 文件、`marketing-site/` 等禁改文件。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/core/coldStartGoalGate.js` | 修改 |
| `focus-tiger/src/core/coldStartGoalGate.test.js` | 修改 |
| `focus-tiger/src/core/coldStartSteppedHintsState.js` | 修改 |
| `focus-tiger/src/ui/coldStartSteppedHintsController.js` | 修改 |
| `focus-tiger/src/ui/ColdStartGoalCardUI.js` | 修改 |
| `focus-tiger/src/ui/WhySamatiaDeckUI.js` | 修改 |
| `focus-tiger/src/core/localStateKeys.js` | 修改 |
| `focus-tiger/src/core/localStateKeys.test.js` | 修改 |
| `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js` | 修改 |
| `focus-tiger/docs/SHARED_RESOURCES.md` | 修改 |
| `focus-tiger/docs/issue-entries/feat-cold-start-goal-local-persistence.md` | 新增 |
