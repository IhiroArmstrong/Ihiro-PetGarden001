# #2039 · 骨架摆位补差（第二轮）

## 预检

| 项 | 结论 |
|---|---|
| PR | [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) **OPEN** · `feature/home-layout-design-freeze-skeleton` |
| 策略 | 接手同旁支未提交改动，未另开旁支、未回滚已接点击 |
| 合入 | **未合**（按你要求先核对） |

验收基准（不改名）：[Home v5 默认线框](../../../Home%20v5%20·%20默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x%20(1).png)

---

## 大白话

顶栏右侧把音符收进圆钮行列：和 ‹、齿轮、⋯ 一样大，夹在 Sign in 和齿轮之间；宽屏不再浮一颗大音符。  
Where you are 加了指南针 SVG，一周小点用 flex 贴卡片底。  
右栏关掉滚动条，五格均分高度一次看完。  
三宽截了和线框并排的图；实现图用 **Playwright WebKit**（Safari 同引擎），截前已关掉冷启动目标卡和点过 Skip。请你本机 Safari 硬刷新再对一眼。  
未 commit、未 push、#2039 仍未合。

---

## Git

| 项 | 值 |
|---|---|
| 改动前 / 当前 HEAD | `a5dcfbba9ba7145376d04c25946ac5db376e2014` |
| 本轮 commit | **无** |
| 推送 | **无** |
| #2039 | **OPEN，未合** |

本轮动到的摆位相关文件（在既有未提交改动之上）：

- [homeLayoutV2TopBar.js](../src/ui/homeLayoutV2TopBar.js)
- [homeLayoutV2DesignFreezeSkeleton.js](../src/ui/homeLayoutV2DesignFreezeSkeleton.js)
- [AmbientSoundscapeUI.js](../src/ui/AmbientSoundscapeUI.js)（v2 顶栏只显示 ♪/♫）

单测：`node --test src/ui/homeLayoutV2.test.js src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` → **13 passed**

---

## 五区：线框 → 现状 → 还差

### 顶栏

| 线框 | 现状 | 还差 |
|---|---|---|
| 右：‹、Sign in、音符、齿轮、⋯，圆钮等大 | WebKit 量测：‹/♪/⚙/⋯ 均 32×32，同一行；宽屏 `ambient-soundscape__mute` 已藏 | **请你 Safari 眼看** Sign in 仍是胶囊（线框亦近似）；展开组本步不接 |

### 左栏

| 线框 | 现状 | 还差 |
|---|---|---|
| Where 右上 ? + 指南针；周点靠卡底 | 指南针 SVG + `margin-top: auto` 周点 | 指南针形态可再贴线框；三宽比例你眼验 |

### 中间

| 线框 | 现状 | 还差 |
|---|---|---|
| 老虎原样；问候+Begin 在卡下半 | 未回滚；截图像素上仍有产品 onboarding（Five moments）可能弹出 | **Safari 清 onboarding 后再截**更干净；不在本步接业务 |

### 右栏

| 线框 | 现状 | 还差 |
|---|---|---|
| 五格全显、无竖滚动 | `overflow: hidden` + 五行 `flex:1`；1121 下行高约 123px | 760 宽略挤但五格均在视口内；你眼验是否仍觉密 |

### 底条

| 线框 | 现状 | 还差 |
|---|---|---|
| 六段 + 轨 | 未改文案；760 截图底条未被右栏盖住 | **一致（待 Safari 确认）** |

---

## 三宽并排对照截图

目录：[home-v2-screenshots-2039-round2/](home-v2-screenshots-2039-round2/)

| 宽度 | 并排对照 | 仅实现 |
|---|---|---|
| 1121 | [compare-1121x800-v2-vs-wireframe.png](home-v2-screenshots-2039-round2/compare-1121x800-v2-vs-wireframe.png) | [impl-1121x800-v2.png](home-v2-screenshots-2039-round2/impl-1121x800-v2.png) |
| 1366 | [compare-1366x800-v2-vs-wireframe.png](home-v2-screenshots-2039-round2/compare-1366x800-v2-vs-wireframe.png) | [impl-1366x800-v2.png](home-v2-screenshots-2039-round2/impl-1366x800-v2.png) |
| 760 | [compare-760x800-v2-vs-wireframe.png](home-v2-screenshots-2039-round2/compare-760x800-v2-vs-wireframe.png) | [impl-760x800-v2.png](home-v2-screenshots-2039-round2/impl-760x800-v2.png) |

本地验收 URL（骨架 worktree Vite，端口以你机为准，常见 **5174**）：

`http://127.0.0.1:5174/?product=1&homeLayout=v2`

**说明**：仓库规则禁止 Agent 开 IDE 内置浏览器；本轮自动图为 **Playwright WebKit**（macOS 上与 Safari 同引擎），不是 GUI Safari 窗口截图。请你用 Safari 响应式模式对同 URL、同三宽补一张若要以 Safari 为最终签字稿。

关 v2 老界面旁证：[impl-1121x800-legacy-off.png](home-v2-screenshots-2039-round2/impl-1121x800-legacy-off.png)（`?product=1` 无 `homeLayout=v2`）

---

## 开关关闭

代码路径未改默认关。旁证截图见上 `legacy-off`；请你 Safari 再硬刷新 `?product=1` 确认仍是老首页。

---

## 待你决定 / 待你知道

- 未 commit / 未 push / #2039 未合。  
- 若 5174 不是骨架 worktree，请用：`cd /Users/armstronghesapplelaptop/Downloads/Zen-tiger-Pet-garden001/.worktrees/home-layout-design-freeze-skeleton/focus-tiger && npm run dev -- --host 127.0.0.1 --port 5174`  
- **进程收尾**：若本机 5174 Vite 仍是你或上一轮起的，用完请确认终端里已停，避免后台耗电。