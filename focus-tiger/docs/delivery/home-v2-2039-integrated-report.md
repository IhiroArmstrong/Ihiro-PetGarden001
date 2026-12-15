# #2039 首页新 UI · 指令对照 + 整合短报告

> **工作树**：`.worktrees/home-layout-design-freeze-skeleton`  
> **任务书（勿改）**：[task-home-layout-design-freeze.md](../task-briefs/task-home-layout-design-freeze.md)  
> **线框验收图（勿改）**：仓库根 `Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png`  
> **上一轮详细记录**：[home-v2-2039-short-report.md](./home-v2-2039-short-report.md)

---

## 一、两条指令：重叠、差异、是否冲突

### 1.1 完全重叠（可合并理解，不打架）

| 维度 | 上一轮 | 进一步指令（骨架步） |
|---|---|---|
| PR / 分支 | #2039 · `feature/home-layout-design-freeze-skeleton` | 同左；预检 **接手、不另开** |
| 基点 | `a5dcfbba`（#2038 已合本地） | 同左；**不丢未提交改动** |
| 开关 | `?product=1&homeLayout=v2` 开新 UI；默认关 | 同左 |
| 老首页 | 关 v2 时保持现网产品首页 | 同左 |
| 作废两句 | 不保留旧区域 / 不贴区域名占位 | 同左 + **去掉虚线调试框** |
| 五区内容清单 | 顶栏、左三卡、中、右五格、底 H-03 阶段条 | 同左（底条点名 Begin · You are here · …） |
| 三宽度 | 1121 / 1366 / 760；760 左不进顶栏、右不压底条 | 同左 |
| 视觉原则 | 暖米玻璃层次，不抠线框色 | **进一步指令写清**：线框管**空间与默认内容**，不管像素色/阴影 |
| 不做 | 不 push、不 merge、不默认开 v2、不 T112–114、不另起壳 | 同左 |
| 交付形态 | Markdown 短报告 + **有效对照截图** | 同左（**无截图不算交付**） |

### 1.2 范围差异（重要，但不等于代码互相拆台）

| 维度 | 上一轮标题倾向 | 进一步指令 |
|---|---|---|
| 步进名称 | 「按设计基准**彻底重做**」 | 「**只摆区域，不接功能**」 |
| 顶栏 | 收放交互要接上；Support 现网胶囊 | **本步不接**顶栏收放点击；只摆默认收起样子 |
| 中间 | Begin Practice **进入呼吸练习** | **不接** Begin 点击去向 |
| 右栏 | 五行可点、接菜单能力 | **不接** 各格业务点击 |
| 验收对照 | 默认图 +（曾要求）展开态图 | **仅** Home v5 **默认线框图**并排；按区写一致/还差 |

结论：**布局与「画上有什么」两条指令一致**；**交互/迁移功能**上一轮已部分写进工作区，**超出**进一步指令的「骨架步」范围——见下节冲突。

### 1.3 实质冲突（当前工作区 vs 进一步指令的「本步不做」）

当前未提交代码里 **已存在**（相对「只摆骨架」）：

| 能力 | 所在位置（示意） | 与骨架步关系 |
|---|---|---|
| 顶栏展开/收起 + localStorage | `homeLayoutV2TopBar.js`（`setExpanded`、点击监听） | **超出**「本步不接收放」 |
| Support / 通知 / Menu 等迁入顶栏槽位 | `homeLayoutV2TopBar.js` + phase2 | 布局需要 **摆放 DOM**；**点击/菜单 handler 接线**属下一刀 |
| Begin → `micro-ritual` | `WideIdleMoreMenu.js` / `NarrowIdleShell.js` | **超出**「不接 Begin 点击」 |
| 右栏 `proxyMenuItem` / 行点击 | `homeLayoutV2DesignFreezeSkeleton.js` 等 | **超出**「不接右栏点击」 |
| phase2 数据写入 Today 槽、旅程底条同步 | `homeLayoutV2Phase2.js` | 骨架可接受 **静态/示意数据**；**实时业务同步**属功能迁移 |

**不冲突的部分**：隐藏旧首页、右栏不叠 preview rail、去 SKELETON 英文字调试标、五区 DOM/CSS 带宽——**同时满足**两条指令。

**建议口径（待你与核对员拍板）**：

- **验收骨架步**：以 Safari 线框对照为准；代码里多出来的点击接线可记为「已实现但未纳入本步验收」或 **回滚接线、只留布局** 再 commit。  
- **不必推倒重来**：进一步指令没有要求删掉已写的布局模块，只要求 **不把「能点且业务正确」当本步交付**。

---

## 二、大白话（≤5 句）

两条口令讲的是 **同一张 PR、同一套五区摆放**，进一步指令把验收收紧成 **线框空间+默认内容**，并明确 **本步不要任何业务点击**。  
上一轮在工作区里已经把真界面和一部分点击（顶栏收放、Begin、右栏）接上了，所以 **布局和「骨架步」重叠，功能接线和新口令冲突**。  
单测 18 条已过，但 **仍没有有效的 Safari/Web 对照截图**，按两条口令都算 **交付未完成**。  
代码仍在 `a5dcfbba` 之上、**未 commit 未 push**，#2039 **OPEN 未合**。  
请你本机 Safari 三宽对线框图拍齐后，再定是 **认可布局过关** 还是 **先摘掉点击再当骨架步结项**。

---

## 三、Git

| 项 | 值 |
|---|---|
| 改动前 / 当前 HEAD | `a5dcfbba9ba7145376d04c25946ac5db376e2014`（无新 commit） |
| 分支 | `feature/home-layout-design-freeze-skeleton`（ahead origin 3；**本轮未 push**） |
| PR | [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) · **OPEN** · 未 merge |

