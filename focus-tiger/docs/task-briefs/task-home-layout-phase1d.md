# Task Brief：首页重设计 · Phase 1d（精灵让位 · Support 可点 · 冷启动顺序）· v1

> **版本**：v1  
> **状态**：待开工（纯实现刀；本文件为文档刀产出）  
> **类型**：运行时代码（`homeLayoutV2` **仍默认关**）  
> **分支**：`feature/home-layout-v2-1d`（从**最新 `origin/develop`** 切出；须含已合 [#2027](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2027) Phase 1c）  
> **前置**：[HOME_LAYOUT.md](../HOME_LAYOUT.md)（精灵层/冷启动/叠层不变量 · Phase 1–3 切片）· [HOME_INVENTORY.md](../HOME_INVENTORY.md)（H-09–H-11、H-79–H-93 冷启动行）· [Z_INDEX.md](../Z_INDEX.md)（Support 遮罩/模态层级）· [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) · [task-home-layout-phase1b.md](./task-home-layout-phase1b.md) · [task-home-layout-phase1c.md](./task-home-layout-phase1c.md)（§1 边界 + §5「交给 1d」）· [task-cold-start-first-scene-audit.md](./task-cold-start-first-scene-audit.md) · [cold-start-first-scene-audit-inventory.md](../cold-start-first-scene-audit-inventory.md)（E01–E14 索引与 gate SSOT）  
> **已合参考**：[#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005)（1a）· [#2019](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2019)（1b）· [#2027](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2027)（1c 右栏预览 H-55/H-56 + 倾诉闸）

**与本 Brief 无关**：站内通知、T112、T113、T114、#2010——实现与测试不得混入通知入口或 H-94 相关改动。

**文档刀约定（本 PR）**：同 PR 在 [HOME_LAYOUT.md](../HOME_LAYOUT.md) Phase 1–3 切片表将 **1d** 标为 **待实现** 并链到本 Brief；**1c** 标为已合 #2027。实现刀合入时再更新 task-entries / 切片表状态，不必等第二份文档 PR。

---

## 大白话总结（先看这段）

1. Phase 1c 合入后，v2 打开时右栏玻璃预览行更多了；宽屏三列时阿寅的脸不能被左右卡片挡住，摸头热区仍是现在的透明按钮，不新造第二层精灵。
2. **这一刀（1d）**专注三件事：**精灵让位**、右上 **Support（H-11）**与五张付费卡路径仍可点且不被右栏/玻璃卡盖住、**冷启动 E01–E14（含顺序）**在 v2 开/关下都不因 DOM 重排而乱序。
3. **只改空闲布局容器与样式/叠层契约**；**禁止**改冷启动 boot 队列、`spriteChannelArbitration`、`FIRST_CARD_DEFER_PRIORITY` 或仲裁优先级。若验收发现 gap → **另开 fix PR**，不吞进 1d 大修。
4. **开关关 = 今天**；不默认打开 v2；不接 Phase 2 左栏聚合数字、底旅程条、纪念物强化、H-78。
5. **不重开** 1b/1c 功能接线（主 CTA、H-55 预览、菜单代理等）；不删 H-09 ⋯ / H-10 抓手。

---

## 0. 背景（#2027 handoff · 必须承接）

| 参照 | 含义 |
|---|---|
| **#2027 实现范围** | v2 开时右栏预览走 `proxyMenuItem` / `openMenuGroup`（H-55、可选 H-56、H-21 倾诉闸、H-23/24/22 组预览）；`homeLayoutV2` **仍默认关** |
| **#2027 → 1d** | 精灵让位、Support FAB 未被挡、冷启动 **E01–E14** 全量复核 |
| **方向锁** | [HOME_LAYOUT.md](../HOME_LAYOUT.md) §「精灵层」「叠层仲裁」「冷启动第一幕」：≥900 三列；热区保持透明按钮；v2 只改空闲布局容器，启动队列函数不动 |
| **受保护路径** | `.cursor/rules/00-protected-paths.mdc`：`#yin-support-fab`、`#yin-support-modal`、五卡 CTA、`npm run test:payment-contract` |

---

## 1. 切片边界：1d vs Phase 2（对照 [HOME_LAYOUT.md](../HOME_LAYOUT.md) §「Phase 1–3 切片」）

| 片 | 本 Brief 是否包含 | 范围摘要 | 理由 |
|---|---|---|---|
| **1d（本刀）** | **是** | ① **精灵让位**：v2 开、桌面 **≥900** 三列时，`#sprite-stage` 脸区不被 `#ft-home-v2-left` / `#ft-home-v2-right` 及右栏玻璃预览矩形遮挡；**480–899** / **≤479** 不硬挤三列挡脸；横屏矮窗沿用既有退化 ② **H-11**：`#yin-support-fab` 顶栏可点、可见；打开后五卡路径与 `supportPaidCardPresentation` 不变；右栏玻璃卡 **`bringGlassCardToFront` 不得**把 `#yin-support-modal` inline 压到遮罩下（对齐 [Z_INDEX.md](../Z_INDEX.md)） ③ **冷启动**：E01–E14 核对清单在 **v2 关 / v2 开**各跑一轮；只验布局容器未破坏门闩与顺序；**不改** boot 队列函数 ④ 必要时增量 CSS/布局微调 + **撤掉即红的**回归测（精灵重叠、payment-contract、冷启动相关 e2e/单测） | 1b/1c DOM 稳定后的聚焦验收；与方向锁 1d 行一致 |
| **Phase 2** | **否** | 左栏读 `resolvePracticeAggregate()`；`#ft-home-v2-journey` 接 H-03 底条；H-25 纪念物预览强化；有收藏才 H-78 | 聚合未接前禁止写「累计」；禁止第二根进度条 |
| **Phase 3** | **否** | 呼吸与转场；**默认打开** `homeLayoutV2`；删被替代旧排法 | 须 PO 在 QA 树点过 v2 |

**本刀明确不做（亦不归 Phase 2）**：

| 不做项 | 说明 |
|---|---|
| 重开 1b/1c | H-05 上次练习、「换一种」、H-42、H-12、H-34、右栏 H-55/H-56 预览接线、倾诉闸 `_syncConfideRow` 逻辑 |
| 删逃生舱 | H-09 ⋯、H-10 抓手 |
| 通知线 | H-94 / T112–T114 / #2010 |
| Phase 2/3 | 左栏聚合数字、底旅程条、纪念物强化、默认开 v2、底栏四页签 |
| 冷启动大修 | 改 `resolveBootSpriteOccupancy`、`scheduleFirstCardOffers`、仲裁 tier；gap 另开 `fix/*` |
| 平行壳 | 不新建 `HomeThreeZoneV2`；改 `HomeThreeZoneUI` / `homeLayoutV2` / 现有宽窄壳 |

---

## 2. 范围细则

### 2.1 开关关 = 今天（硬闸）

与 [task-home-layout-phase1a.md](./task-home-layout-phase1a.md) §3、[task-home-layout-phase1c.md](./task-home-layout-phase1c.md) §2.1 相同：

- 不开 `ft-home-layout-v2` 时，首页行为与合入 #2027 后的 develop **一致**（含 ≥480 现网右栏规则）。
- 1a/1b/1c 既有单测与 e2e 对「开关关」的断言 **语义不变**。

### 2.2 精灵让位（核心）

| 视口 | 验收口径 |
|---|---|
| **≥900**（验收 1100×760、1280×800、900×800） | 三列时左/右区与 `#sprite-stage` 外接矩形 **不重叠**（**H-26** 摸头透明热区除外）；阿寅脸区在视觉上可辨认；右栏玻璃预览卡不横跨盖住舞台中心 |
| **480–899**（768×1024、480×800、899×800） | **不是**硬挤三列；预览在列表档；**不得**把 `#sprite-stage` 压到看不清脸（[RESPONSIVE_LAYOUT.md](../RESPONSIVE_LAYOUT.md)） |
| **≤479**（375×667、420 陪伴窗） | 上中下序；禁止三列 |
| **横屏矮窗** | 沿用现有退化：不画会挡住脸的侧栏，直接打开既有列表（[HOME_LAYOUT.md](../HOME_LAYOUT.md) 窄屏节） |

**铁律**（方向锁原文）：

- 新格子只在 `#sprite-stage` **周围**普通 DOM；不把卡片画进精灵图层。
- H-26 仍是 **透明按钮** 热区；**禁止**为让位新造第二层精灵或 PNG 序列叠层。

实现优先：**改 v2 下现有壳的 CSS / flex-grid / max-width / 预览行间距**，而非动 `emotionController` 或精灵 canvas。

### 2.3 Support · H-11 与付款五卡（核心）

| 项 | 规则 |
|---|---|
| **FAB** | `#yin-support-fab` / `[data-testid=yin-support-fab]` 在 v2 开时仍位于顶栏可点区域；不被 `#ft-home-v2-right`、右栏玻璃预览、左栏块 **遮挡或 `pointer-events: none` 误伤** |
| **入口** | 五张付费卡 **只**从 H-11 进（栖居、会员、请茶、Pro、加购）；不进 ⋯ 菜单（[HOME_INVENTORY.md](../HOME_INVENTORY.md) H-11） |
| **模态层级** | `#yin-support-backdrop` / `#yin-support-modal` 以 [Z_INDEX.md](../Z_INDEX.md) 为准；`glassCardDeck` 的 `GLASS_CARD_KEEP_STYLESHEET_Z` **豁免** `#yin-support-modal`——不得 inline 18/19 落到遮罩下 |
| **不变量** | 已购淡化、`supportPaidCardPresentation.js`、各 `create-*-checkout-session` 路径 **不改语义** |

**必跑**：`cd focus-tiger && npm run test:payment-contract`（进 smoke / `test:pr-smoke`）。

### 2.4 冷启动 E01–E14（顺序回归 · 只验不改队列）

**原则**：[HOME_LAYOUT.md](../HOME_LAYOUT.md) — H-79–H-93 先后不因三列 DOM 重排而变；**v2 只改空闲布局容器**；boot / defer / 仲裁 **本刀不碰**。

**核对清单**（名称与 owner 以 [cold-start-first-scene-audit-inventory.md](../cold-start-first-scene-audit-inventory.md) 与 gate SSOT 为准；**E15 目标问答**属 defer 队，布局刀 **不断言改 E15 逻辑**，但 1d 全量回归须与改前 **同等** 不因 v2 DOM 恶化）：

| ID | 名称 | 层 | 1d 回归要点（v2 关 **且** `?homeLayout=v2` 各跑代表场景） |
|---|---|---|---|
| **E01** | Checkout 付款回跳致谢 | A 精灵 | 仍压过深夜披毯；不因 v2 body 类改变致谢精灵 |
| **E02** | 吹花欢迎情绪 | A | 仍压过 wellness 清晨/深夜 |
| **E03** | Wellness 清晨苏醒 | A | 时钟 band 行为不变（可标 pending 时段，但不因 v2 引入新挡脸） |
| **E04** | Wellness 深夜披毯进睡 | A | boot `allowEnterDormant` 规则不变 |
| **E05** | 欢迎池（书/点头） | A | 日限与池行为不变 |
| **E06** | Expand A 深夜 DORMANT | A | welcome 已用后深夜规则不变 |
| **E07** | 默认 Idle 闭目 | A | 兜底仍为 idle |
| **E08** | 吹花白玉气泡 | B defer | 仍在 E02 之后队首；不被 v2 容器挡住点击 |
| **E09** | Five Moments Compass | B defer | defer 顺位不变（已知 inventory gap 不本次修，但 **不得因 v2 更差**） |
| **E10** | Wellness 免责首卡 | B | `?wellnessFirst=1` 路径不变 |
| **E11** | 额头摸头发现提示 | C | 吹花气泡可见时仍不出；摸头热区（H-26）仍可用 |
| **E12** | 提醒横幅 + 鹦鹉 | 卫星 | 与 11 项互斥记录不变；**不**在 1d 修鹦鹉 gap |
| **E13** | Onboarding auto hints | 卫星 | 不因 v2 顶栏/右栏多出一层挡 hint |
| **E14** | Purpose / Privacy 卡 | 卫星 | 手动路径仍 block 首卡 |

**跑法（实现刀）**：

1. **v2 关**：清库或 `?product=1` 冷启动代表路径 + 现有 SCENARIO_TESTS 锚（场景 **AD**、**V**、wellness、smoke 冷启动抽样）——与 #2027 前同等绿。
2. **v2 开**：同上 URL 加 `&homeLayout=v2`；**同一** E01/E02/E04/E05/E07/E08/E11 等已有 e2e 须过或增量等价测。
3. 使用仓库既有 helper（如 `e2e/helpers/cold-start-overlay.js`）与 `home-layout-v2-1c.spec.js` 模式；**禁止**为过测改 `scheduleFirstCardOffers` 顺序。
4. 若发现 **gap**（非 v2 引入）：登记 issue / fix Brief；**禁止**在 1d PR 扩大为冷启动重构。

---

## 3. 验收口径（视口 · 锁死）

| 视口 | 用途 |
|---|---|
| 1100×760 · 1280×800 | 桌面三列 + 脸可见 + Support FAB + 右栏不挡舞台 |
| 900×800 · 899×800 | 三列断点两侧 |
| 768×1024 · 480×800 | 平板档不硬挤挡脸 |
| 375×667 · 420×720 | 手机 / 陪伴窗 |

**完成定义**：

- [ ] 开关关 = 今天；开关开 = §2.2–2.4
- [ ] §1 不做项零违反
- [ ] `npm run test:payment-contract` + 冷启动相关 e2e/单测 + smoke / `test:pr-smoke` 绿
- [ ] 若有精灵重叠断言：撤掉让位 CSS 则测试 **变红**（说明测的是真行为）
- [ ] PR 描述：**任务 ID** `home-layout-v2-1d`、**交给 Phase 2**（底条、聚合、H-25/H-78）、本 Brief 链接
- [ ] 更新 `task-entries/`（实现 PR）；**不要求**本实现 PR 改 `GLOSSARY.md`

---

## 4. 测试清单（实现刀）

| 类别 | 命令 / 文件 |
|---|---|
| 付款契约 | `npm run test:payment-contract` |
| 首页 v2 结构 | `homeLayoutV2.test.js`、`HomeThreeZoneUI.test.js`（开关关语义不变 + v2 让位增量） |
| 1c 右栏回归 | `e2e/home-layout-v2-1c.spec.js` |
| 冷启动 | 场景 AD/V、wellness、现有 cold-start e2e；**新增**仅当覆盖「v2 开 + 脸/首卡不被挡」且撤修复会红 |
| 推送前 | `npm run test:e2e:smoke` 或仓库 `npm run smoke:required` |

---

## 5. 给实现刀的交接清单（开工首日）

1. `git fetch` + 基于含 **#2027** 的 `origin/develop` 切 `feature/home-layout-v2-1d`。
2. 读 [#2027](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2027) diff：`HomeThreeZoneUI.js`、`homeLayoutV2` 样式、右栏玻璃预览 DOM。
3. 读 [HOME_LAYOUT.md](../HOME_LAYOUT.md) 精灵层/叠层/冷启动三节；读 [Z_INDEX.md](../Z_INDEX.md) Support 行与 `glassCardDeck` 豁免。
4. 用 DevTools 量 `#sprite-stage` vs 左/右容器 `getBoundingClientRect()`（≥900 v2 开）；修 CSS 直至不重叠。
5. 点 Support FAB → 五卡 CTA 可点；跑 `test:payment-contract`。
6. 冷启动：E01–E14 表 §2.4，`?product=1` 与 `?product=1&homeLayout=v2` 各跑一轮。
7. 推送前 smoke；PR 正文写 **交给 Phase 2**。
8. **不要**默认打开 `homeLayoutV2`；**不要**合 `main`（走 develop PR）。

---

## 6. QA 步骤（PO · 最短）

1. `?homeLayout=v2&product=1`，桌面 1100：看脸不被左右卡挡住；点摸头热区仍有效。
2. 点右上 Support：模态在五卡之上，Subscribe / 会员 / 栖居 / 请茶 可点（或已购淡化符合预期）。
3. 清库冷启动（无 v2）：第一印象与改前一致（吹花/欢迎/睡态规则）。
4. 同上开 v2：冷启动顺序 **感官上** 无「先出卡后被挡」「脸被右栏预览遮住」。
5. 关 v2：与步骤 3 一致。
6. 899 宽：不是三列硬挤；480 列表档脸仍清晰。

---

## 7. 交付与流程

- **文档刀**：本文件 + [HOME_LAYOUT.md](../HOME_LAYOUT.md) 切片表指针；PR `--base develop`；**无** `focus-tiger/src/`。
- **实现刀**：单 PR 优先；过大可拆 ① 精灵让位 CSS ② Support/z-index ③ 冷启动 e2e，但每片保持 **开关关 = 今天**。

---

## 8. 汇报格式（实现会话）

1. 回复最前 **大白话总结**（≤5 句，无分支/PR 号）。  
2. **计划 → 现状 → 还差 → 下一步**（让位 / Support / 冷启动 / 测试分项）。  
3. **待 PO**：仅开放项；无则写「无」。  

---

## 9. 文档刀完成定义（本 PR）

- [x] 本 Brief v1 落盘  
- [x] [HOME_LAYOUT.md](../HOME_LAYOUT.md) 切片表 **1d → 待实现** + 链到本 Brief；**1c → 已合 #2027**  
- [ ] PR 开向 `develop`，标题含 **Phase 1d Brief**  
- [ ] PR 描述贴：**1d vs Phase 2 边界**、**E01–E14 清单摘要**、**§5 实现交接**  
- [ ] **无** `focus-tiger/src/` 改动  