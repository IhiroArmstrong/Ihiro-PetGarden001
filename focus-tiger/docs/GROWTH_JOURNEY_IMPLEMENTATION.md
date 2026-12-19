# Growth Journey — 实现说明（Your Focus · 共修节律线）

> **状态**：**2026-12-19 刀 2** 首页 v2 / 详情 / 旧首页旅程条改读共修节律里程碑 + Your Focus 选择器 · **2026-12-18 K0** 方向锁见 [`GROWTH_JOURNEY.md`](./GROWTH_JOURNEY.md)  
> **从属**：方向锁 · [`GROWTH_METRICS_CHARTER.md`](./GROWTH_METRICS_CHARTER.md) · 切片 [`task-briefs/task-growth-journey-your-focus.md`](./task-briefs/task-growth-journey-your-focus.md)  
> **K0**：本文件同步冲突段落；**不改 `scoreFormula.v3`**。

---

## K0 锁摘要（实现刀须对齐）

| 界面块 | 数据输入 | 备注 |
|---|---|---|
| **Your Focus**（左栏 WHERE YOU ARE 卡下区） | 用户 `focusStage`（可空） | 35/360/720/2160 **不**再映射为 Begin–Integrated |
| **人机共修节律线**（底栏单层） | `scoreEligibleLifetimeMinutes` + 最远共修里程碑 | 35/360/720/2160 为 **节律里程碑**（First steps … Long companion） |
| **阿寅「你又回来了」** | 跨过 **节律里程碑** | 不用 Your Focus 变更触发 |

**以下各节凡写「圆点按分钟推阶段」「已到达最高阶段」「你在这里」「只升不降（阶段）」者，描述的是现网或 V1 测试对照；以下代码行为将在刀 1 / 刀 2 调整。**

---

## 0. 方向锁后的常量（K0 命名，刀 1 落代码）

共修节律里程碑（**替代**原「阶段门槛」在底栏的语义；数值不变）：

| 常量（建议） | 分钟 | 展示名（en / zh / ja 暂定） |
|---|---:|---|
| `COMPANION_RHYTHM_MILESTONE_1_MINUTES` | 35 | First steps / 初坐 / はじめの歩み |
| `COMPANION_RHYTHM_MILESTONE_2_MINUTES` | 360 | Settling in / 渐熟 / なじむ頃 |
| `COMPANION_RHYTHM_MILESTONE_3_MINUTES` | 720 | Regular pace / 常伴 / いつもの時間 |
| `COMPANION_RHYTHM_MILESTONE_4_MINUTES` | 2160 | Long companion / 久伴 / 長い歩み |

后三个仍写成 `2 * DAILY_SCORE_CAP_MINUTES`、`4 * …`、`12 * …`（冻结 **180**）。`35` 单独命名；注释可改为「节律第一里程碑」，**不再**绑定 `steady-light` 推导 Your Focus。

Your Focus 存储（刀 1）：

| 项 | 说明 |
|---|---|
| 键 | `focus-tiger.growth-journey-focus-stage.v1`（名称实现时可微调，须在备份白名单登记） |
| 值 | `begin` \| `notice` \| `practice` \| `steady` \| `integrated` \| `null`（未选） |
| 迁移 | 老用户：自现网 `resolveGrowthJourneyStage(scoreEligibleMinutes, floor)` **一次性**写入，可改；新用户 `null` |
| 最远共修里程碑 | `furthestMilestone`（或复用读写的独立键）；导入 `max(本机, 备份)`；**不**托住 Your Focus |

persona 回归（刀 1 后须重写）：改 `practiceDayCount` **不得**改变 `focusStage`；改变计入分钟 **须**改变节律线位置，**不得**改变 `focusStage`。

---

## 1. 现网：阶段门槛（V1 · 以下代码行为将在刀 1 / 刀 2 调整）

