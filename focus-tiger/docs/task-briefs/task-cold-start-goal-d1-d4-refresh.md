# Task Brief · 冷启动今日方向 D1–D4 刷新（两级菜单）

> **状态（2026-12-19）**：**PO 已定规格**；本文件是口径锁。  
> **本 PR（刀 1）**：**A 类 · 纯文档**。不改 `focus-tiger/src/**`、不改 locale、不改 `WhySamatiaDeckUI.js`、不改 `GROWTH_JOURNEY*.md`。  
> **刀 2（代码）**：**B 类**。须等 Checkerie **Brand Tagline 刀 2** 合入 `develop` 后再开，避免与 `WhySamatiaDeckUI.js` 及冷启动相关文件撞车。  
> **分支**：`docs/brief-cold-start-goal-d1-d4-refresh`（首版口径）· **`docs/home-yin-greeting-part-a-and-d5-orientation`（2026-12-19 顶栏问句 + D5 取向卡口径）** · 刀 2 另开 `feature/cold-start-goal-d1-d4-refresh`（建议名，实现时再定）。  
> **关联首页问候**：首包 Yin 顶栏问候 Part A 见 [`task-home-yin-greeting-part-a.md`](./task-home-yin-greeting-part-a.md)（与取向卡并行、不同 surface）。  
> **关联**：[`task-cold-start-goal-onboarding.md`](./task-cold-start-goal-onboarding.md) · [`task-today-direction-help-entry-and-options-version.md`](./task-today-direction-help-entry-and-options-version.md) · [`task-t76-cold-start-quiet-sit.md`](./task-t76-cold-start-quiet-sit.md) · [`task-brand-human-within-tagline.md`](./task-brand-human-within-tagline.md) · [`task-why-samatia-story-and-7-guides.md`](./task-why-samatia-story-and-7-guides.md)

## 0. 大白话

第一次打开（或之后主动重选「今日方向」）时，卡片**顶端明确渲染**一句温和提问，再列方向选项。尚无练习积累的新用户只见 **D1–D4 + Just looking around（5 项）**；累计完成 **≥3 次练习** 或 **≥3 个练习日** 后，用户重开「今日方向」时一级自然多一项 **D5（共 6 项）**。选「只是看看」就进首页。选 D1–D5 任意一项，卡片原地换成该方向的轻量功能菜单；点一项就进**已经存在**的产品入口。首页底部五阶段旅程条里的 **D5 入口位置与计划不变**；本卡是在符合条件时**多给一条同向指路**，不替代旅程条。

---

## 1. 产品拍板（2026-12-19 · 勿再问，除非书面改口）

| 项 | 口径 |
|---|---|
| 交互模型 | **两级**：选方向 → 展开该方向的关联功能菜单。禁止一级点完就按 T76 旧映射立刻跳走（D1–D4）。 |
| 顶栏问句 | 取向选择卡**顶端固定渲染**温和标题（非仅靠副文案）：**EN** `How would you like to be here today?` · **JA** `今日は、ここでどう過ごしますか？`（**替换**旧 `What would you like to do today?` 及各处不一致问句；首包 **EN + JA** 双语进新切片，**zh 首包不做**）。 |
| 一级卡 | **问句 + 选项**：新用户 **5 项**（D1–D4 + `Just looking around`）；满足练习门槛后 **6 项**（同上 + **D5**）。 |
| `browse` | 选后**直接关卡进首页**，**不出**二级菜单。恢复完整文案 `Just looking around`（切片里被缩短的 `Just looking` 作废）。 |
| 二级 | 卡片**原地平滑切换**（不是新开一张 overlay）。带**返回上一层**。点任一落点后直达现有入口，并照旧写 seen + 当次会话 choice。 |
| D5 | **首页底部旅程条**：保留原计划在底栏五阶段旅程条的位置与浮现节奏（Coordie 线），**本 Brief 不改** `GROWTH_JOURNEY*.md`。**取向选择框**：在用户 **尚无练习积累** 时**不展示** D5；当 **累计完成 ≥3 次练习** 或 **≥3 个练习日** 后，用户重开「今日方向」时一级**露出 D5**（与 D1–D4 同级；选 D5 进该方向二级菜单，落点与旅程条 D5 菜单 **SSOT 一致**，刀 2 接现网/Coordie 常量，本刀 1 不发明新 id）。 |
| 版本号 | 真新增 choice id `confide` → `COLD_START_GOAL_OPTIONS_VERSION` **2 → 3**。D5 显隐由练习门槛 gate，**不**为此单独 bump 版本号。沿用已有迁移与刷新横幅，**禁止**另造版本体系。 |
| 首包视口与语言 | **仅** Mac 宽屏 **`1280×800`**（验收主档）；**EN + JA** 双语。窄屏 **375 / 390** 延后至**第二发布**。Electron / Web 壳按下面显隐表。 |
| 首包产品与迁移 | **Samatia 尚未首次发布**：无老用户迁移 / 兼容包袱；门槛与 D5 规则按新用户首日即生效书写即可。 |
| T76 四项锁 | **本拍板覆盖** T76「不要第五项 / 仍四项」：一级改为五选项。T76 的「卡面点 D 向立刻直坐 / 立刻呼吸」改为「进该方向二级菜单」；D1 主推项仍可直坐并跳过冗长 Arrival。 |

