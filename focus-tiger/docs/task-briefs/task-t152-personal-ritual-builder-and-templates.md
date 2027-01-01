# T152 · 个人仪式编排器（Personal Ritual Builder · 5 套 `My ××` 模板） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 3 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t152-personal-ritual-builder-and-templates.md`
> **关联 Epic**：`待核对（自定义仪式线）`

---

## 1. 目标

升级自定义仪式为完整个人仪式编排器，新增 `grounding`/`reflection` 环节、5 套开箱 `My ××` 模板与直链分享。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `1256d5eba`（2026-12-29）：feat(custom-ritual): T152-K2 personal ritual builder UI, 5 templates, direct link, and reflection clarity bridge (#2904)
- `5802dffb3`（2026-12-29）：feat(T152-K1b): show grounding and reflection steps on shared practice page (#2878)
- `b2b1da003`（2026-12-29）：feat(custom-ritual): T152-K1 add grounding and reflection step blocks (#2877)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t152-k1-custom-ritual-grounding-reflection.md`
- `focus-tiger/docs/issue-entries/feat-t152-k1b-share-page-grounding-reflection.md`
- `focus-tiger/docs/issue-entries/feat-t152-k2-personal-ritual-builder-ui.md`
- `focus-tiger/src/core/customRitual/customRitualFileIoAndSort.js`
- `focus-tiger/src/core/customRitual/customRitualGroundingReflectionT152K1.test.js`
- `focus-tiger/src/core/customRitual/customRitualPlayback.js`
- `focus-tiger/src/core/customRitual/customRitualPlaybackController.js`
- `focus-tiger/src/core/customRitual/customRitualPlaybackHud.js`
- `focus-tiger/src/core/customRitual/customRitualPracticeCredit.js`
- `focus-tiger/src/core/customRitual/customRitualReflectionClarityBridge.js`
- `focus-tiger/src/core/customRitual/customRitualReflectionClarityBridge.test.js`
- `focus-tiger/src/core/customRitual/customRitualSchema.js`
- `focus-tiger/src/core/customRitual/customRitualSharePayload.js`
- `focus-tiger/src/core/customRitual/customRitualStarters.js`
- `focus-tiger/src/core/customRitual/customRitualsLibraryEditorLogic.js`
- `focus-tiger/src/locales/slices/personal-ritual-builder-ui.json`
- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`
- `focus-tiger/src/ui/customRitualsLibraryIdleSurface.js`
- `focus-tiger/src/ui/personalRitualBuilderT152K2.test.js`
- `marketing-site/share.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
