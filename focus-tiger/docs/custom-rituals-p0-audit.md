# 自定义练习（Custom Rituals / My Practices）P0 只读审计

> 日期：2026-12-16 · 基线：`origin/develop` [`c514eea5`](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/commit/c514eea5611d24f8da0bf5f9550bf74c60d69712)（#2091）  
> Brief：[`task-briefs/task-custom-rituals-p0-audit.md`](./task-briefs/task-custom-rituals-p0-audit.md)  
> 范围：只读。无运行时代码。未核实项单独列出。  
> **边界 A（PO 已拍 · 2026-12-16）**：坐的配方 ≠ 自定义练习；后者必须套现有播放与完成记录，禁止并行仪式引擎。

---

## 计划 → 现状 → 还差 → 下一步

| 计划 | 现状 | 还差 | 下一步 |
|---|---|---|---|
| 可排序私有练习 | **无**实现；Epic [#628](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/628) 仍 open，无合入实现 PR | 存储 / 编排器 / 执行 / 计入 | P1 Brief（§I 点头后） |
| 与坐的配方分界 | 配方规格写明「配置不是脚本」；A1a–A2/A4 已合 | 文档互链 + P1 禁止混 schema | 本审计 §A；实现时分模块 |
| Starter 复用三旧仪式 | RitualFlow 写死 welcome/chips/breath/end | chips 与 V1 五步不对齐 | §H：精简 starter，去 chips |
| 完成进统一账本 | `ritual-flow` **故意排除**在聚合外 | 新 `sourceId` + 写钩 | §E / §I-P3 |
| 备份带版本 | 配方键在 reset、**不**进练习备份导出 | 自定义练习键需进导出白名单（与配方相反策略） | §F / §I-P6 |

---

## A. 边界：三套相关能力

### A1. 对照

| 能力 | 产品问题 | 仓库落点 | 用户能否改顺序 | 用户音频 | 计入同坐账本 |
|---|---|---|---|---|---|
| **坐的配方（Ritual Recipe）** | 这一场 Five Moments **怎么坐** | `src/core/ritualRecipe/*` · [`RITUAL_RECIPE_A1_SPEC.md`](./RITUAL_RECIPE_A1_SPEC.md) | **否**（无步骤序列） | **禁止** `user-*` | 走 Sit 本场；配方本身不是练习源 |
| **高级 RitualFlow** | 三条写死场景（晨起 / 情绪复位 / 工作过渡） | `src/core/RitualFlow.js` + UI | **否**（目录常量） | 无 | **故意排除**（`ritual-flow`） |
| **自定义练习（本线）** | 用户排呼吸 / 静默 / 音 / 钟 / 提示 | **尚未实现** | **是（目标）** | V1 可引用本机上传（仅本机） | **必须计入**（新源） |

**配方是：**「怎么坐」的配置数据。  
**配方不是：**可执行脚本；用户音频载体；练习备份的一部分（预览后采用）。  
**自定义练习是：**可排序、可执行的步骤序列 + 个人库。  
**自定义练习不是：**第二套 Five Moments 编辑器；不是公开 UGC 广场（V1）。

### A2. 边界 A 落文档要求（实现红线）

1. **分存储键**：例如 `focus-tiger.custom-rituals.v1`（名待 P1 锁定），**禁止**写入 `focus-tiger.ritual-recipe.v1`。  
2. **分模块目录**：建议 `src/core/customRitual/`（或同等），禁止把步骤执行塞进 `ritualRecipeSchema.js`。  
3. **执行**：复用和寅坐 / 现有呼吸与配乐控制器；经 `StateManager` + 叠层契约；完成走共享写钩（类 `onPracticeDay` / MicroRitual 完成路径）。  
4. **禁止**新建平行 `StateManager` 或平行「仪式完成账本」替代聚合。

---

## B. 现有步骤 / 模块可复用面

| V1 步骤意向 | 现网可复用 | 缺口 |
|---|---|---|
| 呼吸 | `MicroRitual` / RitualFlow `breath`（墙钟 `durationMs`）；呼吸圈 UI | **无**相位编辑器（吸/屏/呼/停秒数 + 轮数）。RitualFlow 只有整段时长 |
| 静默计时 | Sit / Focus 定时；`SessionCueController` 间隔铃 | 自定义练习内「多段静默」编排未有；须挂在现有 Focusing 语义下 |
| 环境音 | `AmbientSoundscapeController` + UI 上传 `user-*` | 配方禁止 user 音；自定义练习可引用，但备份策略见 §F |
| 钟声 | `SessionCueController` 开场/间隔/结束 | 步骤级「插入一声钟」需薄封装，勿复制第三套铃 |
| 一句提示 | 文案池 / Reflect 提示；RitualFlow `welcome`/`end` bodyKey | **无**用户自写短句存储；V1 需受限纯文本字段 |
| （非 V1）提问芯片 | RitualFlow `chips` | **故意不进 V1** 五步 |

引导冥想语音步、Ground：有独立入口与叠层源；P2 再考虑是否作为可选步骤种类，**P1 不做**。

---

## C. 入口与菜单

- RitualFlow：`RITUAL_MENU_PROXIES` → Idle More / 窄屏抽屉（`ritual-morning` 等）。  
- Ground / Guided Meditation：Practice 组独立菜单行 + 叠层源已登记。  
- 坐的配方编辑：指南针 /「我的坐法」路径（A2），**不是**练习库。  

**缺口：** 无「我的练习 / My Practices」行、无个人库列表 UI。  
**建议：** Practice 组新增一行；与三条 RitualFlow **分行**，避免用户以为在编辑高级仪式。

---

## D. 叠层 / 精灵仲裁

真源阅读序：[`ARBITRATION_PRECEDENCE.md`](./ARBITRATION_PRECEDENCE.md)。

已登记相关 `OVERLAY_SOURCES`（`overlaySlotContractRegistry.js`）：

- `RITUAL_FLOW`（`ritualFlowOpen`）  
- `MICRO_RITUAL`  
- `GUIDED_MEDITATION`  
- `GROUND_EXERCISE_CHOICE`  
- Arrival / Reflection / Focus duration picker 等 Sit 壳相关源  

**缺口：** 无 `custom-ritual`（或同等）叠层源与 snapshot 字段。  
**P1 要求：** 新增 source 合同；执行中 `overlayBusy` 行为对齐 MicroRitual / Guided Meditation（Focusing 同级忙会话）；精灵通道仍走 `spriteChannelArbitration`，不新建第四套仲裁。

---

## E. 练习聚合与今日已练

真源：[`practice-aggregate-registry.md`](./practice-aggregate-registry.md) · `practiceAggregate.js`。

- **写侧**已集中：`onPracticeDay` + `completeMicroRitual` 等。  
- **基线源**：`sit-timed` · `honesty-checkin` · `breath-micro-ritual` · `guided-meditation`。  
- **故意排除**：`ritual-flow` — 「Separate ritual history; not shared sitting」。  

**冲突扫描：** 若自定义练习误挂 `ritual-flow` 完成语义，用户会感觉「练了但不算」。与已锁定 B7 冲突。  

**结论：** P1 必须：

1. 登记新 sourceId（推荐 `custom-ritual`）为**基线源**；  
2. 完成时走共享写钩，使 lotus / practice-days / 今日完成可读；  
3. 更新 consumer registry 审计（`audit:practice-coverage`）；  
4. **不要**把三条旧 RitualFlow 在本刀强行改成计入（产品若要改，另开切片，避免与「排除」历史纠缠）。

Journey 行：建议对齐 Breath / Guided — Reflection 后再写叙事行（待 §I 点头）；Honesty 模式「无 Journey」不适用于本线。

---

## F. 备份与版本号

真源：[`local-backup-storage-registry.md`](./local-backup-storage-registry.md)。

- `focus-tiger.ritual-recipe.v1`：在 **reset 白名单**；**不**进练习备份导出（预览采用，防覆盖）。  
- 自定义练习（目标）：用户个人库应 **可导出/可恢复**，与配方策略**相反**。  

**草案：**

| 键 | reset | 练习备份导出 | 备注 |
|---|---|---|---|
| `focus-tiger.custom-rituals.v1` | 是 | **是**（推荐） | JSON 含 `schemaVersion` |
| 本机 `user-*` 音频字节 | 否（文件在本机） | **否** | 恢复后缺文件 → 该步/整场音降级 |

上传音频 V1 仅本机：与现网 Ambient 上传提示一致；公开分享阶段再做版权/审核（后置）。

---

## G. 数据结构 v1 草案（文档级）

`schemaVersion` 从 **1** 起。单库文件建议形如：

```json
{
  "schemaVersion": 1,
  "rituals": [
    {
      "id": "crt_01HZX...",
      "title": "Desk reset",
      "locale": "en",
      "origin": "user",
      "createdAt": "2026-12-16T10:00:00.000Z",
      "updatedAt": "2026-12-16T10:00:00.000Z",
      "ambientSoundId": "rain",
      "steps": [
        { "kind": "bell", "role": "open" },
        {
          "kind": "breath",
          "inhaleSec": 4,
          "holdSec": 7,
          "exhaleSec": 8,
          "waitSec": 0,
          "rounds": 4
        },
        { "kind": "prompt", "text": "Feel the breath without fixing it." },
        { "kind": "silence", "durationSec": 300, "intervalBellSec": 0 },
        { "kind": "bell", "role": "close" }
      ]
    }
  ]
}
```

### G1. 顶层库

| 字段 | 规则 |
|---|---|
| `schemaVersion` | integer，当前 1 |
| `rituals` | 数组；建议个人库软上限 50（§I 可再定） |

### G2. 单条 Ritual

| 字段 | 规则 |
|---|---|
| `id` | 本地生成；导入时重新生成（若将来有导入） |
| `title` | 1–40 纯文本 |
| `locale` | `en` \| `ja` \| 产品已支持的 UI 语言码 |
| `origin` | `user` \| `starter` |
| `ambientSoundId` | 官方 id \| `null`（不覆盖全局偏好）\| `user-*`（仅本机解析） |
| `steps` | 有序数组；种类见 G3 |

### G3. 步骤 `kind`（V1）

| kind | 主要字段 | 计入练习分钟？ |
|---|---|---|
| `breath` | `inhaleSec` `holdSec` `exhaleSec` `waitSec` `rounds` | **是**（墙钟 ≈ 相位和 × 轮数） |
| `silence` | `durationSec`；可选 `intervalBellSec` | **是** |
| `prompt` | `text`（短句，建议 ≤ 120 字）；可选 `timing` | **否** |
| `bell` | `role`: `open` \| `interval` \| `close` | **否** |
| `ambient` | **V1 不推荐作步骤**；用条目标 `ambientSoundId` | — |

未知 `kind` / 未知字段：导入或加载时丢弃并提示，不崩溃（对齐配方向前兼容原则）。

### G4. 与配方 schema 的隔离

- 禁止自定义练习 JSON 使用 `moments.arrive|focus|recover|...` 形状。  
- 禁止配方 JSON 使用 `steps[].kind` 形状。  
- 校验器分文件，CI 可分测。

---

## H. 三个旧仪式 → starter（A9）

`RITUAL_CATALOG`（`RitualFlow.js`）摘要：

| id | 步骤序列 | 含 chips？ |
|---|---|---|
| `morning` | welcome → chips(arrival) → breath(30s) → chips(intention) → end | **是**（2） |
| `emotional-reset` | welcome → chips(emotion) → breath(60s) → end | **是**（1） |
| `work-transition` | welcome → breath(30s) → chips(stay) → chips(home) → end | **是**（2） |

`chips` = 提问芯片（多选字段写入 `selections`）。V1 五步**不含** chips。  
另：`prompts` kind 在类型里存在，三旧仪式**未使用**。

### H1. 结论

**不能**在「保留全部 chips 交互」的前提下，把三旧仪式原样变成 V1 starter。  
**能**做**精简 starter**：去掉 chips；保留 welcome/end 文案化为 1 条 `prompt`（或开场静态句）+ `breath`（+ 可选开合 `bell`）。

### H2. 推荐

1. P1 提供 3 条 `origin: "starter"` 精简模板（可一键复制成 `user` 再编辑）。  
2. 原 RitualFlow 菜单与功能键**暂保留**，避免付费/解锁/纪念物路径回归。  
3. 若未来要「starter 完全取代菜单三条」，单开切片：迁移历史、计入策略、文案一致性（含已知 Work Transition 提问风格问题）。

---

## I. 仍待拍板（均附推荐）

| ID | 问题 | 推荐（★） | 备选 |
|---|---|---|---|
| P1 | 环境音是整场设置还是可排序步骤？ | ★ **整场** `ambientSoundId` | 另加 `ambient` 步骤（易与整场重复） |
| P2 | 哪些步骤计入练习分钟？ | ★ **breath 墙钟 + silence duration** | 整场从开到完的墙钟（含读提示） |
| P3 | 聚合 sourceId？ | ★ 新基线 **`custom-ritual`** | 复用 `breath-micro-ritual`（语义过窄，不推荐） |
| P4 | 三旧仪式如何变 starter？ | ★ **精简去 chips**；原 Flow 暂并存 | 等 chips 进 V2 再 1:1 包装 |
| P5 | 单条最大步数？ | ★ **12** | 8（更紧）/ 20（编排器更难） |
| P6 | 备份是否含用户音频？ | ★ **不含字节**；只 JSON | 含 blob（备份膨胀 + 版权风险） |
| P7 | 入口？ | ★ Practice 组 **我的练习 / My Practices** | 塞进指南针坐法编辑（易与配方混，不推荐） |

---

## 冲突扫描

| 项 | 说明 | 阻断 P1 写 `src/`？ |
|---|---|---|
| `ritual-flow` 排除计入 vs 自定义须计入 | 必须新 source，文档已写清 | **否**（按 §E 做即解除） |
| 配方禁 user 音 vs 自定义可引用本机音 | 分 schema / 分键 | 否 |
| 坐的配方 A3 未做 | 不阻塞自定义 P1 | 否 |
| 三旧仪式 chips | starter 精简即可 | 否（若坚持 1:1 含 chips 则阻断 V1） |
| Samatia 改名 | 另线；本审计用词可写 Samatia，不改代码品牌串 | 否 |

**结论：** 无「职责重叠到不能开 P1」的硬冲突；P1 开工前只需 PO 对 §I 七条点头（或明示采用全部推荐）。

---

## 未核实 / 需实测（实现前）

- RitualFlow 完成是否写入独立 history键、与纪念物解锁的完整链路（本审计只确认聚合排除与 catalog 形状）。  
- 和寅坐壳在「呼吸步 → 静默步」切换时 HUD / 姿态是否需额外 session 标记（需 P1 设计时对照 Sit/Breath 实机）。  
- 本机 `user-*` 音在 Electron vs Web 的持久化路径差异（Ambients 上传已有实现，P1 复用前抽一次只读清单即可）。

---

## 附录 · 已合坐的配方 PR（对照，非本线完成）

| PR | 切片 |
|---|---|
| #1467 | A1a + A5 |
| #1469 | A1b |
| #1471 | A4 |
| #1476 | A2 |
| #1477 | A1c |

A3 导入导出/分享：**未做**。与自定义练习分享（#649/#650）均后置。
