# T129 · Thought Drop 物理释放动画（Let it go）与留句裁切修复 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 1 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t129-thought-drop-physical-release.md`
> **关联 Epic**：`Relates to #641（Thought Drop）`

---

## 1. 目标

在 Thought Drop 中落地「Let it go」直接物理释放交互体验，并修复留句卡片文本裁切问题。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `c4e8cf074`（2026-12-28）：feat(thought-drop): T129 direct physical release (Let it go) and T28 P2-1 Leave this line clipping fix (#2777)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t129-thought-drop-physical-release.md`
- `focus-tiger/src/locales/slices/t129-thought-drop-physical-release.json`
- `focus-tiger/src/ui/ConfideToYinUI.js`
- `focus-tiger/src/ui/thoughtDropPhysicalRelease.js`
- `focus-tiger/src/ui/thoughtDropPhysicalRelease.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
