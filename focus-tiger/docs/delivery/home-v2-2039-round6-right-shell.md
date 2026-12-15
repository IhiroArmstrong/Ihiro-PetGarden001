# #2039 · 去掉右栏五张卡外面的圆角大框（第六轮）

## 预检

| 项 | 结论 |
|---|---|
| PR | [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) **OPEN**，head `feature/home-layout-design-freeze-skeleton` |
| 接手 | 在骨架 worktree 续做；**未**另开旁支；**未** commit / push / 合入 |
| HEAD | 仍 `a5dcfbba`；工作区在上一轮改动之上再加本轮 CSS + 单测 |

---

## 大白话

线框里右栏是五张**独立小卡**，卡缝之间直接是页面底色。  
实现里多包了一层米色圆角大壳（`#ft-home-v2-right` + `#ft-home-v2-skeleton-right-list` 的底色与圆角）。  
这轮只去掉这层外壳样式，五张卡各自圆角边框保留；右栏仍 `overflow: hidden`，避免出现滚动条。  
Thought Drop 旁请茶/善意徽章、顶栏/左栏/中间/底条：本轮未动。

---

## 右栏五张卡外面那层大框还在不在？

**不在了。**

WebKit 探针（`?product=1&homeLayout=v2`，1121×736）：

| 节点 | `background` | `border-radius` | 五格 |
|---|---|---|---|
| `#ft-home-v2-right` | `rgba(0,0,0,0)` | `0px` | — |
| `#ft-home-v2-skeleton-right-list` | `rgba(0,0,0,0)` | `0px` | — |
| `.ft-home-v2-right-row` ×5 | 各卡仍有浅底 + `18px` 圆角 | — | **5** |

`scrollHeight` === `clientHeight`（584），**无右栏滚动条**。

请你 Safari 硬刷新同一 URL 再眼看一眼卡缝是否透出页面底色：`http://127.0.0.1:5174/?product=1&homeLayout=v2`（须骨架 worktree 起的 5174）。

---

## 并排对照截图

验收基准（勿改文件名）：  
[Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png](../../../../Home%20v5%20·%20默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x%20(1).png)

| 说明 | 文件 |
|---|---|
| 实现（WebKit，对齐 Safari 引擎） | [impl-1121x736-v2-webkit.png](home-v2-screenshots-2039-round6-right-shell/impl-1121x736-v2-webkit.png) |
| 线框 + 实现并排 | [compare-1121x736-v2-vs-wireframe.png](home-v2-screenshots-2039-round6-right-shell/compare-1121x736-v2-vs-wireframe.png) |

> 本机 `screencapture` 抓 Safari 窗口因权限未成功；请你在已打开的 Safari 里截一张作最终签字。

---

## 改动文件（本轮增量）

- [homeLayoutV2DesignFreezeSkeleton.js](../src/ui/homeLayoutV2DesignFreezeSkeleton.js) — 去掉右栏列与列表的外壳底色/圆角
- [homeLayoutV2DesignFreezeSkeleton.test.js](../src/ui/homeLayoutV2DesignFreezeSkeleton.test.js) — 回归：外壳透明、单卡仍圆角

单测：`node --test src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` → **4 passed**

---

## 本轮不要动（已遵守）

- 左栏文案折行、指南针十字、周点圆点  
- Thought Drop 徽章（homeLayoutV2 继续藏）  
- homeLayoutV2 关时的老首页  
- 顶栏 / 左栏三卡 / 中间问候与 Begin Practice / 底条六段  

---

## 待你决定 / 待你知道

- **未** commit、**未** push、**未**合 #2039。  
- 5174 Vite 若仍开着，用完请关终端。  
- Safari 窗口实拍请你补一张，与上表并排图对照右栏大框。