# T154 · The Quiet Circle 实时同步共修、4 态陪伴与共同纪念 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-30`，共 8 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t154-the-quiet-circle-realtime-and-memorial.md`
> **关联 Epic**：`Relates to #629（Social & Circle）`

---

## 1. 目标

将共修圈全面升级为「The Quiet Circle」，落地实时同步共修、4 态安静在场、新人欢迎层与离线共同纪念分享。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `ba632c4c7`（2026-12-30）：feat(t154-k2h): wire Quiet Circle memorial sharing into My circle (#2949)
- `8ab39f73a`（2026-12-29）：feat(share): add Quiet Circle memorial offline share bridge (T154-K2g) (#2935)
- `6d0962a9a`（2026-12-29）：feat(t154-k2f): mount Quiet Circle overview in My circle panel (#2934)
- `dcae4fdc6`（2026-12-29）：feat(t154-k2e): add read-only Quiet Circle summary bridge for Growth (#2909)
- `69f70a658`（2026-12-29）：feat(t154-k2d): add The Quiet Circle overview card component (#2908)
- `04402cdba`（2026-12-29）：feat(t154-k2b): mount The Quiet Circle card on the home left rail (#2907)
- `86595fa70`（2026-12-29）：feat(ui): add Quiet Circle home, welcome and memorial cards (T154-K2a) (#2885)
- `0ea55225f`（2026-12-29）：feat(circle): T154-K1 shared practice sit-together + 4-state silent presence protocol (#2882)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t154-k2b-quiet-circle-left-rail-mount.md`
- `focus-tiger/docs/issue-entries/feat-t154-k2d-quiet-circle-overview-card.md`
- `focus-tiger/docs/issue-entries/feat-t154-k2e-quiet-circle-growth-summary-bridge.md`
- `focus-tiger/docs/issue-entries/feat-t154-k2f-mount-quiet-circle-overview.md`
- `focus-tiger/docs/issue-entries/feat-t154-k2g-quiet-circle-memorial-share-bridge.md`
- `focus-tiger/docs/issue-entries/feat-t154-k2h-wire-quiet-circle-memorial-share.md`
- `focus-tiger/src/core/quietCircleGrowthSummaryBridge.js`
- `focus-tiger/src/core/quietCircleGrowthSummaryBridge.test.js`
- `focus-tiger/src/core/socialShare/quietCircleMemorialShareBridge.js`
- `focus-tiger/src/core/socialShare/quietCircleMemorialShareBridge.test.js`
- `focus-tiger/src/locales/slices/focus-circle-memorial-share.json`
- `focus-tiger/src/locales/slices/focus-circle-panel-overview.json`
- `focus-tiger/src/locales/slices/quiet-circle-memorial-share.json`
- `focus-tiger/src/locales/slices/quiet-circle-overview-card.json`
- `focus-tiger/src/ui/FocusCirclePanelUI.js`
- `focus-tiger/src/ui/FocusCirclePanelUI.memorialShare.test.js`
- `focus-tiger/src/ui/QuietCircleOverviewCardUI.js`
- `focus-tiger/src/ui/focusCircleMemorialShareMount.js`
- `focus-tiger/src/ui/focusCirclePanelOverview.js`
- `focus-tiger/src/ui/focusCirclePanelOverview.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
