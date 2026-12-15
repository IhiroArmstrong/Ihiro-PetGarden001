---
id: home-v2-remove-cushion-mask
kind: feature
title: Home v2 remove sprite-stage cushion base mask
updated: 2026-12-14
status: 待合 · 核对员/PO 点头前勿 merge
---

# 新首页 · 去掉蒲团米色遮罩

## 做什么

撤掉 v2 专用 `#sprite-stage::after` 暖色渐变（#2050），让蒲团在透明影子资产（#2069）下自然显示；不改 PNG、不加回黑影、不替换成新遮罩层。

## 验收

- 1280×800 闲置整页 + 动画蒲团底部连帧（见 [短报告](../delivery/home-v2-remove-cushion-mask-short-report.md)）

## PR

[#2071](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2071) · `95f31260` · 基线 `origin/develop` @ `f9755647`