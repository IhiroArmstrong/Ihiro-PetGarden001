---
id: home-v2-right-hidden-rows
kind: feature
title: Home v2 right-rail hidden rows not painted
updated: 2026-12-16
status: 进行中 · 旁支 fix/home-v2-right-hidden-rows
---

闸关右栏行带 `hidden` 时不再用 `display: flex !important` 画出来。Web 默认与 `?confide=1` 都不把 Thought Drop 当可见卡；`?confide=1` 仍走倾听耳。不回退 #2090 的 v2 默认壳断言。
