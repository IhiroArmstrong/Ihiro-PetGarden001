# #2039 骨架 · 只补还差的摆位

预检：[#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) **OPEN**，接手同旁支，未另开、未回滚点击。

## 大白话

这一轮只改三件事：中间加圆角大卡，把问候和 Begin Practice 从蒲团上挪到卡片下半；顶栏最右改成齿轮和 ⋯ 两个圆钮；左栏 Calm/Today 收矮、Where you are 留高。  
右栏五格和底条文案没动，只让左右中上下沿用同一套顶底边距对齐。  
没有 commit、没有 push、没有合 PR。  
请你 Safari 硬刷新后按 1121 / 1366 / 760 截图和线框并排——本回合按规则不能用内置浏览器替你截。  
单测 18 条已过。

## Git

| 项 | 值 |
|---|---|
| 改动前 / 当前 HEAD | `a5dcfbba9ba7145376d04c25946ac5db376e2014` |
| 本轮 commit | **无** |
| 推送 | **无** |
| #2039 | **OPEN，未合** |

工作区：上一轮布局改动 + 本轮摆位（仍未提交）。

## 五区：线框 → 现状 → 还差

| 区 | 线框 | 现状（代码意图） | 还差 |
|---|---|---|---|
| 顶栏 | ‹、Sign in、音符、**齿轮**、**⋯** 分开 | 齿轮与 `#ft-wide-more-btn` 都收成 32px 圆钮，藏 edge-zone | Safari 看是否仍粘成点阵 |
| 左栏 | Calm/Today 矮，Where 高 | `flex`：Calm/Today auto，Where 吃剩余高度 | 三宽比例眼验 |
| 中间 | 圆角大卡；上半老虎；下半问候+Begin；无占位说明字 | `#ft-home-v2-center-stage`；`#sprite-stage` 底边上收；CTA 落在卡下沿、底条之上 | **必须 Safari 确认**不再压蒲团 |
| 右栏 | 五格，上下沿对齐中卡/左栏 | 与左/中同 `--ft-v2-top/bottom` | 眼验齐边 |
| 底条 | 六段 | 未改内容 | 眼验是否被右栏盖住（尤其 760） |

## 三宽并排对照截图

**本回合未交付有效截图。** 规则禁止 Agent 开内置浏览器；无头 Chromium 无 WebGL 进不了真首页。

请你截：`http://127.0.0.1:5174/?product=1&homeLayout=v2` @ **1121、1366、760**，各与仓库根 Home v5 默认 PNG 并排。

## 开关关闭

`?product=1` 无 v2 仍应是老首页（代码路径未改默认关）。请顺手截一张确认。

## 待你决定 / 待你知道

- 未 commit / 未 push / #2039 未合。  
- 若 5174 的 Vite 不是骨架 worktree，请改到：`cd /Users/armstronghesapplelaptop/Downloads/Zen-tiger-Pet-garden001/.worktrees/home-layout-design-freeze-skeleton/focus-tiger && npm run dev -- --host 127.0.0.1 --port 5174`  
- 本回合未新起 Vite / Playwright。
