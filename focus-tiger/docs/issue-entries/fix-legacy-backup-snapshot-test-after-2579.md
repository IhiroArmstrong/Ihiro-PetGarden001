---
ledger: 修复基线单测 coldStartGoalLegacyBackupHelpEntry.test.js：#2579 把现网 D1–D4 二级菜单升级为流程版后，原「快照等于现网定义」断言失败；改为正向锁定 ac8afe6c8 冻结备份快照自身结构与不可变性
kind: progress
status: 待合入
updated: 2026-12-25
---

# 修复原版取向卡备份快照单测（2026-12-25，Asia/Shanghai）

分支 `fix/legacy-backup-snapshot-test-after-2579`，基线 `origin/develop` @ `39190f77a`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

`focus-tiger/src/ui/coldStartGoalLegacyBackupHelpEntry.test.js` 的用例「snapshot equals the ac8afe6c8 production definitions at backup time」把备份快照 `getLegacyBackupSecondaryMenu` 与现网 `getColdStartGoalSecondaryMenu` 逐项比较。#2579 已把现网 D1–D4 二级菜单换成流程版（例如 D1 首项变为 `d1-full-sit`），备份快照仍是 `ac8afe6c8` 原版功能点菜单（D1 首项 `d1-direct-sit`），因此该用例在 `39190f77a` 上基线失败（19/20）。备份本身没有被改坏。

## 修改

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/coldStartGoalLegacyBackupHelpEntry.test.js` | 修改 | 上述用例改为「frozen ac8afe6c8 backup snapshot locks its own primary choices, D1–D5 menus and immutability」，用写死的 `ac8afe6c8` 结构做正向断言 |
| `focus-tiger/docs/issue-entries/fix-legacy-backup-snapshot-test-after-2579.md` | 新增 | 本记录 |

未改任何产品代码。

新断言锁定：

- 基线标记 `COLD_START_LEGACY_BACKUP_BASE_SHA === 'ac8afe6c8'`，一级选项顺序 `study-work, breath, mindfulness, confide, browse`。
- 一级选项在桌面 / Web、D5 未解锁 / 已解锁四种组合下的精确列表（Web 隐藏 D4 `confide`；D5 `growth-journey` 仅在达到门槛后出现）。
- D1–D5 冻结二级菜单：方向键集合、布局（D1 与 D4 为 `primary-plus-secondary`，D2 / D3 / D5 为 `equal`）、标题键、每项的 id、文案键、主按钮标记、Electron-only 标记与原动作描述。
- 桌面与 Web 过滤：Web 隐藏 D1 第 4 项 `d1-desktop-shortcuts` 与整个 D4；`browse`、未知方向返回 null。
- 不可变性：菜单表、各菜单、各项及其 action 均为 `Object.isFrozen`；向冻结数组 push、改写 layout 会抛 `TypeError`。
- 独立性：快照模块没有任何 import，不引用 `coldStartGoalGate.js` / `d5JourneyMenuSsot.js`；快照菜单对象与现网菜单对象不是同一引用。因此现网后续升级（如 #2579）不会改变冻结备份。

没有删除测试用例，没有 `t.skip`，断言数量增加。

## 测试与门禁

见提交时的定向单测与 `check:bundle-prepush` 结果（回报中记录）。