---

## 2. 范围声明

### 刀 1（本 PR）做

- 锁定交互、选项 id / 英文文案、二级菜单清单、分刀、验收与变体。
- 登记 `task-entries` + `tracker-entries` 碎片。
- **不**跑全量测试 / e2e。

### 刀 2（另 PR，本文件只锁规格）做

- 改冷启动选项集合、卡面文案切片、两级 UI、Electron/Web 显隐、`resolveColdStartGoalAction`（一级不再直接导航；导航发生在二级落点）。
- 须同步 **Why Samatia 小册 P5 四选一** 与 **手动重开的独立四选卡**（`ColdStartGoalCardUI`），避免两处选项分叉。
- 单测 + 定向 e2e（宽屏）。locale **新切片**，不改 `en.json` / `zh.json` / `ja.json` 总字典。

### 明确不做（两刀都不做）

- 不改 `WhySamatiaDeckUI.js` **于本刀 1**；刀 2 也须等 Brand Tagline 刀 2 合入后再动该文件。
- 不实现 D5 旅程条 / 不改 `GROWTH_JOURNEY.md` / `GROWTH_JOURNEY_IMPLEMENTATION.md`。
- 不新建练习引擎、不新开付费墙、不把 Confide 接到 Web 测试壳。
- 不把答案写成跨会话用户画像；仍是 seen 本地标记 + **session choice**（与 Practice Identity 分轨）。
- 不因纯文案微调 bump 版本号以外的第二次 bump；本次 bump 的唯一理由是新增 id `confide`。
- 不把窄屏 **375 / 390** 纳入首包验收；不把 **zh** 纳入首包 locale 验收。

---

## 3. 一级选项（id · 英文 · 展示顺序）

### 3.0 顶栏温和问句（强制 · 首包 EN + JA）

| 语言 | 卡顶标题（须可见渲染） |
|---|---|
| EN | `How would you like to be here today?` |
| JA | `今日は、ここでどう過ごしますか？` |

刀 2：一级卡 DOM **顶端**展示上述标题（独立 `h*` / 标题行），**不得**仅藏在 aria 或 tooltip；**不得**继续用 `What would you like to do today?`。Why Samatia P5 若仍用 `How would you like to begin?` 可暂保留至 Tagline 刀 2 统一，但**独立今日方向卡**以本表为准。

### 3.1 新用户 5 项 / 达标用户 6 项

展示顺序（上→下）**以此表为准**（现网顺序是 mindfulness → breath → study-work → browse，刀 2 须重排）。**D5 行仅在练习门槛满足时出现**（见 §1 拍板表）：

| # | 方向 | choice id | 主行（en） | 副行（en） | 壳 |
|---|---|---|---|---|---|
| 1 | D1 | `study-work`（复用） | Focus without the noise | Start when you choose. | Electron + Web |
| 2 | D2 | `breath`（复用） | Reset between moments | After a meeting, or at the end of the day. | Electron + Web |
| 3 | D3 | `mindfulness`（复用） | Go deeper into stillness | Mindfulness, a little further in. | Electron + Web |
| 4 | D4 | `confide`（**新增**） | A quiet place for my thoughts | Private, gentle, yours alone. | **仅 Electron 首包壳**；Web 测试壳按「Web 不接 Confide」**隐藏整个 D4 一级入口** |
| 5 | 保留 | `browse`（复用） | Just looking around | （可无） | Electron + Web |
| 6 | D5 | **与旅程条 SSOT 一致**（刀 2 接现网 choice id，本刀 1 不造名） | （en 主行以 growth / Coordie 锁定的 D5 一级文案为准） | 无连胜、无 FOMO 副行 | **门槛后** Electron + Web（Web 若整条旅程条未上线则按现网门隐藏） |

