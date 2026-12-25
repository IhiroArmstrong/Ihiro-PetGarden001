# Samatia 产品与工程审计：Yin's Personalization 与 Local AI Operating 层

- **审计日期**：2026-12-25 (UTC+8)
- **代码基准**：`IhiroArmstrong/Ihiro-PetGarden001` · `origin/develop @ 39190f77a`（只读审计）
- **关联 Epics**：`#634`、`#1498`（`#1515` / `#1516` / `#1517`）、`#635`、`#647`（`#811` / `#813`–`#816`）、`#639`、`#646`
- **锚定产品原则**：仅发 macOS Electron 宽屏首包（无 Web 版、窄屏延后至 R2）；无老用户兼容包袱；用户体验高于一切人为红线；不指望用户看帮助中心。

---

## 一、核心结论总览

| 产品层次 | 关联 Epic / 切片 | 当前定性 | 一句话真相 |
|---|---|---|---|
| **Yin's Personalization（个性化层）** | `#634` · `#1498`（`#1515`/`#1516`/`#1517`） | 底层已建 / 体验断层 | L0/L1/L2 协议与 KV 已就位，但**云端 Pack 同步后零消费**，且个性化分散在 4 座孤岛 |
| **Local AI Operating（本地 AI 操作系统层）** | `#635` · `#647`（`#811`/`#813`–`#816`） | 内核扎实 / OS 面未建 | Mac 本地推理栈（Gemma-4-E4B 4.22 GB）与安全闸门成熟，但 **`#635` 独立命令面与统一工具注册表尚未实现** |

---

## 二、Yin's Personalization（个性化层）审计

### 2.1 已经完成了哪些？

| 层面 | 模块 | 关键代码路径 | 状态 | 实测能力 |
|---|---|---|---|---|
| 底层/协议 | YPE L0/L1 门闩与本地检索 | `focus-tiger/src/core/yinPersonalizationEngine.js` | 已合入 | 统一管理三档风格、静默门闩、记忆召回上限（`ypeRecallCap`）与本地 Journey 统计（`morning_settle` / `reflection_frequency`） |
| 底层/云端 | YPE L2 云端同步与删号闭环 | `src/core/ypePersonalizationSync.js` · `cloud/src/routes/ypePersonalization{Ingest,Delete}.ts` | 已合入并绑定 KV | `wrangler.jsonc` 已绑定 `YPE_PERSONALIZATION_KV`（`2b5d3c65fe714991bc31cd60e163dd5e`）；仅上送 H.3 五键白名单，关即删 |
| 底层/算法 | YPE V2 云端签发算法 | `focus-tiger/cloud/src/lib/ypePersonalizationAlgorithm.ts` | 已合入（极简） | 需满 10 次完成（`YPE_MIN_SAMPLE_COMPLETIONS = 10`）才签发 Pack；输出 `returns_often`（`>= 0.6`）与 `reflects_often`（`>= 0.4`）两个静态 token |
| 底层/读层 | Yin 适应层 v1 与读层解析器 | `src/core/yinAdaptationStore.js` · `src/core/prefStateResolver.js` · `src/core/adaptiveNextPractice.js` | 已合入 | T58（`#1451`）支持适应总开关与按邀请类型暂停；`prefStateResolver` 支持习惯时长识别与同意账本 |
| 用户可见 UI | 陪伴风格三档单选 | `focus-tiger/src/ui/YinPersonalMemoryUI.js` | 已上线 | 手动切换 `quiet / default / warm`；仅 `warm` 档会向 `ConfideToYinUI.js` 的 L3 生成传入本地 `morning_settle` |
| 用户可见 UI | 云端个性化同意开关 | `focus-tiger/src/ui/OnboardingHintsUI.js` | 已上线 | 独立同意开关（默认关、关即删云端与本地 Pack 缓存），与记忆/备份/漏斗同意严格隔离 |
| 用户可见 UI | 习惯时长高亮与下次练习建议 | `src/ui/GrowthJourneyDetailUI.js` · `src/ui/AdaptiveNextPracticeUI.js` | 已上线 | 成长详情页管理习惯时长高亮同意；`AwakenCheckInUI.js` 内嵌下一步练习建议 |

### 2.2 尚未完成 / 半成品 / 悬而未决的部分

