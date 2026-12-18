# Task Brief：Your Focus 与人机共修节律线

> **状态**：**K0 方向锁已合入本 Brief 同名 PR** · **运行时未开工**  
> **类**：**B 类**（首页左栏下区 + 底栏节律线 + 三语文案）— PO 已锁 2026-12-18 语义；**刀 1 起方可写 `src/`**  
> **方向锁**：[`GROWTH_JOURNEY.md`](../GROWTH_JOURNEY.md) · 实现说明 [`GROWTH_JOURNEY_IMPLEMENTATION.md`](../GROWTH_JOURNEY_IMPLEMENTATION.md)  
> **布局冻结**：[`HOME_LAYOUT.md`](../HOME_LAYOUT.md) · 设计冻结 Brief · **不得**拆底栏为两层  
> **章程**：[`GROWTH_METRICS_CHARTER.md`](../GROWTH_METRICS_CHARTER.md)（不新造终身天数计数器）  
> **关联**：GitHub #1520

---

## 0. 大白话总结

用户自己选「想从哪里开始」练，五个主题随时可改，不和「和寅一起坐了多久」混成一条线。底下那条还是共修时间慢慢往前走，四个老门槛改成「一起坐久了」的里程碑叫法。这一份只把规矩写死；代码分两刀：先数据和备份，再首页界面和三语字。

---

## 1. 目标与核心锁（不可改）

- 开头原则（**不进 UI slogan**）：成长不是走到多远，而是学会如何更深地生活。
- 三类数据分开：**focusStage** · 练习分钟/天数 · 反思（本轮仅预留字段位）。
- Your Focus 五阶段文案与「你想从哪里开始？随时可改」见方向锁表。
- 底栏单层 **人机共修节律线**：35 / 360 / 720 / 2160 → First steps … Long companion（三语刀 2 定稿可微调）。
- 不解锁功能、非等级、Integrated 无满格奖励；久不练不改变 Your Focus。

---

## 2. 数据与迁移（刀 1 交付要点）

| 项 | 规格 |
|---|---|
| `focusStage` | 新键；`null` 或五段之一；用户可任意改 |
| 老用户迁移 | 一次性从现网分钟→阶段函数写入初值，标记可改 |
| `furthestMilestone` | 节律最远刻度；导入 `max`；兼容读 `growthJourneyStageFloor` |
| 备份 | `focusStage` + 最远里程碑与莲花/练习备份 **同一条数据线** |
| 反思 | schema 可预留 `reflection`；**无 UI** |
| 章程/registry | 拆分 presentation 行；persona 改断言 focusStage vs 节律线 |

---

## 3. 首页布局约束

- Your Focus：左栏 **WHERE YOU ARE** 卡 **内下区** + 细分隔线 + 点击浮层五选一。
- 节律线：`#ft-home-v2-journey` 现有单层 strip；与左栏 **不是两套分钟算法**。
- 不弹窗强制、不叠冷启动四选卡；未选态无高亮、无「You are here」。
- 中文底栏五标签英文化 → **刀 2**（`home-layout-v2-design-freeze.json`），K0/K1 不改 JSON。

---

## 4. 刀 1 · 数据 / 迁移 / 备份（≤10 行）

| | |
|---|---|
| **输入** | 本 Brief + K0 锁；现网 `growthJourneyStageFloor` / 阶段函数；备份白名单 registry |
| **交付** | `focusStage` 读写；迁移脚本或首次读取迁移；furthestMilestone 语义；备份导入导出；registry + persona 测试更新 |
| **边界** | 不改首页 DOM/CSS；不改 locale 用户可见句（除测试桩）；不动付款/叠层 |
| **验收** | `audit:growth-metrics` 绿；迁移后老用户 focusStage 等于旧阶段名映射；里程碑导入 max 行为单测 |

---

## 5. 刀 2 · UI / 三语文案（≤10 行）

| | |
|---|---|
| **输入** | 刀 1 已合 `develop`；`GROWTH_JOURNEY_*` locale；HOME v2 Where 卡 + journey strip 锚点 |
| **交付** | Where 卡下区 + 选择浮层；底栏节律里程碑展示；去掉 V1「分钟推 Your Focus」接线；底栏中文标签；可选首次练完轻提示 |
| **边界** | 不破 v2 冻结布局；不拆底栏两层；不改 `scoreFormula`；受保护路径若动共享层须 `test:payment-contract` |
| **验收** | `/?product=1`（及 `homeLayoutV2` 默认开）桌面 ≥900 + 375：未选态轻提示；选人可改；节律线随练习增长；无「你在这里」在未选态；三语关键句可读 |

---

## 6. 产品壳验收要点（刀 2）

- `/?product=1` Idle 首页：左 Where 卡见 Your Focus 区；底栏见节律线（非第二套 Begin–Integrated 阶段名）。
- `?homeLayout=off`：旧首页行为不恶化（若仍显示旅程，不与 K0 文案矛盾——最小改动或隐藏待产品拍板）。
- 详情 Growth 卡：Your Focus 与节律线分工可见；无矛盾「高水位阶段」文案。

---

## 7. 不许碰

| 类别 | |
|---|---|
| K0 PR | 仅 `.md` |
| 刀 1/2 默认 | 不新造终身天数；不把 focusStage 当解锁；不改共修纪念画门槛错开规则 |
| 除非另 PR | `TASKS.md` 大改、Samatia 改名、Inner Mirror 反思 UI |

---

## 8. 本 Brief 刀（K0）验收

- [x] `GROWTH_JOURNEY.md` 按 2026-12-18 锁重写  
- [x] `GROWTH_JOURNEY_IMPLEMENTATION.md` 冲突段标注刀 1/2  
- [x] 本文件写明两刀输入/边界/验收  
- [ ] 刀 1/2 未声称已完成  