**练习门槛（D5 一级可见）**：`completedPracticeCount ≥ 3` **或** `distinctPracticeDays ≥ 3`（与 growth journey 练习日记数据源一致；刀 2 单测须锁 OR 语义）。未达标：一级列表**不得**出现 D5 行，仍可为 5 项。首装自动卡与手动重开「今日方向」**同一 gate**。

**禁止**：一级主行写 Zazen / 坐禅 / zen master / 连胜 / streak / FOMO。

**我认为最合理的（Web × D4）**：Web **隐藏整个 D4 入口**，不要做成「没有倾诉主推项的半残二级菜单」。Quiet Together / 小圈仍走现有菜单与首页入口。

---

## 4. 二级关联功能菜单

二级是**指路到现有入口**，不是新功能。刀 2 须接现网 handler；入口名如下。可选第 4 项默认 **Electron 可做、Web 不做**（除非该向在 Web 也已有对等设置页）。

### 4.0 视觉层级（PO 2026-12-19 补 · 强制）

| 方向 | 菜单样式 | 第 1 项 | 其余项 | 原因 |
|---|---|---|---|---|
| **D1** · **D4** | **1 主 + N 次** | **视觉主项**：高亮 / 主按钮样式（暖米玻璃卡内的金/主 CTA，不得做成与下列项同权重的四等分列表） | **次级入口**样式（文字链或次按钮，视觉轻于主项） | **D1**：来找极简专注的新用户点进菜单第一行就能一键坐下，不增加选择负担。**D4**：首日打开时「内在镜子」仍为空，以 Thought Drop 为视觉主项、其余放次级入口最合理。 |
| **D2** · **D3** | **平级 4 项** | 与其余三项**同一权重** | 同一列表样式 | 四项权重平等，**无**单独高亮主项。禁止把第 1 项做成主 CTA、下面三项做成小字链。 |

刀 2 验收：截图或 e2e 能区分「D1/D4 主按钮 vs 次级入口」与「D2/D3 四等分行」。不另造第三种层级。

### 4.1 D1 · `study-work`（3 项；Electron 可含第 4 项 · **1 主 + N 次**）

| # | 用户意图 | 落点（现有） | 备注 |
|---|---|---|---|
| 1 | 直接开始安静同坐 | 跨工具 / 极简短坐（**视觉主项**） | **跳过冗长 Arrival**；默认 across-tools 或现网等价极简短坐。主按钮样式。 |
| 2 | 选陪伴方式 | Companion Mode 选择器 | 次级入口。你在这里 / 离开一会儿 / 跨工具心流 |
| 3 | 选这次坐多久 | 现有时长选择 | 次级入口。不新增档位 |
| 4 | 桌面快捷键与菜单栏 | Settings 对应区 | 次级入口。**可选 · 仅 Electron** |

### 4.2 D2 · `breath`（4 项 · **平级**，无单独高亮主项）

| # | 用户意图 | 落点（现有） | 备注 |
|---|---|---|---|
| 1 | 一分钟短呼吸 / 接地复位 | Micro-ritual | **无付费墙**。与下列三项**同权重**，不作主按钮 |
| 2 | 清晨 / 收工 / 情绪复位仪式 | 过渡仪式入口 | **遵守现有会员权益门**；未购不得假装已开、不得哑点击 |
| 3 | 一天五个时刻指南针 | Five Moments | 现网 Compass |
| 4 | 我的练习 | My Practices | 模板与自编排入口 |

### 4.3 D3 · `mindfulness`（4 项 · **平级**，无单独高亮主项）

| # | 用户意图 | 落点（现有） | 备注 |
|---|---|---|---|
| 1 | 到场引导练习 | Arrival Practice | |
| 2 | 跟着引导坐 | Guided Meditation | |
| 3 | 带着一个问题静坐 | Sit with a Question / 世俗禅意疑情 | |
| 4 | 每日觉察 / 正念剧场 | Daily Noticing **或** Mindful Theater | 刀 2 接现网已上线的那一个主入口；两者都在则本项打开选择器或主推 Daily Noticing（**我认为最合理的**是 Daily Noticing 为默认，Theater 若未购/未上线则隐藏） |

