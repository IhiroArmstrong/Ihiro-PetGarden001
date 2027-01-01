# T117 · 系统维护公告发布链路（System Maintenance Publish） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-09` – `2026-12-15`，共 3 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t117-system-maint-publish.md`
> **关联 Epic**：`待核对（通知线）`

---

## 1. 目标

建立系统维护/运营通知的发布接口与端侧接收展示链路，承接 T116 维护公告 Brief。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `c3b759e1c`（2026-12-15）：docs: Epic pulse 2026-12-15 — feature list, T112–T117, Phase 2 status
- `ca5637e40`（2026-12-09）：Merge pull request #2031 from IhiroArmstrong/feature/t117-system-maint-publish
- `0623aa7e9`（2026-12-09）：feat(T117): SYSTEM-MAINT secret publish API and inbox sync

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/cloud/.env.example`
- `focus-tiger/cloud/package.json`
- `focus-tiger/cloud/src/index.ts`
- `focus-tiger/cloud/src/lib/systemMaintKv.test.ts`
- `focus-tiger/cloud/src/lib/systemMaintKv.ts`
- `focus-tiger/cloud/src/lib/systemMaintPublishSecret.ts`
- `focus-tiger/cloud/src/routes/getSystemMaintLatest.ts`
- `focus-tiger/cloud/src/routes/publishSystemMaint.test.ts`
- `focus-tiger/cloud/src/routes/publishSystemMaint.ts`
- `focus-tiger/cloud/src/types.ts`
- `focus-tiger/docs/EPIC_COVERAGE_AUDIT.md`
- `focus-tiger/docs/GLOSSARY.md`
- `focus-tiger/docs/GLOSSARY_CHANGELOG.md`
- `focus-tiger/docs/HOME_LAYOUT.md`
- `focus-tiger/docs/SCHEDULING_CHANGELOG.md`
- `focus-tiger/docs/SCHEDULING_GLOSSARY.md`
- `focus-tiger/docs/issue-entries/docs-epic-pulse-2026-12-15.md`
- `focus-tiger/docs/planning/complete-feature-list-2026-12-15.md`
- `focus-tiger/docs/planning/task-lines-issue-map.md`
- `focus-tiger/docs/queue-governance-readme.md`

### 既有仓库配套记录
- `focus-tiger/docs/task-entries/t117-system-maint-publish.md`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
