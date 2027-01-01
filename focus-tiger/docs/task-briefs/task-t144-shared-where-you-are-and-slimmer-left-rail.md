# T144 · 共享「Where you are」分区与更轻盈的左侧栏布局 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 1 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t144-shared-where-you-are-and-slimmer-left-rail.md`
> **关联 Epic**：`待核对（首页布局 v2）`

---

## 1. 目标

统一左侧「Where you are」各成长分区结构，收窄左侧栏以突出中央和纸禅室舞台，并修复滚动裁切。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `aa6ff1768`（2026-12-29）：feat(home): T144 shared Where you are sections and slimmer left rail (#2866)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t144-where-you-are-shared-sections.md`
- `focus-tiger/src/locales/slices/t144-where-you-are-shared-sections.json`
- `focus-tiger/src/ui/GrowthJourneyDetailUI.js`
- `focus-tiger/src/ui/growthJourneyDetailRhythm.test.js`
- `focus-tiger/src/ui/homeLayoutV2JourneyMenu.js`
- `focus-tiger/src/ui/homeV2LeftQuietReflectionMount.js`
- `focus-tiger/src/ui/homeV2WhereCardBottomClip.test.js`
- `focus-tiger/src/ui/t136K1bLeftRailQuietReflection.test.js`
- `focus-tiger/src/ui/t144WhereYouAreSharedSections.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