### 4.4 D4 · `confide`（Electron 首包 3 项，可含第 4 项 · **1 主 + N 次**）

| # | 用户意图 | 落点（现有） | 备注 |
|---|---|---|---|
| 1 | 私密倾诉 | Thought Drop / Confide | **视觉主项 · Electron 专属**。首日镜子为空，故主按钮落在此项 |
| 2 | 安静同坐与小圈 | Quiet Together / Focus Circle / 请人同坐 | 次级入口。现网圈子入口 |
| 3 | 内在镜子 / 本机成长回看 | 本机回顾面 | 次级入口。须展示「原文只留本机、随时可看可忘」——**不**把原句送云 |
| 4 | 阿寅怎么陪你 / 人机共修约定 | 现网共修约定 / 陪伴说明 | 次级入口。**可选** |

Web：因隐藏 D4 一级入口，本表不在 Web 首包验收。

### 4.5 D5 ·（门槛后 · 二级与旅程条 SSOT）

用户选一级 D5 → 原地展开 **D5 关联功能菜单（4 项）**，落点与首页底部旅程条点开 D5 的菜单 **同一 SSOT**（刀 2 接 Coordie / 现网实现，**不改**本 Brief 刀 1 的 `GROWTH_JOURNEY*.md`）。视觉层级：**平级 4 项**（与 D2/D3 同级列表，无连胜主 CTA）。未达门槛时本节约束不适用（无 D5 一级）。

### 4.6 二级通用交互

- **返回**：二级左上（或卡顶）明确「返回」控件，0–1 秒回到一级（当前可见 5 或 6 项），**不**写 seen（尚未选定落点）。
- **Esc / 点卡外**：与现网关卡一致；一级 browse 语义不变。二级未选落点时关卡 **不**把方向 id 当成已完成选择（可把当次停留记入 session 仅供调试，**不得**当画像）。
- **选定任一二级落点**：`markColdStartGoalSeen` + session choice = 该方向 id（D1–D5）+ 打开对应入口。同时 `markColdStartGoalOptionsVersionSeen`（与现网「完成任一非 browse 选择即视为已知晓新选项」一致）。
- **browse**：关卡、进首页、写 seen（与现网「跳过仍算见过卡」一致，除非现网 browse 不写 seen——刀 2 **继承现网 browse 的 seen 行为，不另发明**）。现网 Just looking 的张望语音（若开关打开）仍可播，属已好清单，不是新功能。

---

## 5. 版本号、迁移、刷新横幅

对照 [`task-today-direction-help-entry-and-options-version.md`](./task-today-direction-help-entry-and-options-version.md) §4 与 T76 §4.1。

| 项 | 刀 2 必须 |
|---|---|
| 常量 | `COLD_START_GOAL_OPTIONS_VERSION`：**2 → 3**（现网 develop 已是 **2**） |
| 数组 | `COLD_START_GOAL_CHOICES` = `['study-work','breath','mindfulness','confide','browse']`（Web 运行时构建列表时去掉 `confide`） |
| 新增 id | `confide`；`resolveColdStartGoalAction('confide')` 在一级**不再**直接打开 Confide——一级只切二级；二级第 1 项才打开 Confide |
| 旧 id | 继续保留 `COLD_START_GOAL_LEGACY_CHOICES` = `focus` / `calm` 不导航 |
| 横幅 | 已有 `today-direction-options-banner`：seen 已写且 options-seen &lt; 3 → Idle 轻提示；Dismiss 亦 mark 3；**不**强制重走完整冷启动 |
| 迁移 | **不**另造 key。T76 的「无 options-seen 则视为 1」继续有效；已看过 T76 四项的用户 options-seen=2，bump 到 3 后应再看到一次轻提示 |
| 不 bump | 仅改译文 / 仅改副行标点 |

刀 2 PR 描述须含旧 Brief §4.2 四项：版本 +1、增了哪个 id、二级落点映射、tracker「选项版本 3 轻提示 + 两级菜单」。

---

## 6. 变体矩阵（A10）

