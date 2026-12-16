# Task Brief：自定义练习（Custom Rituals / My Practices）P0 只读审计

> 状态：**P0 审计交稿（2026-12-16）** · 范围：只读审计 + 文档，**不写运行时代码**  
> 对照表：[`custom-rituals-p0-audit.md`](../custom-rituals-p0-audit.md)  
> 进度片：[`task-entries/custom-rituals.md`](../task-entries/custom-rituals.md)  
> 任务线：[#628](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/628)（Rituals + 自定义 Ritual + 分享至 Circle）  
> 相关切片：#649、#650（分享至 Circle；本 P0 **不**开分享实现）  
> 姊妹能力（边界对照）：[`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md) · [`task-ritual-recipe-phase1.md`](./task-ritual-recipe-phase1.md)  
> 先例格式：[`task-guided-meditation-p0-audit.md`](./task-guided-meditation-p0-audit.md)

---

## 0. 大白话总结（给 PO）

产品里缺一块：让人自己排「呼吸 → 静坐 → 钟声 → 一句提示」的顺序，存成自己的练习。旁边已经有一套「坐的配方」，只管这一场怎么坐（时长档、整场声音、各段提示句），**不是**可排序的练习脚本。

本轮只查清楚现有模块、入口、叠层、练习账本、备份，以及两套能力怎么分开。**不改产品代码。** Armstrong 已于 2026-12-16 拍板边界 **A**：两套分开；自定义练习必须套在现有播放与完成记录上，不能再做一个并行仪式引擎。

---

## 1. 背景与目标

### 1.1 已锁定口径（PO · 2026-12-16 及此前同意）

| # | 口径 | 说明 |
|---|---|---|
| B1 | 边界 **A** | 「坐的配方」继续只管「这一场怎么坐」。自定义练习只做呼吸 / 静默 / 环境音 / 钟声 / 一句提示的**顺序**，并复用现有播放壳与完成记账。 |
| B2 | 首包 | **12/8 首包不带**本功能；作首包之后的第一个功能更新候选。 |
| B3 | V1 范围 | **私有**自定义；公开 UGC / 广场后置。约 **5 种步骤**、箭头排序、**不续播**。 |
| B4 | Starter | 可复用现有三个 RitualFlow（Morning / Emotional Reset / Work Transition），但须审计「能不能在不加提问芯片的情况下改成 starter」。 |
| B5 | 用词 | 入口倾向「我的练习 / My Practices」；单条流程可称 Ritual / 练习；**不要用「礼仪」**。 |
| B6 | 对外名 | 现在开始切到 **Samatia**；**改名工程不与本审计混成同一 PR**。 |
| B7 | 完成记账 | 做完必须写入统一练习聚合（今日已练 / 成长可读路径）。 |
| B8 | 运行时 | 走现有叠层契约；运行画面复用和寅坐的壳。 |
| B9 | 备份 | Ritual 数据纳入备份并带 `schemaVersion`；上传音频 V1 **仅本机**。 |

### 1.2 本轮目标

1. 只读审计：步骤模块、入口、叠层/精灵仲裁、练习聚合、备份、与坐的配方的边界。  
2. 写出自定义练习 **数据结构 v1 草案**（文档级，无运行时）。  
3. 列出仍待拍板点（每条附推荐项），供 P1 Brief 点头。

### 1.3 本轮不做（硬边界）

- **不写** `src/` 运行时代码；不改 locale；不加菜单行。  
- **不实现**公开广场、分享深链、云端同步用户音频。  
- **不**把「坐的配方」A3（导入导出/分享）并进本刀。  
- **不**在本 PR 做全仓 Samatia 改名。  
- **不改** `TASKS.md` 已有段落（进度只写 `task-entries/`）。

---

## 2. 审计项（对照表章节）

| 节 | 主题 | 对照 |
|---|---|---|
| A | 边界：自定义练习 vs 坐的配方 vs RitualFlow | 审计 §A |
| B | 现有步骤 / 模块可复用面 | 审计 §B |
| C | 入口与菜单 | 审计 §C |
| D | 叠层 / 精灵仲裁 | 审计 §D |
| E | 练习聚合与今日已练 | 审计 §E |
| F | 备份与版本号 | 审计 §F |
| G | 数据结构 v1 草案 | 审计 §G |
| H | 三个旧仪式 → starter | 审计 §H |
| I | 仍待拍板（含推荐） | 审计 §I / 本 Brief §6 |

---

## 3. 产出物

1. [`custom-rituals-p0-audit.md`](../custom-rituals-p0-audit.md) — 本轮对照表  
2. 本 Brief（`task-briefs/task-custom-rituals-p0-audit.md`）  
3. [`task-entries/custom-rituals.md`](../task-entries/custom-rituals.md) — 进度旁路  

P1 实现 Brief **不在本刀**；等 §6 / 审计 §I 点头后再开。

---

## 4. 约束与红线

- 只读 + 文档；未核实写「未核实 / 需实测」。  
- 禁止新建并行「仪式引擎」绕过 `StateManager` / 和寅坐壳 / `onPracticeDay` 写入路径。  
- 自定义练习 **不得** 走现网对 `ritual-flow`「故意不计入同坐账本」的排除语义；须新登记 source（见审计 §E、§I）。  
- 坐的配方继续：**禁止** `user-*` 音频进配方；自定义练习若引用本机上传音，只存本机引用，不进配方 schema。  
- 文案保持觉察 / 陪伴 / 非评判；不写疗效承诺（与 Confide 合规边界一致）。

---

## 5. 验收（本刀 · 文档）

- [x] 边界 A 写进 Brief 与审计文首  
- [x] 审计覆盖 A–H；§I 每条有推荐项  
- [x] 数据结构 v1 草案含 `schemaVersion`  
- [x] 三个旧仪式能否做 starter 有明确结论与推荐  
- [x] 进度片就位；**未**改 `TASKS.md` 已有段；**未**改 `src/`  
- [ ] PO 点头审计 §I 后，另开 P1 Brief（本刀不阻塞合并本 docs PR）

---

## 6. 仍待拍板（摘要 · 详情与推荐见审计 §I）

| ID | 问题 | 推荐 |
|---|---|---|
| P1 | 环境音：整场设置 vs 可排序步骤 | **整场设置**（与坐的配方一致）；V1 步骤库先不单独排「换曲」步 |
| P2 | 练习分钟怎么算 | **静默 `durationSec` + 呼吸墙钟**计入；钟声/提示句不计时长 |
| P3 | 聚合 `sourceId` | 新基线源 **`custom-ritual`**（勿复用被排除的 `ritual-flow`） |
| P4 | 三旧仪式 → starter | **可做精简 starter**（去掉 chips）；原 RitualFlow 菜单暂保留并行 |
| P5 | 步数上限 | **最多 12 步** |
| P6 | 备份是否含用户音频字节 | **不含**；只备份练习 JSON + 官方 soundId；本机 `user-*` 缺文件则降级静音 |
| P7 | 入口挂哪 | **Practice 组「我的练习 / My Practices」**；与三旧仪式菜单分行 |

---

## 7. 建议排期（不进本刀）

| 阶段 | 内容 |
|---|---|
| P0 | 本审计 + 数据结构草案（本 PR） |
| P1 | 个人库 CRUD + 箭头排序 + 五类步骤执行 + 计入聚合 + 复用和寅坐壳 + 精简 starter |
| P2 | 引导冥想语音步（只排序不改词）等 |
| P3 | 模板分享（配置、不带音频） |
| P4 | 公开广场（等账号 / 审核） |
