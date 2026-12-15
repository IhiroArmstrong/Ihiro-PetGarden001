---
id: home-layout-left-original-ui
kind: feature
title: Home layout left column card chrome (original UI)
updated: 2026-12-11
status: OPEN PR · 待核后合 develop
brief: ../task-briefs/task-home-layout-design-freeze.md
---

左栏三卡（Calm / Today / Where）**卡内**对照 FocusHUD、周热力图、成长一行；外框不动。

2026-12-11 再修：Today 进行中分钟不被热力图/语言切换刷回 0；短练 Leave 后仍留下同坐分钟（不足 1 显示 1 min）。

2026-12-11 Where：去掉 flex `order` 误排，说明行→下一句→莲花→累计分钟恢复可见；莲花单行不压字；v2 刷新保留卡内滚动。

2026-12-11 Where 再修：用户滚回顶部记 `scrollTop === 0`，刷新不得把布局瞬时的 0 当成用户意图而钉回旧偏移；滚到底仍能停住。

验收：有/无莲花 + 练习中/Leave 后整页图见短报告 · [home-layout-left-original-ui-short-report.md](../delivery/home-layout-left-original-ui-short-report.md)