| 变体 | 入口 / 前置状态 | 预期（可见结果） | 自动化 |
|---|---|---|---|
| Electron · 宽 1280×800 首装 · 无练习记录 | `cold-start-goal-seen` 未写 | 卡顶 EN/JA 问句可见；一级 **5 项** D1–D4 + Just looking around；**无 D5** | 刀 2 补 e2e |
| Electron · 宽 1280×800 · 练习达标 | ≥3 次练习或 ≥3 练习日；手动重开今日方向 | 一级 **6 项**（含 D5）；底栏旅程条 D5 仍按原线，不与卡互斥 | 刀 2 补 |
| Electron · 点 D1 | 一级可见 | 原地切 D1 菜单（3 项 + 可选第 4）；第 1 项主按钮，其余次级；有返回 | 刀 2 补 |
| Electron · D1 主项 | 二级 D1 | 开安静同坐，跳过冗长 Arrival | 刀 2 补 / 锁现网直坐契约 |
| Electron · 点 D2 / D3 | 一级可见 | 原地切平级 4 项（无单独高亮主项） | 刀 2 补 |
| Electron · 点 D4 | 一级可见 | 原地切 D4：Thought Drop 主按钮，其余次级 | 刀 2 补 |
| Electron · 点 D5 | 一级可见且门槛已满足 | 原地切 D5 平级 4 项；与旅程条 D5 菜单一致 | 刀 2 补 |
| Electron · D2 项 1 | 二级 D2 | 1 分钟 Micro-ritual，无付费墙 | 刀 2 补 |
| Electron · D2 项 2 未购会员 | 二级 D2 | 走现网权益门（提示或已购态），禁止哑点击 | 对照现网仪式门 |
| Electron · D4 项 1 | 二级 D4 | 打开 Confide / Thought Drop | Electron e2e |
| Electron · `browse` | 一级 | 关卡进首页，无二级 | 刀 2 补 |
| Electron · 返回 | 任二级 | 0–1s 回到一级，未见二级落点则不当完成选择 | 刀 2 补 |
| Web 测试壳 · 首装 | 非 Electron | 一级 **无** D4/`confide`；其余四项 + 两级（D1–D3）可用 | 刀 2 补 |
| Web · 不得出现 Confide | 任意 | 无 D4 入口、无二级倾诉项 | 契约测试 |
| 选项版本 3 横幅 | seen 已写、options-seen=2、Idle 非 busy | 现网轻横幅；CTA 开卡（一级已是五选项）；Dismiss 不再追问 | 沿用 banner 测 |
| 手动重开 | ⋯ Preferences / 首页 Today 球 | 打开**同一套**两级卡（不是旧四项直跳） | 回流 |
| Why Samatia P5 | 首装小册未 Skip | P5 选项集合与独立卡 **同一 SSOT** | 刀 2；**等 Tagline 刀 2 合入** |
| 窄屏 375 / 390 | 任意 | **第二发布**；首包不得假绿 | 延后 |
| en / ja | 刀 2 切片 | **首包仅 EN + JA** 进新切片；卡面承诺以 **en 本表** 为锁，日语不得把 Zazen 写上一级 | 切片检查 |
| zh | 任意 | **首包不做**；不得阻塞 EN/JA 刀 2 | 第二发布 |

---

## 7. 点击反馈（0–1 秒）（A14）

| 控件 / 入口 | 点击后 0–1 秒内用户看到什么 | 持久化：挂起 / 成功 / 失败 |
|---|---|---|
| 一级 D1–D5 | 卡体不关；选项区换成该方向菜单 + 返回；无第二张遮罩。D1/D4 立刻能辨认主按钮；D2/D3/D5 列表同权重 | 此时**不**写 seen（尚未落点） |
| 一级 `browse` | 卡 + backdrop 开始关闭，露出首页 | 继承现网 browse 的 seen 写法 |
| 二级任一项（免费入口） | 本卡开始关或让位，目标现网面板/练习出现 | 写 seen + session choice；quota 失败不得卡死 UI（与现网 gate 静默失败策略一致） |
| 二级付费门后的仪式（D2 项 2） | 0–1s 内见到现网门（已购打开 / 未购说明或 Support 路径），禁止无反馈 | 不新造 Stripe 会话，走现网 |
| 返回 | 回到一级五选项 | 不写 seen |
| Esc / 点空白 | 关卡，与现网 growth 卡一致 | 未落点不把 D1–D4 当完成选择 |
| 选项刷新横幅 CTA / Dismiss | 与现网 banner 相同 | mark 版本 3 |

不在 `SILENT_BEHAVIORS.md` 的点击一律要有可见结果。

---

## 8. 边缘状态（A14）

