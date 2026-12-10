# #2039 骨架对齐线框 · 本轮改动

预检：PR [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) **OPEN**，接手同旁支，未另开。

## 大白话

你贴的 Safari 图和 Home v5 线框对不上，所以这一轮按线框改**空间和默认内容**：左栏加宽成三张独立卡、右栏五格都露出来、底条改成六段旅程。  
没有 push、没有合 PR。请你在 Safari **硬刷新**后再截 1121 / 1366 / 760，才能当验收。  
单测 18 条已过。点击进练习等功能本步仍不作为验收。

## Git

- HEAD 仍为 `a5dcfbba`（未新 commit）
- 工作区继续有未提交改动
- **未 push**；#2039 **仍 OPEN 未合**

## 相对你那张图 1，本轮改了什么

| 区 | 图 1 问题 | 本轮 |
|---|---|---|
| 左栏 | `11vw` 窄条裁切 | 桌面 `clamp(232px, 22vw, 280px)`，去掉整列玻璃外套，三张独立卡 |
| Calm | 半个环 | 卡内圆环 + Calm + 00:00（现网 HUD 藏起） |
| Today | TODAY 重复 | 标题一次；大字 `{n} min` / `{n} practice days` |
| Where | 无指南针/?/周点 | ?、指南针、文案、We–Tu 点 |
| 右栏 | 功能开关藏掉两格 | **五格始终画出** |
| 底条 | 一句旧旅程 | Begin · You are here · Notice · Practice · Steady · Integrated |
| 顶栏 | ›、缺齿轮观感 | 默认 **‹** 展开；常驻组仍含齿轮；藏右下地球 FAB |
| 760 | 侧栏过窄 | tablet 侧栏加宽并留底条 inset |

## 请你操作

1. Safari 打开 `http://127.0.0.1:5174/?product=1&homeLayout=v2`（若服务是骨架 worktree 里的 Vite，改完会热更新；不行就停掉重开）。  
2. **硬刷新**。  
3. 宽 **1121、1366、760** 各截一张，与仓库根 Home v5 默认 PNG 并排。  
4. `?product=1` 无 v2 再确认老首页。

## 待你决定

无 push / 不合。对照截图回来后，骨架步才算可测。
