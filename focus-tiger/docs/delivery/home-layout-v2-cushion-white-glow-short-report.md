# 短报告 · v2 蒲团下白影

## 白话

新首页冷启动吹花时，蒲团正下方会露出白色闪点。这一刀**只保留 v2 舞台底部的米色渐变遮罩**（`#sprite-stage::after`），**不改动画 PNG**。今天的抠图像素清理已撤回，主干美术库仍是昨天那套。关掉新首页后，旧首页不加这层遮罩。

## PR + 提交

- PR：[#2050](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2050)
- 提交：`4a5cb5e6` — 遮罩实现；旁支已并入最新 `develop`（改帧未进本 PR）

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| 计划 | v2 专用、不动左/顶/右/中卡底色；1280×800 连帧验收 |
| 现状 | 只留 CSS 遮罩 + 单测；改帧已从本机旁支撤掉；已 merge 最新 develop |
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