| 边缘状态 | 预期 |
|---|---|
| Web 测试壳 | 无 D4；Confide 入口不从本卡出现 |
| Electron 但 Confide 模型未 ready | D4 一级仍可进二级；主推项走现网 Confide 未就绪态（禁用或明确等待），禁止哑点击 |
| 已购 / 未购过渡仪式 | D2 项 2 遵守现网会员门 |
| 配额 / 私密模式写盘失败 | 卡仍可关；不得因 setItem 抛错卡在二级 |
| overlayBusy（Arrival / Focusing / Celebrate） | 自动首卡与版本横幅仍走现网 defer / suppress；本任务不改 busy 表语义 |
| 小册与独立卡并存 | 禁止 P5 与独立四选卡同时可见 |
| 窄屏 | 首包不验收；刀 2 不得声称窄屏已好 |
| 老用户 options-seen=2 | 只出轻横幅，不自动挡花气泡重弹整套 Why Samatia |

---

## 9. 共用机制核对（COLLAB §7）

1. **overlayBusy**：两级切换发生在**已打开的**冷启动卡 / Why Samatia P5 **内部**，不新开 `coldStartGoalOpen` 之外的 overlay。**结论**：busy 仍由现网 `coldStartGoalOpen` / deck occupancy 承担；禁止二级再挂一张 z≥17 遮罩。Confide 面板仅在 D4 落点后按现网 Confide open 路径出现。  
2. **HUD 呼吸**：本任务不新增 breath 驱动者。二级「一分钟呼吸」走现网 Micro-ritual，HUD 仍由该练习现网接线驱动。**结论**：不改 `overlayBreathing` 表。  
3. **z≥17 遮罩**：不新增 dim 消费者。Support FAB / Ambient 音符 / 菜单逃生舱继续走 idle-chrome。**结论**：`#yin-support-modal` 不进本卡；本任务不是玻璃叠层枢纽（不改 `glassCardDeck.js`）。  
4. **新建可点击叠层**：二级**不是**新 `OVERLAY_UI_SURFACE` 行。版本横幅沿用已登记 banner。**结论**：刀 2 若误把二级做成独立 modal，须停下来改回「卡内切换」。  
5. **后台网络**：不涉及非点击请求。D4 Confide 发送仍是用户点了才发，走现网。  
6. **受保护路径**：不改 Support FAB / 三卡 CTA / Checkout API。

---

## 10. 功能冲突扫描（实现前 · 对照 `SCENARIO_TESTS.md`）

相邻：场景 W / 冷启动四选卡（#952 · #956 · T76）· Today direction 手动重开与选项横幅 · Why Samatia 五页小册 P5 · Just looking around 张望语音 · Confide Electron 专属 · 首页旅程短行（D5 / Coordie）· Practice Identity。

| 轴 | 判断 |
|---|---|
| 强度 | 一级多一次点击（D1–D4），browse 仍一次。低于 Confide / 危机 / 完整 Arrival。与「不制造焦虑」一致。 |
| 语气 | 观察式、可跳过；无连胜、无 FOMO。D5 仅在练习门槛后出现，避免首日把「无压力」压成必选项。 |
| 职责 | 二级只**路由到已有入口**，不与 Help Center、? 简介卡抢「第一次讲产品故事」（那是 Why Samatia / Tagline 刀 2）。底部旅程条 D5 仍归 Coordie 线；取向卡 D5 为**达标后的第二条同向入口**。 |

**覆盖 T76 冲突点**：T76 要求一级点 mindfulness / study-work 立刻直坐。本拍板改为直坐放在 **D1 二级主推项**（及 D3 菜单里的到场/引导等）。这是 PO 书面升级，不是实现时自行加摩擦。

**无待拍板疑点**（PO 已定）。刀 2 仍须等 Tagline 刀 2，那是文件冲突，不是产品冲突。

---

## 11. 已好清单（刀 2 不得改坏）

- 菜单 `⋯` / 抽屉抓手可点；Esc 只关最上一层。  
- `browse` 进首页，不打开练习。  
- 选项刷新横幅可跳过、busy 时 suppress。  
- T76 直坐跳过 Arrival 的能力**保留在 D1 主推项**（不是删掉直坐）。日常底栏 Sit with Yin 仍走 Arrival。  
- Practice Identity 不被本卡污染。  
- Confide 原句不进云；Web 不接 Confide。  
- Why Samatia Skip / 已读标记与 `cold-start-goal-seen.v1` 现网契约。  
- 付款 CTA 与 Support 大卡 z。