五段在轨迹上各占四分之一。界面**不写百分比**。圆点位置只在实现对照和测试里用这条插值：

到达某阶段后，在「本阶段门槛 → 下一阶段门槛」之间线性插值，映射到对应的四分之一段。达到或超过最后一档，圆点钉在终点，不再往前。

| 阶段（V1 名） | 进入所需计入分钟 | 轨迹起点 | 数字从哪来 |
|---|---:|---:|---|
| Begin · 起始 | 0 | 0 | 第一次打开 |
| Notice · 看见 | **35** | 1/4 | 原 steady-light 派生；**K0 后仅作节律里程碑 1** |
| Practice · 练习 | **360** | 1/2 | 节律里程碑 2 |
| Steady · 安稳 | **720** | 3/4 | 节律里程碑 3 |
| Integrated · 融入 | **2160** | 终点 | 节律里程碑 4 |

现网常量名仍可能为：

- `GROWTH_JOURNEY_NOTICE_MINUTES = 35`
- `GROWTH_JOURNEY_PRACTICE_MINUTES = 360`
- `GROWTH_JOURNEY_STEADY_MINUTES = 720`
- `GROWTH_JOURNEY_INTEGRATED_MINUTES = 2160`

刀 1 可保留数值别名指向节律里程碑，**删除**「分钟 → Your Focus 阶段名」的现网主路径。

### 落点对照（persona · 现网阶段函数）

**以下代码行为将在刀 1 / 刀 2 调整**（表用于直到迁移前的回归对照）：

| 谁 | 计入分钟 | V1 阶段名 | 轨迹（不展示） |
|---|---:|---|---:|
| 轻练第 1 天（5 分钟） | 5 | 起始 | 约 4% |
| 轻练满 7 天 | 35 | 看见 | 25% |
| `steady-light` | 105 | 看见 | 约 30% |
| `single-binge` / `extreme` | 180 | 看见 | 约 36% |
| `deep-weekly` | 720 | 安稳 | 75% |
| `rolling-veteran` | 5000 | 融入 | 100% |

### 为什么练习门槛不是 180

（论述仍有效，用于解释 **360** 节律里程碑，不再用于「轻练 vs 爆肝」的 Your Focus 档。**以下代码行为将在刀 1 / 刀 2 调整**于「分钟决定阶段名」部分。）

### 终身「来过多少天」仍不加

105 永远小于 180。只读计入分钟时，爆肝的圆点**不可能**落在轻练者后面。要让 21 天轻练超过一天爆肝，必须再加一个只增的终身天数——方向锁仍禁止。

### 核实：现网老用户不走天数兜底（2026-10-03）

| 问题 | 结论 |
|---|---|
| 现网读哪一格？ | `resolvePracticeAggregate` → `LotusPondStore.getScoreEligibleLifetimeMinutes()` |
| v3 之前的旧账？ | grandfather；No retroactive score downgrade |
| 夹具兜底 | 现网圆点禁止 `resolvePersonaScoreEligibleMinutes` |

**以下代码行为将在刀 1 / 刀 2 调整**：本地「已到达的最高阶段 / `growthJourneyStageFloor`」作为 **Your Focus 显示下限**。K0 改为 **最远共修里程碑**，仅服务节律线与阿寅里程碑台词，**不**托住 Your Focus。

---

## 2. 首页布局（v2 冻结 + K0 分工）

**Your Focus**：`WHERE YOU ARE` 卡内下区 + 选择浮层（刀 2）。**以下代码行为将在刀 1 / 刀 2 调整**：热力簇上「一行字 + 短轨迹 + 你在这里」作为唯一入口的 V1 排法。

**人机共修节律线**：`#ft-home-v2-journey` 单层 strip，接 H-03 旅程 **壳**，内容为分钟驱动的里程碑进度（刀 2），**禁止**第二根账。不破 [`HOME_LAYOUT.md`](./HOME_LAYOUT.md) 设计冻结 Brief。

