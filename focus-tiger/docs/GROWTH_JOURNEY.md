# Growth Journey — Your Focus 与人机共修节律线（方向锁）

> **原则（不当界面 slogan 使用）**：成长不是走到多远，而是学会如何更深地生活。
>
> **状态**：**2026-12-18 K0 方向锁**（Armstrong 锁定，不可更改）· 观察纸另见 [`PRACTICE_PAPER.md`](./PRACTICE_PAPER.md) · 首页 v2 落位见 [`HOME_LAYOUT.md`](./HOME_LAYOUT.md)  
> **从属**：`PRODUCT_POSITIONING.md` · `PRINCIPLES.md` · [`GROWTH_METRICS_CHARTER.md`](./GROWTH_METRICS_CHARTER.md)（不新造公式）  
> **实现切片**：[`task-briefs/task-growth-journey-your-focus.md`](./task-briefs/task-growth-journey-your-focus.md)（刀 1 数据 / 刀 2 UI）  
> **不是**：等级、经验值、健康评分、Yin Evolution、莲花朵数、七日热力图、连胜环

本锁只定「用户看见什么」与「哪一类已有数字驱动哪一块界面」。**K0 不改运行时**；现网若仍按旧规则接线，以 [`GROWTH_JOURNEY_IMPLEMENTATION.md`](./GROWTH_JOURNEY_IMPLEMENTATION.md) 中标注「以下代码行为将在刀 1 / 刀 2 调整」的段落为准，直至实现刀合入。

---

## 前提：三类数据彻底分开

| 类型 | 是什么 | 本锁怎么用 |
|---|---|---|
| **起点** | 用户自选的 **Your Focus**（`focusStage`，五阶段之一或未选） | 只表达「你想从哪里开始」，**不靠练习分钟推断** |
| **练习记录** | 客观分钟与天数（莲花池、`practice-days.v1` 等） | 驱动底栏 **人机共修节律线** 与详情事实行；**不**用来给用户定 Your Focus 阶段 |
| **反思** | 用户书写 | 本轮仅在数据结构可预留 `reflection` 字段位；问句与 UI 并入 **Inner Mirror** 线，**本轮不做** |

---

## 核心参数一 · Your Focus（你想从哪里开始？）

**提问口径**：「你想从哪里开始？随时可改」。**禁止**「你的水平 / 你达到了哪个阶段」。

**性质**：五条是可回访、可随时更改（含往回改）的**主题**，不是必须走完的终点；不做填充式进度；**Integrated** 不做满格奖励、不解锁任何功能；一段时间不练习**不改变**任何 Your Focus 显示。

### 五阶段（文案锁定）

*The Five Stages of Personal Growth · 个人成长的五个阶段 · 一条探索与实践的路径*

| # | English | 中文主题 | 释义（锁定） |
|---|---|---|---|
| 1 | **Begin** — Beginning the Journey | 愿意开始 | 愿意开始，重新认识自己。 |
| 2 | **Notice** — Awakening Awareness | 看见觉察 | 看见自己的情绪、念头和内在状态。 |
| 3 | **Practice** — Cultivating Practice | 持续练习 | 通过持续练习培养觉察。 |
| 4 | **Steady** — Finding Inner Steadiness | 内在安稳 | 在变化中逐渐找到内在安稳。 |
| 5 | **Integrated** — Living the Practice | 融入日常 | 让觉察和内在成长自然融入生活。 |

界面与知识库三语文案以 locale / Help Center 为准；**上表英文副标题与释义为 K0 锁**，刀 2 可补 ja 对等句，不得改义。

### 新用户默认（未选态）

- 五个节点**都不高亮**，**不写**「You are here / 你在这里」。
- 只展示一行轻提示：**「你想从哪里开始？随时可改」**。
- **不弹窗、不强制**；不与冷启动「今日方向」四选卡叠加。
- 用户可首次进入即主动点击选中一个高亮作为起点；亦可在**首次练习结束后**轻浮提示一次（刀 2 定交互细节）。

### 首页落位（不破首页 v2 冻结布局）

- 放在左侧 **WHERE YOU ARE** 卡片（`Where` 周格卡）**内部靠下**的独立区块，用细分隔线隔开、同风格。
- 点击弹出五阶段选择浮层 / 小框，供选择与随时修改。
- 该卡内**其余旧文案**本轮先不大改，留待后续再精简。
- 详情页 Growth Journey 卡可继续展示轨迹语义，但 **Your Focus 与底栏节律线分工**须与本锁一致（刀 2 接线）。

---

## 核心参数二 · 人机共修节律线（底栏）

- 首页底栏保持现有 **单层**布局与视觉骨架（`#ft-home-v2-journey` / `ft-home-v2-journey-strip`）**冻结**，不拆两层。
- 底栏**专门**承载「人机共修节律线」：只展示与寅同坐的**客观分钟**（及若展示则诚实的**天数窗口**），随练习增长。
- 现有 **35 / 360 / 720 / 2160** 分钟门槛**保留**，改作节律线上的 **四个里程碑**，**不再**称 Begin–Integrated，避免与 Your Focus 名实错位。

### 里程碑暂定名称（刀 2 可微调措辞，原则：描述「一起坐了多久」、不暗示修为）

| 计入分钟门槛 | English | 中文 | 日本語（暂定） |
|---:|---|---|---|
| **35** | First steps | 初坐 | はじめの歩み |
| **360** | Settling in | 渐熟 | なじむ頃 |
| **720** | Regular pace | 常伴 | いつもの時間 |
| **2160** | Long companion | 久伴 | 長い歩み |