---

## 12. 分刀与依赖

| 刀 | 类 | 做什么 | 依赖 |
|---|---|---|---|
| **刀 1 · 本 PR** | A | 本 Brief + task/tracker 碎片 | `origin/develop` |
| **刀 2** | B | 运行时：选项 v3、两级 UI、切片、单测、宽屏 e2e | **本 Brief 合入** + **Checkerie Brand Tagline 刀 2 合入**（`WhySamatiaDeckUI.js`） |
| D5 旅程条（底栏） | 另线 | Coordie | 不阻塞刀 1；取向卡 **门槛后** 露 D5 由冷启动刀 2 接 SSOT，**不改** `GROWTH_JOURNEY*.md` |

刀 2 建议 touch 列表（实现时以当时 develop 为准，本刀 1 **不改这些文件**）：

| 区域 | 文件（预期） |
|---|---|
| Gate | `src/core/coldStartGoalGate.js` + 单测 |
| 独立卡 | `src/ui/ColdStartGoalCardUI.js` + 单测 |
| 小册 P5 | `src/ui/WhySamatiaDeckUI.js`（**Tagline 刀 2 之后**）· `whySamatiaDeckColdStartHandlers.js` |
| 接线 | `src/main.js` 选择处理（一级切二级 / 二级才 `handleColdStartGoalSelect`） |
| i18n | **新** `src/locales/slices/…json` + `localeSliceModules.js` |
| 文档 | `SHARED_RESOURCES.md` 仅当新 key；本任务默认不新 key |
| e2e | 宽屏定向 spec；**不**把窄屏写入首包必绿 |
| tracker | 刀 2 自己的 `tracker-entries/feature-…` |

---

## 13. 验收

### 刀 1（本 PR）

- [ ] Brief 含拍板表、一级 id/文案、二级 3/4/4/3、版本 2→3、分刀、A10/A14/共用机制/冲突扫描。  
- [ ] 无 `focus-tiger/src/**`、无 locale、无 `GROWTH_JOURNEY*.md`、无 `WhySamatiaDeckUI.js`。  
- [ ] `cd focus-tiger && npm run docs:check` 绿。

### 刀 2（实现后 · 首包）

- [ ] Electron **1280×800**：卡顶 EN/JA 问句；无练习记录时一级 5 项（含完整 `Just looking around`），**无 D5**；达标后手动重开见 6 项含 D5。  
- [ ] 选 D1–D5 → 原地二级 + 返回；选 browse → 首页无二级。  
- [ ] D1/D4 二级为 1 主 + N 次（第 1 项主按钮）；D2/D3 为平级 4 项。  
- [ ] D1 主项跳过冗长 Arrival；D2 项 1 无付费墙（平级之一）；D4 主项仅 Electron 开 Confide。  
- [ ] Web 无 D4 / 无本卡 Confide。  
- [ ] `COLD_START_GOAL_OPTIONS_VERSION === 3`；老用户 options-seen=2 见横幅。  
- [ ] 独立卡与 Why Samatia P5 选项 SSOT 一致。  
- [ ] 窄屏：**明确未做**，不得标已通过。

---

## 14. 开工口令

- 刀 1：本会话已执行（纯文档）。  
- 刀 2：「开工冷启动 D1–D4 两级菜单」——须 Brief 已合 **且** Tagline 刀 2 已合；口令**不能**跳过 B 类 Brief 闸。

---

## 15. 风险

| 风险 | 缓解 |
|---|---|
| 与 Tagline 刀 2 同改 `WhySamatiaDeckUI.js` | 刀 2 **等待合入**；本刀 1 零代码 |
| 两级摩擦 > T76 直坐 | D1 主推仍直坐；browse 一次跳过 |
| Web 半残 D4 | 隐藏整个 D4 |
| 版本横幅骚扰 | 只因新增 `confide` bump 一次；Dismiss 即停 |
| 误改旅程文档 | 本任务禁止碰 `GROWTH_JOURNEY*`；D5 菜单只接 SSOT |
| 窄屏 / zh 挤占首包 | 验收写死 **1280×800 + EN/JA** |
| D5 首日骚扰 | 练习门槛 gate + 旅程条节奏不变 |

---

*版本：1.2 · 2026-12-19 · 顶栏问句 EN/JA · D5 门槛后入取向卡 · 首包 1280×800 + EN/JA · docs/home-yin-greeting-part-a-and-d5-orientation*