1. **云端 L2 Pack「只同步、只校验、零消费」（核心断点）**：`ypePersonalizationSync.js` 上传 5 键信号换回 `PersonalizationStatePackV1` 并缓存至 `localStorage`；但 `yinPersonalizationEngine.js` 的 `evaluateYinPersonalizationPolicy()` 仅返回 `packOverlayApplied` 布尔值（不返回 `pack` 本体）且未被 `ConfideToYinUI.js` 调用。`ConfideToYinUI.js:2339–2349` 只读本地风格与本地 `ypeBuildJourneyInsights`。用户打开云端开关后实际零体验变化。
2. **算法极度单薄 + 10 次冷启动门槛过高**：V2 仅 5 个信号键、最多 2 个静态 token，`companionStyle` 仅原样回声不自适应，未满 10 次完成返回 `null`，新用户前几天完全无感。
3. **四座个性化孤岛互不联通**：YPE（`#634`）、Yin 适应层（T58 / `#1515`）、读层 `prefStateResolver`（`#1516`）、个人成长引擎（T105–T110）分散在不同存储和设置入口，用户看不到一张统一的「阿寅现在怎么理解我」面板。
4. **Epic 与切片全部未关单**：`#634`、`#1498`、`#1515`、`#1516`、`#1517` 均仍处于 `open` 状态。

### 2.3 从用户体验出发：欠缺的高价值概念设计

1. **「阿寅眼中的我」透明镜面与一键微调卡**：用 2–3 条克制、非诊断性的事实条目展示当前生效的偏好与观察（如「常用 25 分钟」「偏好安静档」「暂停某类邀请」），每条支持一键纠正、暂停或重置。
2. **首日即有感的「轻适应」冷启动**：不等 10 次完成；结合前 1–3 次练习的极轻显式微选择，让新用户第一天就能体验到「被记住但不过界」。
3. **「为什么此刻安静」的克制反馈与反向纠偏**：把 YPE 文档第四问（“像知道何时不说话吗？”）做成双向闭环，允许用户在提醒或建议处一键标“最近少打扰我”直接写回 `yinAdaptationStore`。
4. **设置页「Yin 与我的默契」一处收口**：把风格、记忆、适应层、云端 YPE 开关归入同一清晰分区，用一句大白话讲清“只存本机”与“云端增强”，不依赖帮助中心。

---

## 三、Local AI Operating（本地 AI 操作系统层）审计

### 3.1 已经完成了哪些？

| 层面 | 模块 | 关键代码路径 | 状态 | 实测能力 |
|---|---|---|---|---|
| 桌面运行时 | Electron 本地推理与模型管理栈 | `desktop/companion/l0{Main,Child,Download,ModelProfiles}.js` · `l1{Runtime,Hold,EmbeddingHold}.js` | 非常扎实 | `node-llama-cpp` 子进程隔离；默认 **Gemma-4-E4B-it-UD-Q4_K_XL**（`Model4E4`，4.22 GB，HF+镜像+SHA256），回滚 `gemma4-e4b-jc`（5.34 GB），保留 `qwen3-1.7b`（1.11 GB） |
| 安全与商业门禁 | 主进程付费鉴权 + T124 相关性与安全护栏 | `desktop/companion/companionMainEntitlementGate.js` · `l2{Persona,Sanitize,MedicationDosageBoundary}.js` | 2026-12 已收口 | PR `#2348`/`#2349`/`#2352`/`#2361` 恢复付费门禁；PR `#2397`/`#2400`/`#2404`/`#2488`/`#2489`/`#2570` 完成盲测门禁、控制符清理与医疗剂量边界 |
| 用户可见 AI | Thought Drop L3 与 Reflection 本地生成 | `src/ui/ConfideToYinUI.js` · `desktop/companion/l1Runtime.js` | `en/ja` 开放，`zh` 暂闭 | Mac 宽屏付费用户可用 `en/ja` 本地生成；`zh` 走固定口径且不调模型，中文危机转介仍最高优先 |
| 用户可见语音 | 专注开始/结束语音指令（Slice 0–3） | `src/ui/VoiceCommandChrome.js` · `VoiceCommandUndoToast.js` · `FocusDurationPickerUI.js` · `FocusSitAdjustUI.js` | 仅英文规则 | Mac 宽屏英文界面支持语音开始专注（含缺时长 chip 与撤销条）和坐中说 `I'm done` / `Rise` 结束专注 |
| 用户可见捷径 | `Hi Yin, please...` 快捷操作通道（T10 第一刀） | `src/core/yinVoiceCommandRunner.js` · `yinVoiceOperatingSession.js` · `ConfideToYinUI.js` · `HelpCenterUI.js` | 4 条硬编码指令 | 仅支持 `backup`、`forget_all`、`open_journey_log`、`switch_language`，采用语音复述 + 语音确认 |

