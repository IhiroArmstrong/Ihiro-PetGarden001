# T134 · 首页右侧功能轨重排与五步静坐（Five-Step Sit with Yin） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 3 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t134-home-right-rail-and-five-step-sit.md`
> **关联 Epic**：`待核对（首页布局 v2）`

---

## 1. 目标

统一首页右侧栏功能位（槽位 1 直达五步静坐，槽位 4 为我的个人仪式，槽位 5 为接地练习），清理重复入口。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `2b7f709a1`（2026-12-28）：feat(home): T134-K5 right rail slot 1 opens five-step Sit with Yin, slot 4 becomes My Personal Rituals (#2851)
- `9b702aca0`（2026-12-28）：feat(t134): dedup ritual menu entries and rename legacy sit to Arrival Practice (T134-K3) (#2844)
- `e314a6afb`（2026-12-28）：feat(t134-k4): personal ritual scene presets, five-step silence bridge, ochre create button, 3 free tries (#2842)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/MENU_CHROME_CENSUS.md`
- `focus-tiger/docs/audit/entry-signal-native-title-baseline.json`
- `focus-tiger/docs/issue-entries/feat-ritual-menu-dedup-and-arrival-practice-rename.md`
- `focus-tiger/docs/issue-entries/feat-t134-k4-personal-rituals-presets-and-simple-sit-bridge.md`
- `focus-tiger/docs/issue-entries/feat-t134-k5-home-right-rail-simple-sit-and-personal-rituals.md`
- `focus-tiger/docs/kb-live-entry-registry.md`
- `focus-tiger/docs/kb-live-gap-audit.md`
- `focus-tiger/e2e/custom-rituals.spec.js`
- `focus-tiger/e2e/helpers/home-layout-m5-inventory-spec.js`
- `focus-tiger/e2e/helpers/home-layout-m5-inventory.js`
- `focus-tiger/e2e/home-layout-v2-1c.spec.js`
- `focus-tiger/e2e/wide-idle-more-menu.spec.js`
- `focus-tiger/scripts/audit-kb-live-entries.js`
- `focus-tiger/src/core/customRitual/customRitualPlaybackHud.js`
- `focus-tiger/src/core/customRitual/customRitualPlaybackHudSimpleSitT134K4.test.js`
- `focus-tiger/src/core/customRitual/customRitualScenePresetsT134K4.test.js`
- `focus-tiger/src/core/customRitual/customRitualStarters.js`
- `focus-tiger/src/core/glassGrowthOverlayCardRegistry.test.js`
- `focus-tiger/src/core/idleChromeOrchestration.js`
- `focus-tiger/src/core/idleChromeOrchestration.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