V1 文档曾要求：一行放在 `#weekly-practice-heatmap-cluster` 热力图上方、脸不被挡、`IDLE_HEATMAP_CLUSTER_SHELL_GAP_PX` 等——**Home v2 左三卡落地后**，Your Focus 迁入 Where 卡下区；底栏承担节律线。旧段落保留仅供对照 V1 窄布局回归。

Focusing 时底栏/左卡随现网规则隐藏；z-index 不新开层盖住脸。

---

## 3. 「下一小步」与文案（以下代码行为将在刀 1 / 刀 2 调整）

按 **V1** 逻辑，下一小步按「当前阶段（分钟推出）」查固定句：

| V1 阶段 | 中文 | English |
|---|---|---|
| 起始 | 今天来练一次 | Come practice once today |
| 看见 | 再回来练一次 | Come back and practice once more |
| 练习 | 慢慢来，不赶 | Take your time |
| 安稳 | 照常来练一会儿 | Come and practice as usual |
| 融入 | （省略） | （omit） |

V1 首页拼法：`{阶段名} · 你在这里 · {下一小步}` — **K0 禁止**未选态使用「你在这里」。刀 2：Your Focus 选中后才可展示阶段名 + 可选下一小步；节律线区域不强行拼 V1 三件套。

**阿寅「你又回来了」**：V1 在 **阶段名向前跨档** 时触发 — **K0** 改为 **共修节律里程碑** 跨过；仍用最远共修里程碑去重，不进 `scoreFormula`。

**备份（修订后，刀 1 实现）**：

- `focusStage` + 最远共修里程碑与莲花一并导出 / 云端 v2；导入取里程碑 `max`，`focusStage` 以用户可改字段合并（备份可提供初始值，不锁死）。
- V1 文案：`growthJourneyStageFloor` 只升不降托住阶段 — **废弃用于 Your Focus**。

文案进 `src/locales/*.json`（刀 2），禁止业务逻辑写死句子。

---

## 4. 详情里不写「近九十天来过的日子」

仍有效：`practiceDayCount` 可在满 90 条后变少；详情大字不展示，只留节奏条。累计 `lifetimeMinutes` 保留。

---

## 人格夹具与测试（现网）

「计入分钟」列仍用于 **节律线 / 里程碑** persona；**以下代码行为将在刀 1 / 刀 2 调整**：测试断言「改 practiceDayCount 阶段不变」须改为断言 **focusStage 不变**。

| persona | 种子 | 计入分钟 |
|---|---|---:|
| `steady-light` | 21 天 × 5 分钟 | **105** |
| `single-binge` | 1 天 × 600 分钟 | **180** |
| `single-binge-extreme` | 1 天 × 1440 分钟 | **180** |
| `deep-weekly` | 12 天 × 60 分钟 | **720** |
| `rolling-veteran` | 30 天，5000 终身 | **5000** |

派生：7 天 × 5 分钟 = **35** → 节律里程碑 1 边界测试。

章程补登记：成长旅程拆为 `growth-journey-focus-stage`（用户选）+ `companion-rhythm-line`（presentation-feedback）；刀 1 PR 更新 `growthMetricsRegistry.js` 行，替代单行 `growth-journey-stage` 的「Display stage is max(computed, local floor)」描述。

---

## 本版不做

不把 Your Focus 当解锁器；不改徽章、纪念印、寅币门槛；不把里程碑门槛放进远程参数；不把人格夹具天数兜底接到 **节律线** 展示；刀 2 接线：Where 卡下区 Your Focus；`#ft-home-v2-journey` 单层四刻度；详情卡上 Your Focus、下共修节律；旧首页 `growth-journey-home-line` 同读节律线。刀 3：累计练习日 ≥ 3 后，底栏 `[data-ft-home-v2-journey-ext]` 挂温和入口与四项菜单，接到既有印记 / 补登 / 观察纸。