# Task Brief：首页重设计 · Phase 2（左栏聚合 · 底旅程条 · 纪念物 · 收藏条）· v1

> **版本**：v1  
> **状态**：已合 [#2036](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2036) · 已进版本待点验（2026-12-09 合入 develop；≠ PO 已点验）  
> **类型**：运行时代码（`homeLayoutV2` **仍默认关**）  
> **分支**：`feature/home-layout-v2-2`（从**最新 `origin/develop`** 切出；须含已合 [#2033](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2033) Phase 1d）  
> **前置**：[HOME_LAYOUT.md](../HOME_LAYOUT.md)（左栏数字 · 成长旅程 · Phase 1–3 切片）· [HOME_INVENTORY.md](../HOME_INVENTORY.md)（H-01–H-03、H-25、H-78）· [practice-aggregate-registry.md](../practice-aggregate-registry.md) · [GROWTH_JOURNEY.md](../GROWTH_JOURNEY.md) · [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) · [task-home-layout-phase1b.md](./task-home-layout-phase1b.md) · [task-home-layout-phase1c.md](./task-home-layout-phase1c.md) · [task-home-layout-phase1d.md](./task-home-layout-phase1d.md)（§1 边界 + §5 交接）  
> **已合参考**：[#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005)（1a）· [#2019](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2019)（1b）· [#2027](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2027)（1c）· [#2033](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2033)（1d 精灵让位 · Support · 冷启动布局回归）

**与本 Brief 无关**：站内通知、T112、T113、T114、#2010、H-94——实现与测试不得混入通知入口或相关改动。

**文档刀约定（本 PR）**：同 PR 在 [HOME_LAYOUT.md](../HOME_LAYOUT.md) Phase 1–3 切片表将 **1d** 标为 **已合 #2033**，**Phase 2** 标为 **待实现** 并链到本 Brief。实现刀合入时再更新 `task-entries/` / 切片表状态，不必等第二份文档 PR。

---

## 大白话总结（先看这段）

1. Phase 1d 合入后，v2 打开时脸不被挡、Support 可点、冷启动顺序不因三列 DOM 乱掉；**这一刀（Phase 2）**把「长期走得怎么样」接到**同一本练习账**上，并把**同一条成长旅程**在底下横过来给人看。
2. **四件必做**：① 左栏今日/天数等只读 `resolvePracticeAggregate()`（没接上之前禁止写「累计」）② `#ft-home-v2-journey` 接 **H-03**，与左栏阶段名**同一条旅程**，禁止第二本账、禁止第二根进度条 ③ 右栏 **H-25** 纪念物预览（最近一件、可进收藏）④ **有收藏才**在主按钮附近出 **H-78**；没有收藏就不出。
3. **开关关 = 今天**；不默认打开 v2；不重开 1b/1c/1d（主 CTA、H-55、精灵让位、Support、冷启动）。
4. **不做** Phase 3（呼吸转场、默认 v2、删旧排法）、底栏四页签、平行壳 `HomeThreeZoneV2`、通知线。
5. 只改现有 `HomeThreeZoneUI` / `homeLayoutV2` / `WeeklyPracticeHeatmap` 等既有模块；不把新格子画进精灵层。

---

## 0. 背景（#2033 handoff · 必须承接）

| 参照 | 含义 |
|---|---|
| **#2033 实现范围** | v2 开时 ≥900 精灵让位、Support FAB / 五卡契约、冷启动 E01–E14 布局回归；`homeLayoutV2` **仍默认关** |
| **#2033 → Phase 2** | `#ft-home-v2-journey` 仍空/隐藏；左栏数字尚未统一走聚合；H-25 槽未达方向锁预览口径；首页无 H-78 条 |
| **方向锁** | [HOME_LAYOUT.md](../HOME_LAYOUT.md) §「成长旅程」「左边的数字」「底部条」：`scoreEligibleLifetimeMinutes` 高水位；圆点/阶段名不倒退；左栏与底条共用 H-03 |
| **聚合 SSOT** | `src/core/practiceAggregate.js` `resolvePracticeAggregate()`；写入侧不改（`onPracticeDay` / `completeMicroRitual`）；见 [practice-aggregate-registry.md](../practice-aggregate-registry.md) |

---

## 1. 切片边界：Phase 2 vs Phase 3（对照 [HOME_LAYOUT.md](../HOME_LAYOUT.md) §「Phase 1–3 切片」）

| 片 | 本 Brief 是否包含 | 范围摘要 | 理由 |
|---|---|---|---|
| **Phase 2（本刀）** | **是** | 见 §2 四件锁死项 + 开关关硬闸 + 增量测试 | 1d DOM/叠层稳定后接数据与底条 |
| **Phase 3** | **否** | 呼吸与转场；**默认打开** `homeLayoutV2`；删掉被替代的旧排法 | 须 PO 在 QA 树点过 v2 |
| **底栏四页签** | **否** | Home / Practice / Journey / Yin | 方向锁：不在 Phase 1/2；单独评估 |
| **重开 1b/1c/1d** | **否** | 主 CTA、「换一种」、H-42、H-12、H-34、右栏 H-55/H-56、精灵让位 CSS 大修、冷启动队列函数 | 已合 #2019/#2027/#2033；本刀只动 §2 范围 |
| **通知线** | **否** | H-94 / T112–T114 / #2010 | 用户指定排除 |

**本刀明确不做（亦不归 Phase 3）**：

| 不做项 | 说明 |
|---|---|
| 平行壳 | 不新建 `HomeThreeZoneV2`；改 `HomeThreeZoneUI` / `homeLayoutV2` / 现有宽窄壳 |
| 第二本旅程账 | 禁止热力图、HUD、莲花、旅程日志各算各的展示「阶段/累计」；读侧以 `resolvePracticeAggregate()` + 现有 `growthJourneyHomeLineModel` 口径 |
| 第二根进度条 | 底条与左栏 `.growth-journey-home-line` **同一模型、同一高水位**；不得另做百分比条或等级墙 |
| 默认开 v2 | `homeLayoutV2` 存储默认 **仍关**；不接 Phase 3 删旧排法 |
| 冷启动 / 精灵 / Support 大修 | boot 队列、仲裁、付款路径语义不变；触碰受保护路径须 `npm run test:payment-contract` |

---

## 2. 四件锁死（验收必达）

### 2.1 左栏数字 · `resolvePracticeAggregate()`（核心）

| 规则 | 说明 |
|---|---|
| **读侧 SSOT** | 左栏任何「今日练习时长 / 练习天数 / 终身累计类读数」只读 `resolvePracticeAggregate()` 返回字段（如 `todayMinutes`、`practiceDayCount`、`scoreEligibleLifetimeMinutes` / `lifetimeMinutes`——展示字段以实现与 [GROWTH_METRICS_CHARTER.md](../GROWTH_METRICS_CHARTER.md) 一致为准） |
| **禁止分叉** | 不得继续让 HUD、热力图、`PracticeDaysStore` 窗口、莲花各自独立算一套「累计」展示 |
| **H-01 诚实标注** | `#focus-hud` 若仍表示**本次会话**计时，文案/标签须与「今日累计」区分；不得把会话秒表假装成今日总练习 |
| **「累计」门禁** | **聚合字段未在 UI 接线并单测锁死之前**，左栏 **禁止** 出现「累计」/ cumulative 类固定文案（与 [HOME_LAYOUT.md](../HOME_LAYOUT.md)「左边的数字」一致） |
| **开关关** | 不开 v2 时左栏数字行为与合入 #2033 后的 develop **一致**（本刀若顺便统一读聚合，须证明开关关视觉与数值语义不退化，或仅 v2 开时展示新读数——PR 须写清） |

**建议落点**：`WeeklyPracticeHeatmap.js` / `homeLayoutV2` 左区挂载点、`#ft-home-v2-left` 内只读标签；新文案走 `locales/slices/`（en/zh/ja）。

### 2.2 底部 `#ft-home-v2-journey` · H-03（核心）

| 规则 | 说明 |
|---|---|
| **容器** | `#ft-home-v2-journey`（[HOME_LAYOUT.md](../HOME_LAYOUT.md) Phase 1a 契约）：Phase 1 为空/隐藏；**本刀** v2 开且满足 H-03 展示条件时 **显示** |
| **内容** | 接 **H-03** 同一条成长旅程：阶段名、圆点轨道、点击仍打开 `GrowthJourneyDetailUI`（与 `.growth-journey-home-line` **同路径**） |
| **单一真相** | 左栏 `#weekly-practice-heatmap-cluster` 内 `.growth-journey-home-line` 与底条 **共用** `growthJourneyHomeLineModel`（或抽一层共享 builder）；`scoreEligibleLifetimeMinutes` 高水位；**禁止**底条用另一存储算进度 |
| **禁止** | 第二根独立进度条；底条与左栏显示矛盾阶段名；「等级/百分比墙」 |
| **窄屏** | v2 手机/平板档：底条可见性与方向锁一致（一条成长横过来）；不得与列表档右栏预览抢叠层挡脸（延续 1d 让位规则） |
| **开关关** | `#ft-home-v2-journey` 不展示；H-03 仍在现网左区位置，行为与 #2033 一致 |

**实现提示**：可复用/镜像 `WeeklyPracticeHeatmap` 内 journey 行 DOM，或抽轻量「journey strip」组件挂到底容器；**不得**复制一套阈值表。

### 2.3 H-25 纪念物预览（核心）

| 规则 | 说明 |
|---|---|
| **H-ID** | [HOME_INVENTORY.md](../HOME_INVENTORY.md) H-25：`#ft-home-memorabilia-slot` / `HomeMemorabiliaSlotUI` |
| **v2 开** | 右栏预览区须达到方向锁口径：**最近一件**纪念物（或等价摘要）、**件数**、点进收藏/纪念完整能力 |
| **可见闸** | 无物件可展示时 **不出**空壳按钮（与总账「右栏显示且有东西可展示时」一致） |
| **不重开 1c** | H-55/H-56/H-21–H-24 预览接线保持 #2027 语义；本刀只强化 H-25 槽 |
| **开关关** | 现网右栏纪念物规则不变 |

**测试**：增量锁 `HomeMemorabiliaSlotUI` / 右栏 e2e；撤 H-25 接线则红。

### 2.4 H-78 · 有收藏才出（核心）

| 规则 | 说明 |
|---|---|
| **H-ID** | [HOME_INVENTORY.md](../HOME_INVENTORY.md) H-78：`menuFavoritesStore`；菜单内「My Favorites」组 |
| **v2 开** | **仅当**用户有收藏（`menuFavoritesStore` 非空 / 既有判定 API）时，在主按钮附近（中央区 H-05 下或方向锁允许的「一行带字小入口」位）出现 **一条**进收藏的快捷入口 |
| **无收藏** | **完全不渲染**该行（禁止灰态占位） |
| **专注/仪式** | 与 H-06–H-08 相同：专注中、仪式进行中、回看叠层时随现有首页 CTA 收起规则隐藏 |
| **开关关** | 首页仍 **无** H-78 条（与 #2033 现网一致） |
| **菜单** | ⋯ 内 H-78 组逻辑不改；本刀只补 v2 首页快捷条 |

---

## 3. 开关关 = 今天（硬闸）

与 [task-home-layout-phase1d.md](./task-home-layout-phase1d.md) §2.1 相同：

- 不开 `ft-home-layout-v2` 时，首页行为与合入 **#2033** 后的 `origin/develop` **一致**。
- 1a–1d 既有单测与 e2e 对「开关关」的断言 **语义不变**。
- `homeLayoutV2` 本机 key 默认 **关**；`?homeLayout=v2` 仍只给 QA。

---

## 4. 验收口径（视口 · 锁死）

| 视口 | 用途 |
|---|---|
| 1100×760 · 1280×800 | 桌面三列 + 左栏读数 + 底旅程条 + H-25 + H-78（有收藏种子） |
| 900×800 · 899×800 | 三列断点 |
| 375×667 · 480×800 | 手机/平板 v2 底条与列表档 |
| 开关关 · 同上 | 与 #2033 develop 一致 |

**完成定义**：

- [ ] §2 四件 + §3 硬闸
- [ ] §1 不做项零违反
- [ ] 聚合接线：相关单测；**未接线前无「累计」文案**
- [ ] 底条与左栏 H-03 同模型（单测或 e2e 断言阶段名/圆点一致）
- [ ] H-78：有收藏出现 / 无收藏 absent（单测 + e2e 种子）
- [ ] 推送前 `npm run test:e2e:smoke` 或 `npm run smoke:required`
- [ ] 若动叠层/付款邻近： `npm run test:payment-contract`
- [ ] PR 描述：**任务 ID** `home-layout-v2-phase2`、本 Brief 链接、四件勾选
- [ ] 更新 `task-entries/`（实现 PR）；**不要求**本实现 PR 改 `GLOSSARY.md`

---

## 5. 测试清单（实现刀）

| 类别 | 命令 / 文件 |
|---|---|
| 聚合 | `practiceAggregate.js` 现有单测；新增 UI 接线回归（撤 `resolvePracticeAggregate` 调用则红） |
| 旅程条 | `growthJourneyHomeLine.test.js` / `WeeklyPracticeHeatmap.test.js`；**新增**底条 vs 左栏一致断言 |
| 纪念物 | `HomeMemorabiliaSlotUI.test.js`；`e2e/home-layout-v2-1c.spec.js` 或 Phase 2 专用 spec |
| 收藏 | `menuFavoritesStore.test.js`；e2e 带/不带收藏种子 |
| 1d 回归 | `homeLayoutV2.test.js`、`HomeThreeZoneUI.test.js`、payment-contract（若触碰共享层） |
| 推送前 | `npm run smoke:required` |

---

## 6. 给实现刀的交接清单（开工首日）

1. **等本 Brief 已合入 `develop`** → `git fetch` → 基于最新 `origin/develop` 切 `feature/home-layout-v2-2`（**禁止**叠在未合的文档旁支上）。
2. 读 [#2033](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2033) diff 与 `homeLayoutV2.js` `#ft-home-v2-journey` 现状。
3. 读 `practiceAggregate.js`、`growthJourneyHomeLine.js`、`WeeklyPracticeHeatmap.js` journey 行。
4. 按 §2.1 接线左栏读数；接完再启用「累计」类文案。
5. 按 §2.2 实现底条，与左栏共享模型。
6. 按 §2.3 / §2.4 接 H-25、H-78。
7. 推送前 smoke；PR `--base develop`，标题含 **Phase 2**。
8. **不要**默认打开 `homeLayoutV2`；**不要**合 `main`。

---

## 7. QA 步骤（PO · 最短）

1. `?homeLayout=v2&product=1`，桌面 1100：左栏数字与长期练习感受一致；**无**各算各的矛盾数字。
2. 底条与左栏 Growth **同一阶段名**；点底条与点左栏 Growth 进同一详情。
3. 右栏见最近纪念物预览（有数据时）；无数据时不留空钮。
4. 菜单里收藏若干项 → 刷新 v2 首页 → 主按钮附近出现收藏快捷；清空收藏 → 该行消失。
5. 关 v2（或清 `homeLayoutV2`）：与改前 #2033 首页一致。
6. 899 / 375：底条不挡脸；开关关复测步骤 5。

---

## 8. 交付与流程

- **文档刀**：本文件 + [HOME_LAYOUT.md](../HOME_LAYOUT.md) 切片表指针；PR `--base develop`；**无** `focus-tiger/src/`。
- **实现刀**：单 PR 优先；过大可拆 ① 聚合左栏 ② 底 H-03 ③ H-25/H-78，但每片保持 **开关关 = 今天**。

---

## 9. 汇报格式（实现会话）

1. 回复最前 **大白话总结**（≤5 句，无分支/PR 号）。  
2. **计划 → 现状 → 还差 → 下一步**（四件分项）。  
3. **两张 PR**（Brief / 实现）链接与状态。  
4. **待 PO**：仅开放项；无则写「无」。

---

## 10. 文档刀完成定义（本 PR）

- [x] 本 Brief v1 落盘  
- [x] [HOME_LAYOUT.md](../HOME_LAYOUT.md) 切片表 **1d → 已合 #2033**；**Phase 2 → 待实现** + 链到本 Brief  
- [ ] PR 开向 `develop`，标题含 **Phase 2 Brief**  
- [ ] PR 描述贴：**四件锁死**、**Phase 3 / 1b–1d 不重开**、**§6 实现交接**  
- [ ] **无** `focus-tiger/src/` 改动  