### 3.2 尚未完成 / 半成品 / 悬而未决的部分

1. **`#635` 独立 Auto-Operating 命令面完全未建**：`LOCAL_AI_OPERATING_LAYER.md` §8 与 T10 第二刀规划的独立操作入口尚未实现（仍标为“只设计，无运行时”）。
2. **无统一 Tool Registry 与三级权限确认协议**：文档 §7 规划的 READ（`inspect_backup_status` / `inspect_settings`）、WRITE（`export_journey` / `change_setting` / `check_app_update` / `update_app`）、DESTRUCTIVE（`bulk_delete` / `erase_all_data`）均未建注册表，目前只是 `yinVoiceCommandRunner.js` 中的 4 个 `if` 分支。
3. **指令解析仍为 100% 英文正则，未接入本地 AI 理解**：不支持中文/日语自然语言操作；不支持暂停、加时、换坐姿、全局快捷键；纯语音确认在静音办公场景极易失败。
4. **`#647` Phase 1A/1B/1C 验收长期积压**：`#813`（1A Show memory）、`#814`（1B Journey/Presence）、`#815`（1C 场景 AL）仍待 Mac Electron 实机人工验收；`#811`/`#816`（Reflection Companion shipping）仍阻塞在 PO Brief 拍板。
5. **4.22 GB 本地模型的桌面运维体验缺口**：缺少开箱即用的磁盘/内存体检、后台可暂停断点续传可视化、低电量/合盖内存释放，以及“本机离线 vs 云端增强”实时状态透明。

### 3.3 从用户体验出发：欠缺的高价值概念设计

1. **Mac 桌面克制命令面板（`⌘K` / 轻听双模态）**：严守「阿寅陪伴 ≠ 操作系统」的心理隔离，提供支持键盘 + 语音的桌面命令条，内置 3–5 个可点选示例动作，无需背英文咒语、无需查帮助中心。
2. **「结构化预览卡 + 一键确认 + 统一撤销」执行协议**：READ 类即时出卡；WRITE 类先出预览确认卡并附执行后 Undo Toast；DESTRUCTIVE 类走显式二次确认，替代脆弱的纯语音确认。
3. **4.22 GB 本地大脑的「开箱即用」下载与硬件管家**：下载前提示磁盘需求与剩余空间、支持后台暂停/断点续传、下载完成前无缝由固定库兜底、设置页可一键释放缓存与空闲自动卸载模型内存。
4. **「本机私密 vs 云端增强」实时状态微标**：在 Confide 与命令面顶部给出极克制的单行状态提示，让用户一眼放心倾诉未离开本机。

---

## 四、对照最新规划的差距与分阶段推进计划

### 阶段一：首包前（Release 1 必补最小闭环）
1. 清空 `#647` 积压的 Mac Electron 实机验收（`#813` / `#814` / `#815`），并拍板 `#811` Reflection Companion shipping。
2. **YPE 云端 Pack 二选一止血**：要么首包暂隐云端个性化开关（推荐），要么快速接入 1 处用户可感知的温和文案/适应效果，避免空转开关上线。
3. 补齐 4.22 GB 本地模型开箱下载最小体验闭环（空间体检、进度与暂停、下载中不阻断主流程）。
4. 在设置页收口个性化四岛，做到无需翻帮助中心即懂。

### 阶段二：首包后紧接（Release 1.x / Release 2 核心深化）
1. 上线「阿寅眼中的我」透明微调卡 + 首日轻适应，正式收口 `#1498` / `#1515` / `#1516` / `#634`。
2. 启动 `#635` Local AI Operating Layer V1：统一 Tool Registry（READ / WRITE / DESTRUCTIVE 三级权限 + 预览确认卡 + 撤销条）+ Mac `⌘K` 桌面命令面板（文字+语音双模态）。
3. 扩展至 `en/zh/ja` 三语自然语言指令，用本地模型做受控槽位提取（执行闸门仍由确定性代码硬锁）。

### 阶段三：远期 / 暂不急做（避免过度工程）
- 云端黑盒推荐与概率主动开口（坚持克制、禁止临床标签）。
- 开放式 Agent / MCP 外部生态与跨 App 自动化。
- 单用户本地模型微调（LoRA）及手机窄屏语音/操作适配（窄屏已明确延后至 R2+）。

