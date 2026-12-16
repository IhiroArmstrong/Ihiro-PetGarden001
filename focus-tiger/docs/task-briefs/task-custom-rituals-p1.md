# Task Brief：自定义练习（Custom Rituals / My Practices）P1 实现说明

> 状态：**草稿 · 按推荐起草 · 待 PO 看本 Brief 时确认** · **实现尚未开始**  
> 类：**B 类**（用户可见入口、练习库、执行画面、练习计入）——**PO 点头本 Brief 之前不得写 `src/`**  
> 依赖：P0 审计 PR [#2100](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2100)（[`custom-rituals-p0-audit.md`](../custom-rituals-p0-audit.md) · [`task-custom-rituals-p0-audit.md`](./task-custom-rituals-p0-audit.md)）  
> 进度片：[`task-entries/custom-rituals.md`](../task-entries/custom-rituals.md)  
> 任务线：[#628](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/628)（Rituals + 自定义 Ritual；社区分享 / 公开广场 **后置**，见 #649 / #650）  
> 姊妹能力（硬分界）：[`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md) · 现网三条 RitualFlow（`RitualFlow.js`）  
> 本刀：**只写本 Brief**；不实现、不写开工口令。

---

## 0. 大白话总结（给 PO）

这一刀只做一件事：把「最小可用的自定义练习」该怎么实现写清楚，交给以后的实现会话照着做。  
用户能建自己的练习、用箭头排顺序、当场按步做完，并算进「今天练过了」和成长记录；画面继续用现在和寅坐那一套，不从零再造仪式引擎。  
「坐的配方」仍然只管这一场 Five Moments 怎么坐，和自定义练习的数据、存储、入口都分开。  
审计里还有七条产品细节你还没逐条点头；按你之前说的「待定就采用最合理推荐」，本 Brief 已按推荐写进下文，请你 **看本 Brief 时** 确认或改口。  
**本 PR 只交文档；产品代码要等本 Brief 点头后才能开工。**

---

## 1. 本刀目标与范围

### 1.1 目标（实现刀将来要做的事）

为 **V1 最小可用** 的自定义练习写实现说明，范围包括：

| 能力 | 说明 |
|---|---|
| 个人库 **新建 / 查看 / 修改 / 删除** | 仅本机私有库；无分享、无公开广场 |
| **箭头排序** | 调整步骤顺序 |
| **步骤执行** | 按序跑完：呼吸、静默、钟声、一句提示（见 §4） |
| **完成计入** | 写入统一练习聚合（今日已练、成长可读路径） |
| **运行画面** | 复用和寅坐 / 现有呼吸与配乐控制器；走 `StateManager` 与叠层契约 |
| **精简起步模板** | 三条旧 RitualFlow 对应内容的 **去 chips** 精简 starter（见 §5） |
| **环境音** | 整场设置（非可排序步骤，见 §3） |

**本刀（P1 Brief PR）只做上述说明文档，不实现任何运行时代码。**

### 1.2 边界 A（PO 已拍 · 2026-12-16 · 实现红线）

1. **坐的配方**只管「这一场 Five Moments **怎么坐**」（时长档、整场声音、各段提示句等）。**不是**可排序的练习脚本。  
2. **自定义练习**只做呼吸、静默、钟声、一句提示的 **顺序**；**环境音**按 §3 做成 **整场设置**，不进可排序步骤列表。  
3. **必须**套在现有播放壳、叠层契约与 **完成记录**（`onPracticeDay` 等共享写钩）上。  
4. **禁止**另做一套平行「仪式引擎」或平行练习账本。  
5. **禁止**向 `focus-tiger.ritual-recipe.v1` 写入自定义练习数据。  
6. 建议实现落在独立模块（如 `src/core/customRitual/`），**不得**把步骤执行塞进 `ritualRecipeSchema.js`。

真源对照：P0 审计 [`custom-rituals-p0-audit.md`](../custom-rituals-p0-audit.md) §A。

---

## 2. 仍待拍板（审计 §I）——按推荐起草，待 PO 看本 Brief 时确认

Armstrong 尚未对 P0 审计 §I **逐条点头**。按「待定的事项采用最合理推荐」口径，**本 Brief 锁定下列推荐**；若 PO 看 Brief 时改口，实现刀按确认后的版本改 spec / 测试，**不在本 Brief PR 里偷偷改 P0 审计正文**。

| ID | 问题 | 本 Brief 采用（★ 推荐） | PO 确认 |
|---|---|---|---|
| **P1** | 环境音：整场 vs 可排序步骤 | ★ **整场设置** `ambientSoundId`（条目标级）。可排序步骤仅 **breath · silence · bell · prompt**；**不**把 `ambient` 做成可排序 `kind` | 待确认 |
| **P2** | 哪些计入练习分钟 | ★ **呼吸墙钟**（相位秒数 × 轮数）+ **静默 `durationSec`**；**钟声、一句提示不计**时长 | 待确认 |
| **P3** | 聚合 `sourceId` | ★ 新基线源 **`custom-ritual`**；**勿**复用被故意排除的 `ritual-flow`；**本刀不把三条旧 RitualFlow 改成计入** | 待确认 |
| **P4** | 三旧仪式 → starter | ★ **精简去 chips** 的三条 `origin: "starter"` 模板；**原三条 RitualFlow 菜单入口暂保留** | 待确认 |
| **P5** | 单条最大步数 | ★ **最多 12 步**（不含整场环境音设置） | 待确认 |
| **P6** | 备份是否含用户音频字节 | ★ **不含**；备份练习 JSON + 官方 `soundId`；本机 `user-*` 引用恢复后缺文件 → **该步/整场音降级静音** | 待确认 |
| **P7** | 入口 | ★ Practice 组 **「我的练习 / My Practices」**；与三条旧仪式 **分行** | 待确认 |

详情与备选见 P0 审计 §I；数据结构细节见 §6 与审计 §G（** ambient 仅顶层，不作步骤 kind **）。

---

## 3. V1 步骤与编排（实现规格摘要）

### 3.1 可排序步骤（4 类）

| `kind` | 用途 | 计入练习分钟 |
|---|---|---|
| `breath` | `inhaleSec` / `holdSec` / `exhaleSec` / `waitSec` / `rounds` | **是**（墙钟） |
| `silence` | `durationSec`；可选 `intervalBellSec` | **是** |
| `bell` | `role`: `open` \| `interval` \| `close` | **否** |
| `prompt` | `text`（短句，建议 ≤ 120 字） | **否** |

**明确不做（P1）：** `chips` 提问步、引导冥想语音步、Ground 步、可排序「换曲」环境音步。

### 3.2 整场环境音

- 字段：`ambientSoundId`（官方 id \| `null` \| 本机 `user-*`）。  
- 播放：复用 `AmbientSoundscapeController`；与坐的配方「整场声音」概念一致，但 **schema 与存储键分离**。  
- 配方侧继续 **禁止** `user-*` 进配方；自定义练习可在条目标引用本机上传音（仅本机解析）。

### 3.3 执行与叠层

- 新增叠层源（名称待定，如 `CUSTOM_RITUAL`），登记于 `overlaySlotContractRegistry.js` / `OVERLAY_SOURCES`；`overlayBusy` 行为对齐 MicroRitual / Guided Meditation。  
- 精灵通道仍走 `spriteChannelArbitration`，不新建第四套仲裁。  
- 呼吸步 → 静默步切换时对照 Sit / Breath 实机（P0 未核实项，实现前抽一次只读清单）。

### 3.4 完成写入

- `sourceId`: **`custom-ritual`**，登记为 **基线源**（`practice-aggregate-registry.md` · `practiceAggregate.js`）。  
- 完成时走共享写钩，使 lotus / practice-days / 今日完成可读；跑 `audit:practice-coverage` 更新 consumer registry。  
- Journey 行：建议对齐 Breath / Guided（Reflection 后再写叙事行）；Honesty「无 Journey」模式不适用于本线。

---

## 4. 个人库 UI（实现刀）

| 区域 | 要求 |
|---|---|
| 入口 | Practice 组新行「我的练习 / My Practices」（宽屏 + 375）；与 `ritual-morning` 等 **分行** |
| 列表 | 展示个人库条目；区分 `origin: user` 与 `starter` |
| 编辑 | 标题；整场 `ambientSoundId`；步骤列表 + **箭头排序**；步数硬顶 **12** |
| CRUD | 建 / 改 / 删；删除需确认（与产品其它破坏性操作一致） |
| Starter | 3 条精简模板可「复制为我的练习」再编辑；详见 §5 |

**不续播**：V1 中途退出按现有忙会话规则处理，不承诺断点续播。

---

## 5. 精简起步模板（三旧仪式）

基于 P0 审计 §H：

| 原 RitualFlow id | Starter 策略 |
|---|---|
| `morning` | 去 chips；welcome/end 文案收敛为 `prompt` + `breath`（+ 可选开合 `bell`） |
| `emotional-reset` | 同上 |
| `work-transition` | 同上 |

- 入库形态：`origin: "starter"`，可一键复制为 `origin: "user"` 再改。  
- **原三条 RitualFlow 菜单与功能键保留**，避免付费/解锁/纪念物路径回归。  
- **不**在本线把三条旧仪式的完成改成计入（仍走 `ritual-flow` 排除语义）。

---

## 6. 存储与备份

### 6.1 存储键（本 Brief 锁定）

| 项 | 值 |
|---|---|
| localStorage / 持久化键 | **`focus-tiger.custom-rituals.v1`** |
| `schemaVersion` | 从 **1** 起（integer） |
| 与配方键 | **隔离**；禁止写入 `focus-tiger.ritual-recipe.v1` |

### 6.2 JSON 形状

沿用 P0 审计 §G，**本 Brief 收紧**：

- 顶层：`schemaVersion` + `rituals[]`。  
- 单条：`id` · `title` · `locale` · `origin` · `createdAt` · `updatedAt` · **`ambientSoundId`** · **`steps[]`**。  
- `steps[]` 仅含 §3.1 四类 `kind`；**不含** `ambient` 步骤 kind。  
- 未知 `kind` / 未知字段：加载或导入时丢弃并提示，不崩溃（对齐配方向前兼容原则）。  
- 个人库软上限建议 50 条（实现时可配置常量）。  
- 校验器 **独立文件**；禁止自定义 JSON 使用配方 `moments.*` 形状（审计 §G4）。

### 6.3 备份策略（相对坐的配方相反）

| 键 / 内容 | reset 白名单 | 练习备份导出 |
|---|---|---|
| `focus-tiger.custom-rituals.v1` | 是 | **是**（推荐） |
| 本机 `user-*` 音频 **字节** | — | **否**（仅 JSON 内引用 id） |

恢复后缺 `user-*` 文件 → 相关步或整场环境音 **降级静音**（见 §2 P6）。

真源：[`local-backup-storage-registry.md`](../local-backup-storage-registry.md)。

---

## 7. 验收标准（实现刀完工时须满足 · 本 Brief 未声称已完成）

下列条目描述 **将来实现** 的通过条件，不是本 Brief PR 的完成态。

- [ ] 用户可在「我的练习 / My Practices」**新建、查看、修改、删除** 自己的练习，并用箭头 **重排步骤**（≤12 步）。  
- [ ] 用户可启动一条练习，**按顺序执行** breath / silence / bell / prompt；整场环境音按 `ambientSoundId` 播放。  
- [ ] 完整走完后，练习记录写入统一聚合，**`custom-ritual`** 出现在基线源；今日已练 / 成长路径可读。  
- [ ] 练习分钟仅计 **呼吸墙钟 + 静默 durationSec**；钟声与提示句不计入时长。  
- [ ] **坐的配方**存储、编辑与三条 **旧 RitualFlow** 行为与计入策略 **不变**（旧 Flow 仍排除在 `ritual-flow` 聚合外）。  
- [ ] 三条 **精简 starter** 可被发现并复制为个人练习；原 RitualFlow 入口仍可用。  
- [ ] 备份导出含练习 JSON + 官方 soundId；**不含**用户上传音频文件内容；缺文件时静音降级。  
- [ ] 叠层 / 忙会话 / Support FAB 等受保护路径无回归（付款契约测试若动到共享层须跑 `test:payment-contract`）。  
- [ ] **无**分享深链、**无**公开广场、**无**引导冥想语音步、**无** chips 步。  
- [ ] PO 或 designated 复测通过（Electron 首包口径 + Web 对照）。

---

## 8. 实现切片建议（点头后 · 非本刀承诺）

| 切片 | 内容 |
|---|---|
| P1a | 存储键 + schema 校验 + CRUD 持久化 |
| P1b | 菜单入口 + 列表 / 编辑器 + 箭头排序 |
| P1c | 步骤编排器 + 复用和寅坐壳执行 |
| P1d | `custom-ritual` 聚合注册 + 完成写钩 + 练习分钟规则 |
| P1e | 备份白名单 + 三精简 starter 种子数据 |
| P1f | 叠层源登记 + e2e 锚点（与 `visibility registry` 同批） |

合并顺序与是否拆 PR 由实现会话按「一 PR 一任务」与 diff 大小再定；**不得**与坐的配方 A3、Samatia 改名、分享 #649/#650 混在同一功能 PR。

---

## 9. 不许碰（约束本 Brief 刀 + 将来实现刀）

**本 Brief PR 与后续实现均不得**（除非另开治理 / 基线 PR 且 PO 点头）：

| 类别 | 说明 |
|---|---|
| 本刀 | 不写 `src/` · `cloud/` · `desktop/` · `e2e/` · locale · 菜单实现 · 产品脚本配置 |
| 文档 | 不改 `TASKS.md` 已有段；不改 **P0 审计正文**（`custom-rituals-p0-audit.md`）与 **P0 Brief** 正文 |
| 产品 | 不做分享、公开广场、Samatia 全仓改名 |
| 配方 | 不改 [`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md) 作为本线交付物 |
| 引擎 | 不新建平行 StateManager / 平行仪式完成账本；不写 `ritual-recipe.v1` |

---

## 10. 依赖与风险

| 项 | 说明 |
|---|---|
| **依赖 #2100** | P0 审计三份文档宜先合入 `develop`；本 P1 Brief 分支基于 `docs/custom-rituals-p0-audit` 时，PR 会 **携带** 与 #2100 相同的审计文件，实现会话应以合并后的 `develop` 为基线 rebase/merge |
| **风险 · 中** | 呼吸相位编辑器与 RitualFlow 仅整段时长的差异；需新建 UI 与墙钟计算 |
| **风险 · 中** | 叠层忙会话与 Sit/Breath 切换；须对照 ARBITRATION_PRECEDENCE |
| **风险 · 低** | 与配方/旧 Flow 入口并存的文案清晰度（分行菜单缓解） |

---

## 11. 本 Brief 刀验收（仅文档）

- [x] 边界 A 写入本 Brief  
- [x] 审计 §I 七条按 **推荐** 锁定，并标明 **待 PO 看本 Brief 时确认**  
- [x] 存储键 `focus-tiger.custom-rituals.v1` · `schemaVersion` 1 · 步骤无 `ambient` kind  
- [x] 实现验收条目为 **将来时**，非「已完成」  
- [x] B 类：无开工实现口令  
- [x] 任务线 #628；实现 **尚未开始**  
- [ ] PO 点头本 Brief 后，新会话方可按 §8 开 `src/`（须另写实现 PR）