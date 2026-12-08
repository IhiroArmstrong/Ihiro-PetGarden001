# Task Brief：首页重设计 · Phase 1b（主操作 + 分区落位可读 + 顶栏声音）· v1

> **版本**：v1  
> **状态**：待开工（纯实现刀；本文件为文档刀产出）  
> **类型**：运行时代码（`homeLayoutV2` **仍默认关**）  
> **分支**：`feature/home-layout-v2-1b`（从**最新 `origin/develop`** 切出）  
> **前置**：[HOME_LAYOUT.md](../HOME_LAYOUT.md)（方向锁 · 切片表）· [HOME_INVENTORY.md](../HOME_INVENTORY.md)（H-ID 总账）· [HOME_LAYOUT_OPEN_ITEMS.md](../HOME_LAYOUT_OPEN_ITEMS.md)（T0-1b 结论）· [task-home-layout-phase1a.md](./task-home-layout-phase1a.md)（v2 · §8 交接）  
> **已合参考**：[#2003](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2003)（Phase 1a Brief v2）· [#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005)（1a 开关 + `#ft-home-v2-left/center/right/journey` 骨架；`homeLayoutV2` 默认关）· [#2000](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2000) 为 Phase 0 方向锁草案（已关闭，内容以主干文档为准）

**与本 Brief 无关**：站内通知、T112、T113、#2010——实现与测试不得混入通知入口或 H-94 相关改动。

---

## 大白话总结（先看这段）

1. Phase 1a 只搭了「房间」：开关默认关着，打开后有三档排版和四个区的盒子，但日常首页仍和左边那张现网图一样散。
2. **这一刀（1b）**要把示意图那种「左状态、中阿寅和一颗主钮、右轻预览、底旅程预留」在 **v2 打开时**读起来像一张完整的桌面，同时 **Begin Practice 按已拍板的 (a)**：记住上次五种练习之一，第一次是 Sit，下面有带字的「换一种」；三颗小球和 H-08 的字与点击一致。
3. **开关关着时，首页必须与今天一字不差**（行为、DOM 契约、480–899 仍画右栏等 1a 不变量）。
4. 右栏「倾诉关着时第一行安静地在一起」、纪念物预览逻辑强化等，留在 **1c**；左栏累计/天数与底部旅程条接满，留在 **Phase 2**。
5. 不做底栏四页签、不默认打开 v2、不改成长公式、不删 ⋯/抓手、不动通知入口。

---

## 0. 背景（产品负责人原话 · 必须遵守）

| 参照 | 含义 |
|---|---|
| **左图** | 现网首页：功能围着阿寅（Yin）散落，层次乱但**能力都在** |
| **右图** | **结构示意图**：分区与主次关系，**不是**功能全集清单 |
| **保留** | 现有按钮与 sections **全部保留**，迁到合适槽位，**不丢能力** |
| **对齐** | 示意图的空间结构与分区美感：中 = 主操作；左 = 个人状态；右 = 陪伴与内容；底 = 旅程 + 稳定导航（导航仍用 ⋯/抓手，**不做**示意图底栏四页） |
| **视觉** | **保留现网颜色与毛玻璃**；不照搬示意图扁平米色皮肤 |
| **1a 与 1b** | 1a 只到骨架；PO 要 **1b 更彻底**，v2 开时达到示意图那种**布局可读度**，不是再堆一层散落卡片 |

---

## 1. 切片边界：1b vs 1c vs Phase 2（对照 [HOME_LAYOUT.md](../HOME_LAYOUT.md) §「Phase 1–3 切片」）

> PO「彻底」若理解为「一次做完所有好看」，**不建议**把 Phase 2 全塞进 1b：左栏聚合、底条 H-03 横条、纪念物预览、H-78 收藏条都碰 **成长口径与第二套数字**，应单独立项。下面表为 **本 Brief 锁定** 的范围；越界须新开 Brief 或 PO 书面改口。

| 片 | 本 Brief 是否包含 | 范围摘要 | 理由 |
|---|---|---|---|
| **1b（本刀）** | **是** | ① v2 开时 **结构做满（见 §2）**：左/中/右分区可读，节点在契约容器内落位，中轴主次像示意图；`#ft-home-v2-journey` **仍占位/空**（H-03 仍跟左区，无第二根条）② H-05「上次练习」字段 + (a) 行为 + 「换一种」③ H-06–H-08 **始终可见短字**；H-08 字 = 一天时刻 ④ H-12 顶栏「声音」空闲可走菜单 Sound 路径（§8 交接 ①）⑤ H-34 白名单 + 「换一种」可开一分钟呼吸（§8 交接 ②）⑥ **建议纳入本刀**：左栏 Today **补登带字行** H-42（T0-1b 已拍板 (b)） | 与方向锁 1b 行一致；与主按钮/标签同一视觉刀，避免补登与 H-08 改名分两 PR 打架 |
| **1c** | **否** | 右栏预览按总账 **接到现有菜单动作**；倾诉关着时 **第一行 H-55**（H-56 可次要跟行）；右栏点进去完整页在切换前菜单行仍留 | 接线面宽、与倾诉闸/安静在一起偏好耦合；1b 只做 **结构容器 + 现有 H-21–H-25 行为不变**，不在 1b 新增 H-55 DOM 行 |
| **1d** | **否（可紧跟 1c）** | 精灵让位、付款钮未挡、冷启动顺序复核 | 依赖 1b/1c DOM 稳定后做一轮聚焦验收；若 1b diff 已含让位 CSS，在 PR 描述标明「1d 预演」但不扩 scope |
| **Phase 2** | **否** | 左栏读 `resolvePracticeAggregate()`；底部条接 H-03；纪念物预览 H-25；有收藏才 H-78 | 聚合未接前禁止写「累计」；底条与左栏 H-03 **禁止两套数字** |
| **Phase 3** | **否** | 呼吸与转场；**默认打开** `homeLayoutV2`；删被替代旧排法 | 须 PO 在 QA 树点过 v2 后才开 |

**若 PO 坚持 1b 一并做 1c**：建议仍 **两个 PR**（1b 合后再开 1c），避免单 PR 审右栏接线 + 主按钮字段 + 声音/呼吸；合并顺序 1b → 1c → 1d。

---

## 2. 范围 · 结构做满（v2 开 / 关）

### 2.1 开关关 = 今天（硬闸）

与 [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) §3 相同：不开 `ft-home-layout-v2`、不建 v2 容器；现有单测断言 **不改语义** 全绿；480–899 **仍** 画 H-20 右栏（对照 1a）。

### 2.2 开关开 = 分区可读（「空容器 → 真落位」）

在 [#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005) 骨架上，本刀 **必须** 达到：

| 区 | 容器 ID | 1a 现状 | 1b 目标 |
|---|---|---|---|
| 左 | `#ft-home-v2-left` | 已有 H-01、热力图簇（H-02/H-03 行） | **可读「Today / 成长」列**：计时与小点、成长行层次清楚；**加** H-42 带字补登行（见 §2.5）；**不接**累计/天数文案（Phase 2） |
| 中 | `#ft-home-v2-center` | 问候/主按钮多在 `#ft-wide-home-ctas` 上标 `data-ft-home-v2-region=center` | **视觉与 DOM 上以中轴为主**：阿寅舞台不被左右矩形压住；问候 → H-05 → 一行三球 + 「换一种」在 **同一阅读序**；禁止再像现网那样「功能围着脸散」 |
| 右 | `#ft-home-v2-right` | H-20 与现有预览行 | **保持现有预览行与可见闸**；整理间距/标题让玩家感到「右栏预览列」，**不在 1b 改 H-55 第一行逻辑**（1c） |
| 底 | `#ft-home-v2-journey` | 空、隐藏 | **仍空/隐藏**；不得为「像示意图」提前画第二根进度条（Phase 2） |

**断点**（不变）：三列 **≥900**；**480–899** 上中下；**≤479** 手机序；**不改** 480 抽屉 / 宽屏 ⋯ 边界（[RESPONSIVE_LAYOUT.md](../RESPONSIVE_LAYOUT.md)）。

**不变量**（沿用 1a）：玻璃/配色、`Z_INDEX.md`、冷启动 E01–E14（含 E15 顺序）、叠层逃生（H-09/H-10）、精灵层铁律、付款受保护路径、`npm run test:payment-contract`。

### 2.3 主按钮 · 问题 1 (a)（[HOME_LAYOUT.md](../HOME_LAYOUT.md) 已定）

| 项 | 规则 |
|---|---|
| 冷启动 / 第一次 | 仍走现有 **坐下** 路径（含该路径本来有的到达）；主按钮表现 **Sit with Yin** |
| 之后 | 读 `focus-tiger.last-home-practice.v1`（见 [HOME_LAYOUT_OPEN_ITEMS.md](../HOME_LAYOUT_OPEN_ITEMS.md) §「上次练习」）；白名单：`sit` · `quickstart` · `five-moments` · `ground-exercise` · `micro-ritual` |
| 不可用 | 回落 **sit**（调坐下处理函数，**不**弹付费卡） |
| 专注中 / 回看 / 仪式进行中 | H-05 与三球随现有首页按钮一起收起；⋯ / 抓手不收 |
| 到达仪式只留快速开始 | 与 1a 相同藏/禁逻辑 |
| 空格 / H-69 | **不改** |
| 写入时机 | 用户 **真正开始** 该练习时写入；只打开面板不算 |
| 「换一种」 | 打开现有 **Practice** 组（或等价菜单面），且必须能 **开始** 白名单五项（含一分钟呼吸）；**禁止**代理去点 `#micro-ritual-idle-entry` 隐藏节点 |

实现须 **直接调用** 各练习的处理函数（与 open items 表一致）。

### 2.4 标签与 H-08

- H-06、H-07、H-08：**始终可见**短字（现有 Label / Hint / Tip；**不用**仅 `title` 悬停）。
- H-08 文案与无障碍名：**一天里的时刻**（与 `onFiveMoments` 一致）；**不是**补登 Honesty。
- 新增文案走 `focus-tiger/src/locales/slices/`，同片 en / zh / ja。

### 2.5 H-42 补登（T0-1b 已拍板 (b)）

| 决策 | 内容 |
|---|---|
| **归属** | **本刀（1b）** 落地（非 1c）：左栏 Today 下 **一行带字**小入口，`onHonesty` → `honestyCheckIn.openDurationChoices({ force: true })` |
| **菜单** | ⋯ Practice 组 `honesty` **行仍留** |
| **上次练习** | **不**把补登记入 `last-home-practice.v1` |

### 2.6 顶栏 · H-12 声音（§8 交接 ①）

见 §8。窄屏 H-18 ♪ 与菜单 `sound` 行为本刀 **只对齐宽屏顶栏音符**，不在此 Brief 改窄屏底栏结构。

### 2.7 一分钟呼吸 H-34（§8 交接 ②）

见 §8。**结论已锁**：保留白名单 + 「换一种」带字入口 + 主按钮/`换一种` **直接** `openDurationPicker`（或项目内等价公开 API）。

---

## 3. 明确不做（本刀）

- **不改** `homeLayoutV2` **默认值**（仍关）；不删旧布局、不默认 v2。
- **不加** 底栏 Home / Practice / Journey / Yin 四页签。
- **不删** H-09 ⋯、H-10 抓手。
- **不改** 成长公式、`scoreEligibleLifetimeMinutes` 口径、H-03 数据来源（Phase 2 前）。
- **不做** 右栏 H-55 第一行接线（**1c**）；不做左栏聚合数字、不做底旅程条内容（**Phase 2**）。
- **不做** 通知入口（H-94 / T113）、Inner Mirror、任何与首页布局无关的功能。
- **不** 改示意图风格的扁平米色全局皮肤。

---

## 4. 测试与验收

### 4.1 视口（与 1a 一致，加 1b 行为）

| 视口 | 用途 |
|---|---|
| 1100×760 · 1280×800 | 桌面三列 + 主按钮字段 |
| 900×800 · 899×800 | 断点两侧 |
| 768×1024 · 480×800 | 平板档上中下、无右栏（v2 开） |
| 375×667 · 420×720 | 手机 / 陪伴窗 |

### 4.2 单测 / 组件测

- `WideIdleMoreMenu.test.js`：H-05 不再固定仅 `sit` 代理（按 last-practice mock）；「换一种」与 H-08 字键。
- `HomeThreeZoneUI.test.js`：v2 开时左/中/右契约；H-42 行存在且可点（v2 开）。
- **新模块测**（建议）：`lastHomePracticeStorage`（或实际文件名）读写、非法值回落 `sit`、五种写入时机。
- H-12：空闲宽屏顶栏音符 **打开曲目单**（mock `activateSoundFromNarrow` 或同等）；专注中仍走 `setSessionActive` 行为（**不改**专注中角落钮逻辑）。
- H-34：`micro-ritual` 从主按钮与「换一种」路径 **不** 依赖隐藏 DOM 点击。
- 开关关：1a 相关单测 **断言不变** 全绿。

### 4.3 e2e

- `expectClickableAndVisible`：H-05、H-06–H-08（字可见）、H-42（v2）、H-12（v2 空闲可开面板 — 与 `handtest-ticket-3-note-panel.spec.js` 菜单路径 **行为一致**，不两套）。
- 主按钮：设 localStorage last-practice → 点开始 → 断言对应路由（sit / quickstart / five-moments / ground / micro-ritual）。
- 结构：≥900 三列可读；899 非三列；精灵舞台与左右栏不重叠（沿用 1a 断言）。
- 冷启动 E01–E14 回归；`npm run test:payment-contract`。
- 截图：v2 开/关 1100×760、375×667 空闲首页（接现有 layout-vis 线若已存在，PR 写明）。

### 4.4 QA 步骤（PO · 最短）

1. `?homeLayout=v2`（或本机开 `homeLayoutV2`）+ `?product=1`，桌面 1100 宽。
2. 看：**左**像状态列、**中**一颗主钮+三球带字、**右**预览列；脸不被挡。
3. 点主按钮：第一次像 Sit；练过快速开始后重开应像上次（或回落 Sit）。
4. 点「换一种」→ 能开始接地 / 一分钟呼吸等；H-08 字像「时刻」不像补登；左栏补登行能开 honest 时长。
5. 空闲点顶栏「声音」→ 曲目单开；进专注后音符行为与改前一致。
6. 关 v2：首页与改前一致。

### 4.5 完成定义

- [ ] 开关关 = 今天；开关开 = §2.2 分区可读 + §2.3–2.7 行为
- [ ] §3 不做项零违反
- [ ] 单测 + e2e + payment-contract + smoke / `test:pr-smoke` 绿
- [ ] 更新 `HOME_LAYOUT.md`（若容器契约微调）、`HOME_INVENTORY.md` 受影响行（H-05/H-08/H-12/H-34/H-42 状态）
- [ ] PR 描述含 **任务 ID**（若治理登记 Home layout 1b）与 **给 1c 的交接**（右栏 H-55 仍待接）
- [ ] PO QA 树点过 v2 宽/中/窄后，才开 **1c**

---

## 5. 给实现刀的交接清单（开工首日）

1. `git fetch` + 基于 `origin/develop` 切 `feature/home-layout-v2-1b`。
2. 读 [#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005) diff：弄清 `data-ft-home-v2-region` 与容器挂载点。
3. **第一步（声音）**：读 [task-handtest-ticket-3-note-panel.md](./task-handtest-ticket-3-note-panel.md) 与 `e2e/handtest-ticket-3-note-panel.spec.js`；宽屏 H-12 与菜单 Sound **同一面板、同一打开函数族**。
4. 实现 `focus-tiger.last-home-practice.v1` + 注册备份（见 open items）。
5. 中轴 CSS/grid：优先改 `HomeThreeZoneUI` / 宽窄外壳，**不**新建平行 `HomeThreeZoneV2`。
6. locale slices：主按钮文案、「换一种」、三球短字、H-42 行、顶栏「声音」「语言」若本刀首次上字。
7. 推送前：`npm run test:payment-contract`、`npm run test:e2e:smoke`（或仓库要求的 smoke 别名）。
8. **交给 1c**：倾诉关时右栏第一行 H-55；预览行与 `proxyMenuItem` 总账对齐；1d 精灵/付款/冷启动全量再走一轮。

---

## 6. §8 · 自 [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) 拍进本刀（不可删）

### 8.1 交接 ① · H-12 顶栏「声音」

| 项 | 内容 |
|---|---|
| **事实** | 角落 `.ambient-soundscape__fab` 空闲只出受阻提示（`setSessionActive`）；空闲开面板走菜单 **Sound** / 窄屏 ♪（`activateSoundFromNarrow`） |
| **1b 必须** | 顶栏「声音」**空闲**走与菜单 Sound **相同**打开路径；**专注中**角落音符行为 **不改** |
| **对齐** | 手测账 **单 3 · 音符面板**（行 3 / 5 / 8 / 17；Brief [task-handtest-ticket-3-note-panel.md](./task-handtest-ticket-3-note-panel.md)）：不得做出「顶栏能开、菜单不能」或反向两套 |
| **1b 禁止** | 为过关而改专注中 `setSessionActive` 语义 |

**Brief 专业结论（锁）**：采用 1a 建议——**顶栏空闲 = `activateSoundFromNarrow`（或抽取的共享 `openAmbientSoundscapePanel`）**；角落 FAB 仍绑 session 态。

### 8.2 交接 ② · H-34 一分钟呼吸

| 项 | 内容 |
|---|---|
| **事实** | 码头节点 `hidden`；菜单无 breath 行；点击应 `openDurationPicker` |
| **1b 必须** | **(a) 保留白名单**；「换一种」增 **带字** 一行；主按钮命中 `micro-ritual` 时 **直接调处理函数** |
| **禁止** | `WideIdleMoreMenu` 式代理点击隐藏 `#micro-ritual-idle-entry` |

**Brief 专业结论（锁）**：采用 1a 倾向 **(a)**；不从白名单移除（否则 PO 已同意的五种「上次」缺一项）。

---

## 7. 交付与流程

- 文档刀：本文件 + PR `--base develop`。
- 实现刀：单 PR 优先；过大可拆 ① last-practice + H-05 ② 标签 + H-42 + 中轴 ③ H-12 + H-34 + 测试，但每片保持 **开关关 = 今天**。
- 合入 develop 须 CI 绿；**不**在本刀默认打开 v2 或合 main。

---

## 8. 汇报格式（实现会话）

1. 回复最前 **大白话总结**（≤5 句，无分支/PR 号）。  
2. **计划 → 现状 → 还差 → 下一步**（主按钮 / 结构 / 声音 / 呼吸 / 补登 / 测试分项）。  
3. **待 PO**：仅开放项或 QA 确认；无则写「无」。  
4. 技术细节后置。

---

## 9. 文档刀完成定义（本 PR）

- [x] 本 Brief v1 落盘  
- [ ] PR 开向 `develop`，标题含 Phase 1b Brief  
- [ ] PR 描述贴：1b/1c/2 边界摘要、H-12/H-34 结论、§8 全文  
- [ ] **无** `focus-tiger/src/` 改动