---

## 五、待你拍板的下一步（含推荐项）

- **方案 A（推荐 · 最合理）**：**首包前做最小体验止血，首包后立刻启动 R1.x 双线深化**。首包前只完成上述阶段一 4 项轻量收口（不拖慢 Mac 首发 DMG），首包后用 2 个聚焦 Brief 分别打通「统一默契面板」与「Mac 命令面 V1」。
- **方案 B（不推荐）**：首包前直接开干 `#635` 命令面板 + YPE V3 重写（跨模块改动大，明显拖慢 Mac 首包发布）。
- **方案 C（不推荐）**：首包前两条线原样不动（新用户会直接撞上空转云端开关、4.22 GB 模型下载阻力与分散开关理解成本）。

> 若拍板**方案 A**，顺手确认一个细节即可开工：首包中「YPE 云端个性化开关」采用 **暂隐，待 R1.x 接上真实可感知效果再露出（推荐）**，还是 **首包前快速接 1 处温和文案**？

---

## 六、2026-12-25 17:47–18:12 跨线融合对齐与 Armstrong 最终拍板

经与 Ledgie-账本盯盘员对齐人机共修三包方案，并于 **2026-12-25 18:12 (UTC+8)** 获 Armstrong 确认无冲突并批准推进，最终合并口径如下：

### 6.1 个性化层 × 人机共修的四点融合边界（与共修包 1–3 零冲突）
1. **首日轻适应合并**：不再在 YPE 另造冷启动算法，直接以共修包 1（`T108 → T107 + T85`）+ 包 2（本机数据无弹窗直喂本地 AI）作为首日主引擎；YPE 保留本地 L0/L1（三档风格、静默门闩、召回上限），后续改读同一份 `growth-state.v1`。
2. **学习环明确分工**：**T85** 管「内容/方向有没有帮助」，**T58 `yinAdaptationStore`** 管「节奏/打扰频率」（一键「最近少打扰我」直接写回），不叠两套反馈控件。
3. **统一可感知出口**：「阿寅眼中的我」透明微调卡 + 设置页「Yin 与我的默契」合体，既补齐共修缺的「可感知环」，又消除个性化四座孤岛（保持克制、观察式、非诊断口吻）。
4. **云端 YPE L2 开关首包暂隐**：对齐「本机数据直喂、无需同意弹窗」的新口径，首包暂隐零消费的云端 YPE 开关，延至 R2+ 跨设备同步再议。

### 6.2 最终合并推进顺序（已交 Grokie 统筹排单）
- **当前在途（不打断）**：共修包 1–3（Fixie-甲/乙/丙）照常完工合入。
- **阶段一 · 首包前紧接（4 项轻量止血，零冲突）**：
  1. 暂隐空转的云端 YPE L2 开关（`focus-tiger/src/ui/OnboardingHintsUI.js`）；
  2. 设置页轻量收口为「Yin 与我的默契」一处分区（归拢风格/记忆/适应层，开箱即懂，不依赖帮助中心）；
  3. 补齐 4.22 GB 本地 Gemma 模型开箱下载最小体验闭环（下载前磁盘空间体检、进度与暂停/断点续传、下载完成前无缝由固定库兜底不阻断主流程）；
  4. 合并 `#647`（`#813`/`#814`/`#815`）与共修 `T124` 的 Mac Electron 真机验收为同一轮，并同步请 Armstrong 拍板 `#811` Reflection Companion shipping。
- **阶段二 · 首包后紧接（R1.x / R2 核心深化）**：
  1. 上线「阿寅眼中的我」透明微调卡 + 一键「最近少打扰我」写回 `yinAdaptationStore` + YPE 本地层改读统一 `growth-state.v1`（收口 `#634` / `#1498` / `#1515`–`#1517`）；
  2. 启动 `#635` Local AI Operating Layer V1：统一 Tool Registry（READ / WRITE / DESTRUCTIVE 三级权限 + 结构化预览确认卡 + Undo Toast）+ Mac `⌘K` 克制命令面板（文字+语音双模态，免背英文咒语、免查帮助中心）+ 本机私密 vs 云端增强单行微标 + `en/zh/ja` 三语受控槽位提取。
- **阶段三 · 远期 / 暂不急做**：云端黑盒推荐、开放式 Agent/MCP 跨 App 自动化、单用户 LoRA 微调与窄屏适配（R2+）。