工作区：11 修改 + `homeLayoutV2TopBar.js`、locale slice、`public/brand/`、`docs/delivery/` 等未跟踪（与 [上一轮 short-report](./home-v2-2039-short-report.md) 一致）。

**测试**：`node --test` 相关 homeLayoutV2 套件 → **18 pass**（上一轮已跑通）。  
**未跑**：`npm run test:payment-contract`（顶栏搬 Support 时合 PR 前须补）。

---

## 四、五区：设计图 → 现状 → 还差（整合）

> **验收标准（进一步指令）**：对照 **Home v5 默认线框图** 的**位置、大小关系、区内画了啥**；颜色/阴影/圆角不抠线框。  
> **现状**：基于工作区实现 + 单测；**目视**以你 Safari 截图为准（Agent 侧 Playwright 因 WebGL 未起 app，截图无效）。

### 顶栏

| 设计图 | 现状 | 还差 |
|---|---|---|
| 左 Logo + Samatia；右侧 **默认收起** 的按钮与箭头 | `homeLayoutV2TopBar.js` 已摆顶栏与默认收起态 DOM | **有效并排截图**；箭头/可见按钮清单与线框 **眼验**；若 strictly 骨架步：收放 **不应计为本步成果**（但代码里已有） |

### 左栏

| 设计图 | 现状 | 还差 |
|---|---|---|
| Calm 00:00 圆环；Today 仅分钟+天数；Where you are 指南针+?+周点，无阶段名；无旧 TODAY / elsewhere / YOUR PROGRESS | 设计冻结 skeleton 三卡 + v2 路径隐藏旧左 chrome；phase2 聚合进 Today | 圆环/指南针/周点与线框 **空间关系** 眼验；左缘 760/1121 **不裁切** 眼验 |

### 中间

| 设计图 | 现状 | 还差 |
|---|---|---|
| 老虎 + Whenever you are ready. + 唯一 Begin Practice，无时长；无 Sit with Yin / Try another 等 | `WideIdleMoreMenu` / 窄壳隐藏多余 CTA；问候与按钮文案 | 三宽是否只剩线框里的元素 **眼验**；Begin **点击本步不要求**（代码已接 micro-ritual，属超前） |

### 右栏

| 设计图 | 现状 | 还差 |
|---|---|---|
| 仅五行双语标题副标题；无 preview rail / Ground / Reset | skeleton 重建五行；隐藏 memories/preview rail | 五行间距与线框 **眼验**；**点击本步不要求**（代码有 proxy，属超前） |

### 底条

| 设计图 | 现状 | 还差 |
|---|---|---|
| H-03：Begin · You are here · Notice · Practice · Steady · Integrated；不要三圆钮底条 | phase2 旅程条 + v2 底区；760 tablet 布局避底条 | 阶段名是否 **只在底条**、与左栏指南针分工 **眼验**；760 右栏不压底条 **眼验** |

---

## 五、对照截图

| 来源 | 状态 |
|---|---|
| **Home v5 默认线框**（仓库根 PNG） | 唯一基准图，勿改 |
| Agent Playwright（[目录](./home-v2-screenshots-2039/)） | **无效**（WebGL 失败，未进 `ft-home-layout-v2`） |
| **进一步指令要求的交付** | **未完成** — 需 Safari：`?product=1&homeLayout=v2` @ **1121 / 1366 / 760**，每张与线框图并排 |

展开态对照：**仅上一轮要求**；进一步指令 **未要求** 展开图（本步顶栏也不验收收放）。

### 请你操作（大白话）

1. 在 skeleton worktree 的 `focus-tiger` 目录执行 `npm run dev -- --host 127.0.0.1 --port 5174`（若 5174 已被占用可先停旧进程）。  
2. Safari 打开 `http://127.0.0.1:5174/?product=1&homeLayout=v2`。  
3. 调整窗口内容宽为 **1121、1366、760**（开发者响应式或窗口大小），各截一张全屏或整页。  
4. 与仓库根 **Home v5 默认** PNG 并排，按五区填「一致 / 还差」。  
5. 再打开 `http://127.0.0.1:5174/?product=1`（无 v2），截一张确认 **老首页**。

**贴回来（模板）：**

- 1121 / 1366 / 760 截图：有 / 无  
- 老界面（仅 product=1）：是 / 否  
- 顶栏 / 左 / 中 / 右 / 底：一致或还差一句  

---

## 六、开关关闭时是否仍是老界面

- **设计**：`homeLayoutV2` 默认关；仅 `?homeLayout=v2`（或 storage）开新壳。  
- **上一轮自动化**：未能目视（WebGL）。  
- **请你**：按第五节第 5 步 Safari 确认。

---

## 七、推送与合入

- **未 push** 本轮工作区改动。  
- **#2039 仍未合（OPEN）**；勿 merge，等核对员与你点头。

---

## 八、待你决定

1. **结项口径**：骨架步是否要求 **先去掉** 顶栏收放 / Begin / 右栏 **业务点击** 再算 #2039 本步完成，还是 layout 眼验通过即可、点击留后续「一区一刀」？  
2. **截图补齐后** 是否 commit 到同分支（仍可暂不 push）。  
3. 合 PR 前是否在 worktree 跑 `npm run test:payment-contract`。

---

*整合生成：对照「彻底重做」交付与「只摆骨架」进一步指令；代码事实以 `a5dcfbba` + 当前工作区为准。*