节律线主进度以只增的 **`scoreEligibleLifetimeMinutes`**（展示与里程碑对齐）为准；详情「累计时间」可用 **`lifetimeMinutes`** 诚实展示真实累计。若界面展示「天数」，须按现有窗口诚实标明（见下节），不得伪装成终身天数。

---

## 核实：天数最多 90 条，不是终身

`resolvePracticeAggregate`（`src/core/practiceAggregate.js`）里三项不能混用：

| 字段 | 存在哪 | 会不会变少 | 驱动 Your Focus | 驱动节律线 |
|---|---|---|---|---|
| `practiceDayCount` | `practice-days.v1`，最多 **90** 条 | 记满后再写新练习日时会丢最旧一条 | **禁止** | 仅作诚实近况展示时需要窗口说明 |
| `score` | `practiceDayCount + floor(scoreEligibleLifetimeMinutes / 60)` | 会随 90 条窗口变化 | **禁止** | **禁止** |
| `scoreEligibleLifetimeMinutes` | 莲花池；每天最多 **180** 计入 | 日常只增 | **禁止** | **里程碑主进度** |
| `lifetimeMinutes` | 莲花池真实累计 | 只增 | **禁止** | 详情事实行，不用于 Your Focus |

结论：整条 `score` 不能当旅程位置。**Your Focus 只读 `focusStage`（用户选）**；**节律线只读计入分钟与最远共修里程碑**，不读 Your Focus。

**2026-10-03 核实（路径仍有效）**：计入分钟来自 `LotusPondStore.getScoreEligibleLifetimeMinutes()`；v3 旧账 grandfather 不因 90 条变少而下调。**Your Focus 不得**再由此分钟阈值推出阶段名。

备份写回更小莲花分钟时，**节律线展示**以恢复后账本为准，但 **最远共修里程碑**（见下）在导入时取较高者、只增不减，与分钟账诚实分层。

---

## 老用户连续性与备份

| 用户 | `focusStage` 初始值 |
|---|---|
| **已有计入分钟的老用户** | 取其**当前现网按旧规则算出的阶段**，标为可随时修改的起点（刀 1 迁移一次写入） |
| **新用户** | 空 / 未选 |

`focusStage` 随 **本机导出 / 重置白名单与云端备份**一起带走，与已拍板的 **「最远共修里程碑随备份带走」** 合并为**同一条数据线**（刀 1 一次做完）。

**最远共修里程碑**（`furthestMilestone` / 兼容旧键 `growthJourneyStageFloor` 等）：只记录共修节律线上**最远刻度**，只升不降；**不再**决定 Your Focus 选择或显示下限。

---

## 详情里用事实，不用能力分

1. **Your Focus**：展示用户所选阶段名；未选则轻提示，不用分钟插值冒充「在这里」。
2. **节律线 / 里程碑**：由 `scoreEligibleLifetimeMinutes` 与最远共修里程碑推导展示；不显示 raw 分钟强迫攀比。
3. **事实行**：只展示诚实存在的记录（`lifetimeMinutes` 等）；**不展示**会把 90 条窗口读成「终身倒退」的 `practiceDayCount` 大字。
4. **节奏条**：`practice-days` 日期点（最多 90 条）；允许看见断档；**Your Focus 不因断档改变**。

**去掉**：百分比、五维能力分、植物阶段名；莲花仍在园子里，朵数不写进 Your Focus。

**详情可展示莲花痕迹（保留）**：圆点 / 里程碑逻辑服从节律线，不是朵数。

---

## 四条写死（修订后）

1. **Your Focus 可随时改**；共修 **计入分钟** 与 **最远共修里程碑** 仍只增不减（导入取较高里程碑）。暂停不是退化，但**不再**用「阶段名不倒退」捆绑 Your Focus。
2. **不倒计时**。下一小步仍是温和具体句，不写「还有 12 天」。
3. **新用户未选态**：轻提示「你想从哪里开始？随时可改」，不是「起始 · 你在这里」，不是空 0% 条。
4. **阿寅只在跨过共修里程碑时说一次**「You came back again / 你又回来了」（相对节律线里程碑，不是 Your Focus 改名）。不每天署名；不另做庆祝动画取代 MilestoneGlow。

成长回答拆成两块：**Your Focus**（我想从哪里开始）· **人机共修节律线**（和寅一起坐了多久）。阿寅 / Evolution、七日热力图、连胜环、莲花、观察纸仍并存，本锁不合并它们。

---

## 刀 2（UI · 本实现旁支）

首页 v2 底栏四刻度改读共修节律里程碑；Where 卡下区 Your Focus 选择器；详情卡上方 Your Focus、下方节律线。中文底栏用「初坐 / 渐熟 / 常伴 / 久伴」。

## 刀 3（D5 底栏温和入口）

累计练习日 ≥ 3 后，单层底栏出现温和入口；点开四项菜单：刻度说明、莲花与练习印记、诚实补登、七日回顾与练习观察纸。不拆双层底栏，不新造终身计数器。

---

## 本版不做

经验值、排行榜、等级、五维雷达、成长倒退百分比、远程阶段门槛、用分钟**推断** Your Focus、Integrated 满格奖励或功能解锁、新的终身天数计数器、新的 `scoreFormula` 消费者。共修纪念画分钟门槛仍须错开 35 / 360 / 720 / 2160，见 [`CO_PRACTICE_GIFT_ART.md`](./CO_PRACTICE_GIFT_ART.md)。