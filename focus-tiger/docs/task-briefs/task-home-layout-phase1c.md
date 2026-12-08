# Task Brief：首页重设计 · Phase 1c（右栏预览接线 + 倾诉闸陪伴行）· v1

> **版本**：v1  
> **状态**：待开工（纯实现刀；本文件为文档刀产出）  
> **类型**：运行时代码（`homeLayoutV2` **仍默认关**）  
> **分支**：`feature/home-layout-v2-1c`（从**最新 `origin/develop`** 切出；须含已合 [#2019](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2019) Phase 1b）  
> **前置**：[HOME_LAYOUT.md](../HOME_LAYOUT.md)（方向锁 · 右栏职责 · Phase 1–3 切片）· [HOME_INVENTORY.md](../HOME_INVENTORY.md)（H-20–H-25、H-55、H-56、H-14/H-21/H-43）· [HOME_LAYOUT_OPEN_ITEMS.md](../HOME_LAYOUT_OPEN_ITEMS.md)（T0-1b-5 右栏陪伴行）· [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) · [task-home-layout-phase1b.md](./task-home-layout-phase1b.md)（§1 边界 + §5「交给 1c」）  
> **已合参考**：[#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005)（1a 骨架）· [#2019](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2019)（1b 主 CTA / 左中分区；**未**接右栏 H-55 第一行）

**与本 Brief 无关**：站内通知、T112、T113、T114、#2010——实现与测试不得混入通知入口或 H-94 相关改动。

---

## 大白话总结（先看这段）

1. Phase 1b 在 v2 打开时，已经把「左状态、中阿寅+主钮、右预览列」读起来像一张桌面；但右栏在**倾诉关着**时还没有「安静地在一起」那一行，第一眼容易落到静礼，不像「有人在陪」。
2. **这一刀（1c）**只改右栏（及 v2 下等价的入口列表）：预览按钮必须和菜单里同一套动作对齐；倾诉关时第一行接 **H-55**，可跟一行较小的 **H-56**；倾诉开时仍是 **H-21**；闸关不留空钮。
3. **开关关着时首页仍与今天一致**；不默认打开 v2、不动底旅程条、不改左栏主 CTA / 补登 / 声音 / 呼吸（1b 已做）。
4. 切换完成前：点预览进去的完整能力，**⋯ 里对应菜单行仍保留**；H-09 ⋯、H-10 抓手不删。
5. 精灵让位、付款遮挡、冷启动全量复核留在 **1d**；成长数字、底条、纪念物强化留在 **Phase 2**。

---

## 0. 背景（产品负责人原话 · 必须遵守）

| 参照 | 含义 |
|---|---|
| **右栏职责** | [HOME_LAYOUT.md](../HOME_LAYOUT.md) 三区表：陪伴与轻预览；倾诉开 → 第一行 H-21；倾诉关 → 第一行 **H-55**，其后 H-23、H-24、H-22、H-25（顺序以总账与 PO 示意图为准） |
| **T0-1b-5** | [HOME_LAYOUT_OPEN_ITEMS.md](../HOME_LAYOUT_OPEN_ITEMS.md)：倾诉关时右栏第一行 **(a) H-55**；H-56 可次要；**禁止**用 H-22 静礼顶替陪伴；接线在 **1c** |
| **#2019 handoff** | 右栏 H-55（倾诉关第一行）**不在 1b**；`#ft-home-v2-journey` **仍空**；1c **不得**默认打开 v2 |
| **总账** | 预览行必须接到与菜单相同的 `proxyMenuItem` / `openMenuGroup` / 公开面板 API（见 [HOME_INVENTORY.md](../HOME_INVENTORY.md) 各 H-ID「点击去向」列） |

---

## 1. 切片边界：1c vs 1d vs Phase 2（对照 [HOME_LAYOUT.md](../HOME_LAYOUT.md) §「Phase 1–3 切片」）

| 片 | 本 Brief 是否包含 | 范围摘要 | 理由 |
|---|---|---|---|
| **1c（本刀）** | **是** | ① v2 开时右栏预览按总账接到**现有菜单动作**（H-21–H-25 + 新增/显式 H-55、H-56 预览行）② 倾诉关：第一行 **H-55** → `quietTogetherPanelUI.openPanel`（或 `wide.proxyMenuItem('quiet-together')` 等等价、与菜单同路径）③ H-56 可作**次行**；倾诉关时**不得**当唯一陪伴主角 ④ 倾诉开（`?confide=1` 等）：H-21 仍作陪伴第一行；`_syncConfideRow` / 闸关**不留空按钮**（既有规则）⑤ 切换完成前：右栏点进的完整页，**⋯ 菜单行仍留** ⑥ `#ft-home-v2-journey` **仍空/隐藏** ⑦ 改 `HomeThreeZoneUI` / 现有外壳；**不**新建 `HomeThreeZoneV2` ⑧ 断点不变：≥900 三列；480–899、≤479 上中下（右区在 v2 下列表档须含同等预览行） | 与方向锁 1c 行、1b §5 交接一致；接线面与倾诉闸耦合，单独立项 |
| **1d** | **否** | 精灵让位、Support/付款钮未被挡、冷启动 E01–E14（含顺序）复核 | DOM 在 1b/1c 稳定后做聚焦验收；若本 PR 仅顺带 CSS 让位，PR 标「1d 预演」不扩 scope |
| **Phase 2** | **否** | 左栏读 `resolvePracticeAggregate()`；底部条接 H-03；纪念物预览 H-25 强化；有收藏才 H-78 | 聚合未接前禁止写「累计」；禁止第二根进度条 |
| **Phase 3** | **否** | 呼吸与转场；**默认打开** `homeLayoutV2`；删被替代旧排法 | 须 PO 在 QA 树点过 v2 后才开 |

**合并顺序建议**：1b（已合 #2019）→ **1c** → 1d → Phase 2。1c 与 1b **不得**在同一实现 PR 重开主 CTA / H-42 / H-12 / H-34 范围。

---

## 2. 范围 · 右栏与预览（v2 开 / 关）

### 2.1 开关关 = 今天（硬闸）

与 [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) §3、[task-home-layout-phase1b.md](./task-home-layout-phase1b.md) §2.1 相同：

- 不开 `ft-home-layout-v2` 时，**不**为 H-55/H-56 改变现网右栏 DOM 顺序（现网无 H-55 预览行——行为与合入前一致）。
- 现有 `HomeThreeZoneUI` 单测与 e2e 对开关关的断言 **语义不变**。
- 480 抽屉 / 宽屏 ⋯ 边界 **不改**。

### 2.2 开关开 = 右栏预览接线（核心）

在 [#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005) + [#2019](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2019) 基础上，本刀 **必须** 达到：

| 区 / 档 | 容器 | 1b 现状 | 1c 目标 |
|---|---|---|---|
| 右（桌面 ≥900） | `#ft-home-v2-right` · H-20 `#ft-home-zone-memories` | H-21（随闸显隐）+ H-22–H-24 组预览 + H-25 槽 | **阅读序与动作对齐总账**（见 §2.3）；倾诉关时 **首行 H-55**；H-56 可选次行 |
| 右（平板/手机 v2） | 同上容器在列表档 | 预览并入底部列表 | **同一套预览行与点击**须在列表档可见（顺序可列表化，但 H-55 规则不变） |
| 底 | `#ft-home-v2-journey` | 空、隐藏 | **仍空/隐藏**——不接 Phase 2 底条、不接 H-78 |

**断点**（不变）：三列 **≥900**；**480–899** 上中下；**≤479** 手机序；**不改** 480 抽屉 / 宽屏 ⋯（[RESPONSIVE_LAYOUT.md](../RESPONSIVE_LAYOUT.md)）。

**不变量**（沿用 1a/1b）：玻璃/配色、`Z_INDEX.md`、冷启动 E01–E14、叠层逃生（H-09/H-10）、精灵层铁律、付款受保护路径、`npm run test:payment-contract`。

### 2.3 右栏行级规则（H-ID · 锁死）

实现以 [HOME_INVENTORY.md](../HOME_INVENTORY.md) 为准；下表为 Brief **锁定**验收口径。

| 顺序（倾诉关 · 建议） | H-ID | 预览 testId（建议沿用/新增） | 点击去向（必须与菜单一致） | 可见闸 |
|---|---|---|---|---|
| **1** | **H-55** 安静地在一起 | `ft-home-preview-quiet-together`（或等价） | `quietTogetherPanelUI.openPanel()` **或** `wide.proxyMenuItem('quiet-together')`（须与 ⋯ 同效果，禁止新第三套面板） | 倾诉关时 **显示**（偏好缺省参加；`focus-tiger.quiet-together.v1`） |
| **2（可选）** | **H-56** 同心圆 | `ft-home-preview-focus-circle` | `focusCirclePanelUI.openPanel()` **或** `proxyMenuItem('focus-circle')` | `isFocusCircleClientEnabled`；**次要**行，非唯一主角 |
| — | H-23 Records | `ft-home-preview-records` | `openMenuGroup('MENU_GROUP_RECORDS')` | 已有 |
| — | H-24 Practice & moments | `ft-home-preview-practice` | `openMenuGroup('MENU_GROUP_PRACTICE')` | 已有 |
| — | H-22 Quiet gifts | `ft-home-preview-inspiration` | `openMenuGroup('MENU_GROUP_INSPIRATION')` | 已有；**倾诉关时不得在视觉上顶替 H-55 的「陪伴第一行」** |
| 槽 | H-25 纪念物 | `#ft-home-memorabilia-slot` | 现有 `HomeMemorabiliaSlotUI` | 有物才显 |

**倾诉开**（`shouldShowConfideEarChrome` 为真，如 `?confide=1`）：

| 顺序 | H-ID | 说明 |
|---|---|---|
| **1** | **H-21** | `ft-home-preview-confide` → `proxyMenuItem('confide')`；与 H-14 快捷、H-43 菜单行并存规则不变 |
| 其后 | H-55 / H-56 | 可仍在菜单；预览列是否重复展示 H-55 **以不破坏「第一行是倾诉」为准**（默认：H-21 第一，H-55 不作为第一行替代 H-21） |

**闸关不留空按钮**：H-21 `hidden` 时**不得**留不可点占位或空壳按钮；由 H-55（倾诉关）或 H-21（倾诉开）占满「陪伴第一行」语义（[HOME_INVENTORY.md](../HOME_INVENTORY.md) H-21 行）。

**H-14**：耳快捷不在本刀改挂载策略（#1997 默认关）；本刀只保证右栏预览与菜单动作一致。

### 2.4 菜单行保留（切换完成前）

[HOME_LAYOUT.md](../HOME_LAYOUT.md) 总账：H-41、H-43、H-46、H-55、H-56 等「点进去才是完整页」的项——**在 v2 成为默认之前**，⋯ 中 `quiet-together`、`focus-circle`、`confide` 等行 **仍保留**。本刀 **禁止** 以「预览已接」为由删菜单行。

### 2.5 与 1b 的交界（勿重开）

以下 **已属 1b（#2019）**，1c **只读、不改行为**：

- H-05 上次练习 / 「换一种」/ H-06–H-08 标签字
- H-42 左栏补登行
- H-12 顶栏声音空闲路径
- H-34 一分钟呼吸白名单与 `openDurationPicker`
- 左/中 v2 分区可读与 `#ft-home-v2-left/center` 落位

若发现 1b 缺陷，**另开 fix PR**，不在 1c scope 顺手大修。

---

## 3. 明确不做（本刀）

- **不** 改 `homeLayoutV2` **默认值**（仍关）；不删旧布局、不默认 v2。
- **不** 做 Phase 2：左栏聚合/累计文案、底部旅程条内容、`#ft-home-v2-journey` 接 H-03、H-78 收藏条。
- **不** 加底栏 Home / Practice / Journey / Yin 四页签。
- **不** 删 H-09 ⋯、H-10 抓手。
- **不** 改成长公式、`scoreEligibleLifetimeMinutes`、H-03 数据来源。
- **不** 用 H-22 静礼**顶替**倾诉关时的陪伴第一行（T0-1b-5 **(a)**）。
- **不** 重开 1b 范围：主 CTA / last-home-practice / H-42 / H-12 / H-34 / 中轴结构大改。
- **不** 做通知入口（H-94 / T113）、Inner Mirror、T112–T114、#2010。
- **不** 新建平行 `HomeThreeZoneV2`；**不** 改示意图扁平米色全局皮肤。
- **不** 在本刀删 ⋯ 菜单行或改倾诉全局挂载策略（除非 PO 另开 Brief）。

---

## 4. 测试与验收

### 4.1 视口（与 1a/1b 一致 + 右栏）

| 视口 | 用途 |
|---|---|
| 1100×760 · 1280×800 | 桌面三列 + 右栏阅读序 |
| 900×800 · 899×800 | 断点两侧 |
| 768×1024 · 480×800 | 平板档列表含 H-55 |
| 375×667 · 420×720 | 手机 / 陪伴窗列表 |

### 4.2 单测 / 组件测

- `HomeThreeZoneUI.test.js`：
  - 倾诉关（mock `shouldShowConfideEarChrome` → false）：列表 **首行** 为 H-55 预览，`onClick` 调 `proxyMenuItem('quiet-together')` 或注入的 `openQuietTogether`；**无**空 confide 占位。
  - 倾诉开：首行 H-21 可见；H-55 不为第一行（或与产品锁定的叠放规则一致）。
  - H-22–H-24 仍 `openMenuGroup`；H-56 在 client enabled 时存在且次要（可选 assert 顺序在 H-55 之后）。
- 开关关：现有断言 **不变**。
- 若窄屏列表由另一模块渲染：同等行为的最小源扫描或单测（避免只测宽屏）。

### 4.3 e2e

- `?homeLayout=v2&product=1`：倾诉关默认 → 右栏/列表 **第一陪伴行**可点 → 安静在一起面板可见（与菜单 `quiet-together` 路径一致）。
- `?homeLayout=v2&product=1&confide=1`：第一行倾诉预览可点；闸行为与改前一致。
- 回归：1a/1b 结构断言（三列 ≥900、899 非三列）、冷启动抽样、`npm run test:payment-contract`。
- **禁止**假关：闸关时不断言「confide 预览可见」。

### 4.4 QA 步骤（PO · 最短）

1. `?homeLayout=v2` + `?product=1`，桌面 1100，**无** `confide=1`。
2. 看右栏：**第一行**像「安静地在一起」，不是静礼；点开行面板。
3. 若有同心圆：在下一行或更小，不像唯一陪伴。
4. 点 Records / 时刻 / 静礼预览 → 与 ⋯ 打开同组一致。
5. 加 `&confide=1` 重开：第一行像倾诉；无空钮。
6. 关 v2：首页与改前一致（右栏仍无 H-55 预览行——与现网一致）。
7. ⋯ 里 quiet-together / confide / focus-circle **仍在**。

### 4.5 完成定义

- [ ] 开关关 = 今天；开关开 = §2.2–2.3 右栏规则
- [ ] §3 不做项零违反
- [ ] 单测 + e2e 增量 + `test:payment-contract` + smoke / `test:pr-smoke` 绿
- [ ] 更新 [HOME_LAYOUT.md](../HOME_LAYOUT.md)、[HOME_INVENTORY.md](../HOME_INVENTORY.md) 受影响行（H-55/H-56 预览状态；1c 运行备注）
- [ ] PR 描述含 **任务 ID**（home-layout-v2-1c）与 **给 1d 的交接**
- [ ] PO QA 点过 v2 倾诉开/关后，再开 **1d**

---

## 5. 给实现刀的交接清单（开工首日）

1. `git fetch` + 基于含 **#2019** 的 `origin/develop` 切 `feature/home-layout-v2-1c`。
2. 读 [#2019](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2019) diff + `HomeThreeZoneUI.js`：弄清 `_build` 列表顺序、`_syncConfideRow`、`wide.proxyMenuItem` / `openMenuGroup` 注入点。
3. 读 `idleChromeOrchestration.js` / `main.js` 中 `quiet-together`、`focus-circle` 的 **菜单代理**与 `quietTogetherPanelUI.openPanel`，预览 **必须**走同一路径。
4. 实现 H-55（及可选 H-56）预览 DOM + `_sync*` 与倾诉闸联动；locale：`QUIET_TOGETHER_MENU_LABEL` 及同心圆现有键，**不**新造产品名。
5. v2 平板/手机档：确认 `#ft-home-v2-right` 内列表仍含新行（`homeLayoutV2.js` 挂载逻辑）。
6. 推送前：`npm run test:payment-contract`、`npm run test:e2e:smoke`（或仓库要求的 smoke 别名）。
7. **交给 1d**：精灵舞台与右栏玻璃卡不挡脸、Support FAB 可点、冷启动全量 E01–E14 再走一轮；**交给 Phase 2**：底条、聚合数字、H-25/H-78 强化。

---

## 6. 点击反馈（B 类 · 0–1 秒）

| 交互 | 0–1 秒内用户应看到 |
|---|---|
| 点 H-55 预览 | 与 ⋯ → 安静地在一起 相同：面板开始打开（或菜单代理后的同等叠层）；无第二个加载 spinner |
| 点 H-56 预览 | 同心圆面板打开（client 关时行应隐藏或不可点，**禁止**点进空壳） |
| 点 H-21（倾诉开） | 倾诉流程与现网 `proxyMenuItem('confide')` 一致 |
| 点组预览 H-22–H-24 | 对应 ⋯ 组列表打开（浅遮罩 + 组 sheet，与 1a 一致） |

边缘：到达仪式进行中右栏隐藏规则 **不改**（`HomeThreeZoneUI.sync` 既有 `arrivalOpen`）。

---

## 7. 交付与流程

- 文档刀：本文件 + PR `--base develop`（**无** `focus-tiger/src/`）。
- 实现刀：单 PR 优先；过大可拆 ① H-55 + 闸联动 ② H-56 + 顺序/窄屏列表 ③ 测试，但每片保持 **开关关 = 今天**。
- 合入 develop 须 CI 绿；**不**在本刀默认打开 v2 或合 main。

---

## 8. 汇报格式（实现会话）

1. 回复最前 **大白话总结**（≤5 句，无分支/PR 号）。  
2. **计划 → 现状 → 还差 → 下一步**（右栏顺序 / H-55·H-56 / 倾诉闸 / 窄屏列表 / 测试分项）。  
3. **待 PO**：仅开放项或 QA 确认；无则写「无」。  
4. 技术细节后置。

---

## 9. 文档刀完成定义（本 PR）

- [x] 本 Brief v1 落盘  
- [ ] PR 开向 `develop`，标题含 **Phase 1c Brief**  
- [ ] PR 描述贴：**1c/1d/Phase 2 边界**、**H-55 规则**、**§5 实现交接**摘要  
- [ ] **无** `focus-tiger/src/` 改动