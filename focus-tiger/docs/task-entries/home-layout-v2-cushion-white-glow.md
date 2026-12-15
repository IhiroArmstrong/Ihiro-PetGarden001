---
id: home-layout-v2-cushion-white-glow
kind: feature
title: Home v2 cushion-base white sparkle mask
updated: 2026-12-12
status: 待合 · 核对员/PO 点头前勿 merge
---

# 中间 · v2 去掉蒲团下晃动白影

## 做什么

仅在新首页（v2）时，用 `#sprite-stage::after` 暖色渐变遮罩盖住蒲团正下方吹花序列里外露的白色粒子；**不改精灵 PNG**、不改中卡底色常量、不动左/顶/右栏。关 v2 后不注入该规则。像素清边方案已撤回。

## 验收

- 1280×800 整页 + 蒲团区域连帧截图（Chromium / Safari）
- `?homeLayout=off` 旧首页与合入前一致

## PR

[#2050](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2050) · 遮罩 `4a5cb5e6` · 已 merge develop · 无 PNG 改动