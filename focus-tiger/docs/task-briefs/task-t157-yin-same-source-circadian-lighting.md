# T157 · 阿寅同源窗光引擎（CSS 剪影遮罩）与日夜禅室平滑过渡 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-30` – `2026-12-30`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t157-yin-same-source-circadian-lighting.md`
> **关联 Epic**：`待核对（首页视觉与禅室线）`

---

## 1. 目标

实现前景阿寅 2D 序列帧的非侵入式 CSS `mask-image` 同源窗光/接触影引擎，并与日夜禅室背景平滑交叉淡入淡出联动。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `a504f2727`（2026-12-30）：feat(t157-k2): day/night zen room backdrops with circadian crossfade (#2944)
- `c89f2c1f8`（2026-12-30）：feat(t157-k1): Yin same-source lighting engine with cushion contact and directional shadows (#2943)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t157-k1-yin-same-source-lighting-engine.md`
- `focus-tiger/docs/issue-entries/feat-t157-k2-zen-room-day-night-backdrops.md`
- `focus-tiger/public/images/zen-backdrops/zen-room-1-night.webp`
- `focus-tiger/public/images/zen-backdrops/zen-room-1.webp`
- `focus-tiger/public/images/zen-backdrops/zen-room-2-night.webp`
- `focus-tiger/public/images/zen-backdrops/zen-room-2.webp`
- `focus-tiger/public/images/zen-backdrops/zen-room-3-night.webp`
- `focus-tiger/public/images/zen-backdrops/zen-room-3.webp`
- `focus-tiger/src/character/SpriteSequencePlayer.js`
- `focus-tiger/src/character/yinZenRoomLighting.js`
- `focus-tiger/src/character/yinZenRoomLighting.test.js`
- `focus-tiger/src/core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js`
- `focus-tiger/src/styles/yin-zen-room-lighting.css`
- `focus-tiger/src/styles/zen-space-backdrop.css`
- `focus-tiger/src/ui/zenSpaceBackdropBootstrap.js`
- `focus-tiger/src/ui/zenSpaceBackdropDayNight.js`
- `focus-tiger/src/ui/zenSpaceBackdropDayNight.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
