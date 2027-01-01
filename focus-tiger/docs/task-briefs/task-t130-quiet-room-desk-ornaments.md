# T130 · 禅室书桌小物（Quiet Room Desk Ornaments）与珍藏联动 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t130-quiet-room-desk-ornaments.md`
> **关联 Epic**：`Relates to #640（可见成长）`

---

## 1. 目标

将用户获得的真实成长珍藏（Keepsakes）挂载为首页禅室书桌小物，支持跨刷新持久化与隐藏开关。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `46e266695`（2026-12-28）：feat(quiet-room): mount T130 desk ornaments on the homepage stage (T130-K2) (#2799)
- `812a931f3`（2026-12-28）：feat(t130): add Quiet Room desk ornaments core and standalone overlay UI (#2784)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t130-k2-quiet-room-desk-ornaments-home-mount.md`
- `focus-tiger/docs/issue-entries/feat-t130-quiet-room-desk-ornaments-core-ui.md`
- `focus-tiger/index.html`
- `focus-tiger/src/core/quietRoomDeskOrnaments.js`
- `focus-tiger/src/core/quietRoomDeskOrnaments.test.js`
- `focus-tiger/src/locales/slices/quiet-room-desk-ornaments.json`
- `focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.js`
- `focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.test.js`
- `focus-tiger/src/ui/quietRoomDeskOrnamentsBootstrap.js`
- `focus-tiger/src/ui/quietRoomDeskOrnamentsBootstrap.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
