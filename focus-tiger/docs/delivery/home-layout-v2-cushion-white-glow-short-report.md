# 短报告 · v2 蒲团下白影

## 白话

新首页（`?homeLayout=v2`）冷启动时阿寅会播「吹花」循环动画，部分帧在蒲团正下方露出白色花瓣闪点，看起来像脚垫在晃。这一刀**没改老虎图**，只在 v2 打开时给中间舞台加一条和现有米色底同色的渐变遮罩，盖住蒲团下沿闪点。关掉 v2 开关，旧首页样式与行为不变。旁支已压在 **#2049 合入后的 develop** 上。

## PR + 提交

- PR：[#2050](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2050)
- 提交：`4a5cb5e6` — `fix(home): mask v2 cushion-base flower sparkle under futon`

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| 计划 | v2 专用、不动左/顶/右/中卡底色；1280×800 连帧验收 |
| 现状 | `#sprite-stage::after` 遮罩 + 单测；已 rebase 含 #2049 的 develop；pre-push smoke 过（2 条 flaky goto，重试绿） |
| 还差 | PO / 核对员 Safari 肉眼确认蒲团下不再闪；你点头前**勿 merge** PR |

## 验收图（1280×800 · Chromium）

| | |
|---|---|
| v2 整页 | [home-layout-center-cushion-v2-1280x800.png](../audit/home-layout-center-cushion-v2-1280x800.png) |
| v2 蒲团连帧 | `home-layout-center-cushion-v2-frame-0.png` … `frame-3.png`（同目录 [audit](../audit/)） |
| 关 v2 对照 | [home-layout-center-cushion-legacy-1280x800.png](../audit/home-layout-center-cushion-legacy-1280x800.png) |

## 待拍板

- 若遮罩在 Safari 下过「糊边」，备选是 v2 idle 改播更静序列（会动表情循环，范围更大）。

## Checks（推送时）

- 本地 pre-push：`test:e2e:smoke` — 22 passed，2 flaky（pref-sheet-back row 15、wide-sign-in-pin goto_timeout），重试绿
- PR #2050：推送时 `docs:check` / `task-doc-sync` / `pre-merge` 绿；`test:pr-smoke` 跑 CI 中