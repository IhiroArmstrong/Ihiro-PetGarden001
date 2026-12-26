# SCENARIO_TESTS_R1.md — 首包用户故事模拟测试计划

创建日期：2026-12-22  
基线：`origin/develop` `d31dc5d94`（2026-12-22 00:54 北京时间，含 #2403 嘴型同步兜底、#2401 双爪魔法金星 pingpong）  
最近口径更新：2026-12-26 补录 12-23～12-26 首包增量（R1-S11a～R1-S12c 与 Phase 3 P3-8～P3-12，均未测、未标已验）；此前 2026-12-22 中午，并入 Armstrong 2026-12-22 两条拍板（宽屏中央 `Begin Practice` 打开 Breath 属有意改版；Web 右栏 Thought Drop 保留常显）与 Grokie 核对的 Phase 1/2 实测过时项（A/S、AE·Web、AV/O、V）  
**权威路径**：`focus-tiger/docs/SCENARIO_TESTS_R1.md`

**与既有文档的分工**：

- [`SCENARIO_TESTS.md`](./SCENARIO_TESTS.md)：全量历史剧本库（44 个正式字母场景 A–AX，含实验、废弃、窄屏与桌面步骤）。本文件**不替代**它，只把其中与首包相关的故事按用户动线重串成可执行批次，并补上 12 月新功能。
- [`SCENARIO_TESTS_GWT.md`](./SCENARIO_TESTS_GWT.md)：`SCENARIO_TESTS.md` 的 Given-When-Then 生成物与 E2E 优先级（P0/P1/P2）。本文件的批次不是 E2E 优先级，二者不混用。
- [`TEST_TRACKER.md`](./TEST_TRACKER.md)：功能点验收账本。本文件按用户故事测，跑完后把涉及的功能点回到 TEST_TRACKER 对照。

> **模拟测试通过 ≠ 账本人工验收通过。** 本文件所有「最近模拟记录」只记录模拟鼠标点击 / 模拟浏览器测试的结论；TEST_TRACKER 关单仍只认 Armstrong 在 `origin/develop` tip 上的书面确认。

**适用范围**：首包面向 Mac 宽屏用户。Web 版（`/?product=1`）只作测试用；Phase 1–2 在 Web 宽屏跑，Phase 3 在真 macOS Electron 跑。

---

## §0 文档增补规范（SSOT）

> 本节是「后续新增用户场景」的唯一权威写法。`.cursor/rules/focus-tiger-scenario-r1-amendment.mdc` 只是 Agent 摘要，冲突以本节为准。

### 0.1 准入条件

**必须新增**（命中任一条，就在对应 Phase 批次里新增或扩展一条用户故事）：

1. 新上线或大改的**跨步骤 / 跨界面用户旅程**：一次真实使用会经过 ≥2 个界面、面板或状态切换（例：冷启动 → Arrival → 同坐 → Reflection → Journey）。
2. 触及**首包核心体验**的新能力：首次打开、主陪伴互动（同坐 / 呼吸 / 摸头 / Recover）、EN/JA 切换、Thought Drop 与情绪承接、数据留存与隐私、付费入口。
3. **曾发生用户实测逃逸 bug** 的场景：功能点单测或 TEST_TRACKER 单行都没拦住、由 Armstrong 实测发现的问题（例：离开一段时间回到产品页，`Welcome back` 播报时小老虎嘴不动）。这类场景要把「逃逸点」写成一个明确检查点。

**不要新增**（归单元测试或 `TEST_TRACKER.md` 单行登记）：

- 纯文案 / 样式微调、单表单校验、内部重构。
- 延后到第二发布的项：App 本体 375/390 窄屏、老用户迁移、非 EN/JA 语种。
- 实验原型或已废弃场景（`SCENARIO_TESTS.md` 场景 H、AA、AK）。

> 官网 / 落地页的手机响应式，以及手机访问 App 时的引导页，**不属于**「窄屏延后」范围；但它们不在本文件的 App 用户故事里，按各自任务验收。

### 0.2 必填 6 字段（每条故事一张卡）

| 字段 | 写法 |
|---|---|
| 1. 编号与来源 | `R1-S<序号>`；从原字母场景串起来的写「源自 A/T/Z…」，12 月新功能写「新增」。拆批写 `R1-S10a` / `R1-S10b` |
| 2. 阶段与运行环境 | `Phase 1 (P0 Web)` / `Phase 2 (Web)` / `Phase 3 (真 macOS Electron)`，并写视口、语言、浏览器工程 |
| 3. 前置条件与播种 | 链接（必须带小写 `/?product=1`）、localStorage 播种、时钟、mock 参数；写明**不接 DEV 钩子**的正式路径 |
| 4. 连续用户故事（3–8 步） | 按真实使用动线串联，不拆成孤立按钮点检 |
| 5. 四维验收预期 | ① 功能正确 ② 无报错 / 无卡死 ③ 交互体验（0–1 秒反馈、不哑点击）④ 宽屏 UI 排版；并写明**平台诚实边界**（例：Web 不朗读、Web 不 generate） |
| 6. 最近模拟记录 | 日期 + 结论（`未测` / `可接受` / `有阻塞 bug`）+ 报告或 issue 链接；注明「模拟通过 ≠ 账本人工验收通过」 |

### 0.3 单批体积硬上限与执行纪律

- 每批 **≤10–15 个检查点**、**4–6 张截图**；超出必须拆成 `a/b` 批（例：第 10 批拆 `10a` / `10b`）。
- 「探测落盘 + 自动关进程」与「读摘要写四维报告」**解耦**；不留独立长驻进程；产物已落盘不重跑。
- Web 批次只用 `--project=chromium`、`1280×800`、链接带小写 `/?product=1`。一轮失败即停，预算见顶先交快照。
- 测试批只产四维结论与 bug 清单，**不边测边改**。
- Phase 3 真机批按**两回合短命单线批**：每批 ≤1 条场景线；回合 1 跑完即关 Vite / Electron，回合 2 只读 summary 写报告。

### 0.4 增补流程

1. 先按 0.1 判断是否该新增；不该新增的写进 TEST_TRACKER 碎片（`docs/tracker-entries/`）。
2. 按 0.2 填满 6 字段，放进对应 Phase；估算加入后该批检查点数，超 15 就拆批。
3. 若新增内容源自 `SCENARIO_TESTS.md` 的字母场景，在「编号与来源」写清字母，便于回查原步骤。
4. 纯 docs 旁支提交；跑 `npm run docs:check` 与 `npm run queue:check`。

---

## §1 首包测试边界与明确跳过清单

**统一环境（Phase 1–2）**：`/?product=1`（小写）· `1280×800` · `--project=chromium` · EN 为主，标注 JA 的步骤切日本語。

**明确跳过（省额度，不计 bug）**：

| 跳过项 | 原因 |
|---|---|
| 场景 H（正式瞳孔跟随） | 已废弃，EyeTracking 为 no-op stub |
| 场景 AA（Idle Document PiP）、AK（Float Yin PiP 探针） | 实验原型，不在首包 |
| 全部 375 / 390 窄屏步骤 | App 窄屏延后到第二发布（2026-12-19 拍板） |
| zh 中文界面与中文输入 | 首发只对外 EN + JA |
| 老用户兼容 / 迁移 | Samatia 尚未首发，不存在老用户 |
| 真实支付、真实订阅、真实发信 | Q / AW 只走到结账入口；AJ 只用 mock |
| `?confide=1` QA harness 作为「Web 正式入口」验收 | harness 不是用户正式入口；见 R1-S4 |

---

## §2 Phase 1 — 首包 P0 核心用户旅程（Web，4 批）

> 派单节奏：三位修复 Bot 先并行跑 R1-S1～R1-S3，先空出的一位接 R1-S4。

### R1-S1 · 新用户第一天

- **编号与来源**：R1-S1；源自 冷启动封面、首页问候、A、T、Reflection、Z、L（A 步 9）
- **阶段与运行环境**：Phase 1 (P0 Web) · `1280×800` · chromium · EN
- **前置条件与播种**：全新浏览器配置（清站点数据）；`/?product=1`；时长用界面 chip 选最短档，或 `&sessionMinutes=1` 仅作演示加速并在记录里注明
- **连续用户故事**：
  1. 首次打开 → 冷启动封面品牌句 → 进入 Idle，阿寅闭目坐禅（不是 sleeping）。
  2. 看首页 v2：阿寅下方当日短问候 + 中央 `Begin Practice`；左栏 / 右栏布局完整。点中央 `Begin Practice` → **0–1 秒内**打开 Breath 时长选择（`1 / 3 / 5 / 10 / 20 min`），**不**进 Arrival / Sit；关掉时长选择回 Idle（Armstrong 2026-12-22 拍板：有意改版，不是 bug）。宽屏 v2 不显示旧三球行（含旧「左球 Breath practice」），属设计。
  3. 点**右侧栏** `Sit with Yin`（或 `⋯ → How Shall We Sit?`）→ Arrival（Notice / Choose）→ 选方向 → Companion 三卡 → 选 Here & Now。
  4. 时长 chip（10 / 15 / 25 / 45）出现 → 选一档 → 开表 Focusing。
  5. 等到达标 → Celebrating → Reflection 三问（可答可跳过）→ 回 Idle。
  6. 打开 Journey log → 见刚才这一场。
  7. 同日再坐一场并达标 → 播 SessionComplete，**不**再播完整 Celebrating（L）。
- **四维验收预期**：① 中央 `Begin Practice` 打开 Breath 时长选择；右栏 `Sit with Yin` 走 Arrival → 方向 → Companion；其余各步按序出现、Journey 有记录、第二场不重复 Celebrating；② 控制台无报错、无空白卡；③ 每次点击 0–1 秒内有反馈；④ 1280 宽屏左右栏、卡片不重叠不裁切。平台边界：Web 不要求系统朗读与嘴型。
- **最近模拟记录**：2026-12-22 · 未测（Phase 1 已派单，结果待回填）· 模拟通过 ≠ 账本人工验收通过

### R1-S2 · 中途离开与呼吸

- **编号与来源**：R1-S2；源自 C、S、X、X2（宽屏 S 入口按 Armstrong 2026-12-22 拍板：中央 `Begin Practice`）
- **阶段与运行环境**：Phase 1 (P0 Web) · `1280×800` · chromium · EN
- **前置条件与播种**：`/?product=1`；可沿用 R1-S1 之后的同一配置
- **连续用户故事**：
  1. Sit → Arrival → Here & Now → 开表，进行到一半点 Rise（C）：不播 Celebrating，播 `rise-stretch-casual`，随后淡入 Reflection；Choose 有内容时仍回显。
  2. 关 Reflection 回 Idle。
  3. Idle 轻点阿寅额头（X2）→ 摸头动画 → 回闭目呼吸；再点可再播。
  4. 宽屏首页中央 `Begin Practice`（即现行 Breath 入口；旧「左球 Breath practice」在宽屏 v2 已不显示）→ 时长选择 `1 / 3 / 5 / 10 / 20 min` → 选时长 → 进行中闭目呼吸 → 到点完成 → Reflection（S）。
  5. 再点一次中央 `Begin Practice` 开 Breath → 中途 Leave：不记账、不进 Reflection、不写 Journey。
  6. Sit 进 Focusing → 轻触阿寅（X）→ nod-bow + 中置 toast，计时不停；冷却期内再点只见小幅点头、不出文字。
- **四维验收预期**：① 提前 Rise、呼吸完成 / Leave、Recover、摸头各自结果正确；② 无闪白、无卡死；③ 点击有 0–1 秒反馈，冷却期小点头不算哑点击；④ 宽屏中央 `Begin Practice`、Breath 时长选择、Reflection 卡排版正常。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S3 · 久别与补登仲裁

- **编号与来源**：R1-S3；源自 D、AD、V、AH
- **阶段与运行环境**：Phase 1 (P0 Web) · `1280×800` · chromium · EN
- **前置条件与播种**：`/?product=1`；模拟 ≥2 小时：先完成一场，再把 `focus-tiger.focus-session-end.v1` 设为 ≥2 小时前并切走标签 ≥2 小时后回前台（或拨系统时间）；Day1 吹花用 `__ftDebug.resetScenario('day1-flower-card')` **仅限 DEV**，正式构建改用清站点数据
- **连续用户故事**：
  1. 冷启动 Day1 → 吹花欢迎 + 气泡；同日刷新不再吹花（V）。记录气泡文案：若 `fix/p1-day1-welcome-copy-and-toast-dismiss`（`ccad8539d`，待合入）已合入，首日应为**当前语种单行**（EN 下不夹日文副行），且首访**不**抽到 `"Welcome back. …"`（回归句只在回归 / 久别出现）；未合入时若见双语副行或首访回归句，记为已知待修，不另报新 bug。
  2. 吹花结束后 Compass 首卡按序出现，不与吹花叠在同一拍（AH）。
  3. 有旧的 ≥2 小时结束戳时硬刷新 → 首屏 Idle 或欢迎，**不**凭旧戳直接披毯睡（AD）。
  4. Welcome 后短切标签约 1 分钟再回 → 仍醒着（AD）。
  5. 离开 ≥2 小时再回 → 先 cloakSleep 披毯再 sleeping → 点 Honesty → 选时长 → 呼吸引导 → 补登完成 → 桥接 CTA（D）。
  6. 桥接选 Yes → 完整 Arrival → Companion；另一次选 No → 回 Idle，无二次挽留。
  7. Reflection / Arrival 开着时切走 ≥2 小时再回 → 不披毯（AD 叠层否决）。
- **四维验收预期**：① 睡 / 醒 / 补登 / 桥接 / 首卡顺序符合各场景；② 无叠层互抢、无卡死；③ 时长钮、Yes/No 0–1 秒反馈；④ 宽屏 Honesty 面板与桥接卡不挡阿寅。跳过 AD 步 5「Stripe 真付回跳」。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S4 · 倾诉边界、帮助与英日切换

- **编号与来源**：R1-S4；源自 AE·Web、AX、W、G
- **阶段与运行环境**：Phase 1 (P0 Web) · `1280×800` · chromium · EN + JA
- **前置条件与播种**：`/?product=1`，Idle
- **连续用户故事**：
  1. **AE·Web 边界**：英文 Idle → ⋯ 菜单**没有** Thought Drop / Chat with Yin 行，也没有倾听耳（菜单行与倾听耳在 Web 默认隐藏 Confide）。
  2. 首页 v2 **右侧栏** `Thought Drop / Leave one thought` 卡：**保留常显**；点击 **0–1 秒内**弹出 Thought Drop，首次未同意时先见「Before you start」同意流（Armstrong 2026-12-22 拍板确认，见 §5）。右栏能打开是**预期行为**；右栏卡缺失、点不开或不出现同意流才算 bug。
  3. 面板打开后：只看同意流可完成或关闭、面板能否正常关闭、回复是否为语料（Web 禁止 generate）、宽屏是否右侧停靠不挡阿寅；完整 Thought Drop 对话（含 JA、第 3 层本机 AI）放到 Phase 3。
  4. 问号「?」→ 产品简介 → Privacy → Back → 关闭（W）；冷启动首屏不是免责警告牌。
  5. ⋯ → Help Center → 目录 → 点一篇 → Back → 关闭；问号旁帮助钮打开同一页（AX）。Web 只见字、不朗读。
  6. ⋯ → Language → 日本語 → 首页、Sit、Arrival 为日文且无未替换占位符 → 切回 English → 刷新后语言保持（G）。
- **四维验收预期**：① ⋯ 菜单 / 倾听耳隐藏 Confide、右栏 Thought Drop 常显并可打开（含「Before you start」同意流）、帮助与简介、语言切换都符合 2026-12-22 确认口径；② 无报错、无叠两层；③ 开关面板 0–1 秒反馈；④ 宽屏帮助中心、简介、语言菜单排版正常。平台边界：Web 不朗读；Thought Drop 第 3 层生成只在 Electron。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

---

## §3 Phase 2 — 其余 Web 可测场景 + 12 月新功能补漏（Web，7 批）

### R1-S5 · 跨时间与提醒

- **编号与来源**：R1-S5；源自 B、E、F、P、建议故事 R
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN
- **前置条件与播种**：`/?product=1`；B 用较长时长（如 `&sessionMinutes=5`）保证离开期间仍在计时
- **连续用户故事**：
  1. Here & Now 开表 → 切到其它标签 70–90 秒（>60 秒）→ 切回 → 非模态观察式文案 + nod-bow（B）。
  2. 再开一场选 Flow State → 同样离开 >60 秒再回 → **不**出现观察文案 / nod-bow（SB-03，没反应即测对）。
  3. Offline Space → 选中即开表，不出 Arrival；离开再回，墙钟计时不暂停（E）。
  4. ⋯ → 提醒设置 → 勾选开启 → 设一个已过去的时分 → 保存 → 回前台见顶部轻横幅 → 关闭后不重复（P）。
  5. Focusing / Arrival 期间横幅不出现（P3 suppress）。
  6. 跨日回访（R）：把日期拨到次日再打开 → 首页问候与当日状态合理，昨日记录仍在。
- **四维验收预期**：① 回流提醒、模式抑制、提醒横幅、跨日状态正确；② 无重复横幅、无卡死；③ 设置保存有反馈；④ 宽屏提醒面板与横幅不遮主按钮。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S6 · 记录与成长

- **编号与来源**：R1-S6；源自 O、AV、莲花池（调试触发表）、AC
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN
- **前置条件与播种**：`/?product=1`；莲花池对照用 `&qaLotusBlooms=0` / `=1`
- **连续用户故事**：
  1. 宽屏首页 v2：看**左栏 `WHERE YOU ARE` 卡**，卡内直接展示 7 格热力图与累计分钟；完成一场后今日格变亮（O）。旧热力图上方的旅程短行被 CSS 隐藏属设计，不找它、不报 bug。
  2. 同一张左栏 `WHERE YOU ARE` 卡即「Where you are」（AV），无需点短行打开详情；见阶段 / 「这不是等级」相关句与累计分钟。
  3. `qaLotusBlooms=0`：左栏无莲花行，阿寅身前无 `#lotus-pond`；`=1`：左栏出现莲花横排，排在累计分钟**前**；阿寅身前仍无 `#lotus-pond`。
  4. 左栏 `WHERE YOU ARE` 卡内见 Practice Paper（默认 `Sit & Breath` 事实行 + 自察免责句）→ 点 **Hide** 收起 → 点 **Show** 恢复（含免责句）。
  5. ⋯ → Yin's Collections → 珍藏面板淡入 → 关闭（AC）；面板内不出现 Support 付款卡。
- **四维验收预期**：① 左栏 `WHERE YOU ARE` 卡内热力图、累计分钟、莲花横排、Practice Paper Hide/Show、珍藏各自正确；② 无 `undefined` 残留、无卡死；③ 开合 0–1 秒反馈；④ 宽屏左栏 `WHERE YOU ARE` 卡内容不重叠、不被裁切。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S7 · 礼物与支持（只到结账入口）

- **编号与来源**：R1-S7；源自 U、Q、AW、AJ
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN
- **前置条件与播种**：`/?product=1`；AJ 用 `&newsletterMock=1`；已购态对照只用 `&entitlementMock=subscription`
- **连续用户故事**：
  1. ⋯ → Zen Cinema → 网格 → 关闭（不要求真的打开 YouTube）；⋯ → A Quiet Line → 当日金句 → Save image 有按压反馈（U）。
  2. 右上 Support Yin → 三卡出现，顺序符合是否完成过练习（Q）→ 关闭，**不**进入真实结账。
  3. ⋯ → Yin's Art Collection → 面板打开 → 看货架与按钮 → 关闭，**不**购买（AW）。
  4. ⋯ → Stay in touch → 卡片淡入 → mock 提交 → 见 mock 成功反馈，无真实发信（AJ）。
- **四维验收预期**：① 各入口能开能关、mock 反馈正确；② 无报错；③ 0–1 秒反馈；④ 宽屏卡片排版正常。边界：真实支付与真实发信跳过。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S8 · 引导与观察

- **编号与来源**：R1-S8；源自 Y、AF、AI
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN
- **前置条件与播种**：`/?product=1`；AF Slice 2 需 `&entitlementMock=subscription`；AI 依赖练习备份与云端，Web 本地无云时只记录诚实状态
- **连续用户故事**：
  1. ⋯ → The 5 Moments → 指南针单行五阶段 → 点芯片进入对应环节 → 关闭（Y）。
  2. 首次 Arrival Notice 后见观察账本披露短句（AF Slice 0–1）。
  3. Morning Ritual（mock 订阅）→ Leave → 第二次进入见弱回顾回声（AF Slice 2）。
  4. 练习备份恢复（AI）：若本地无法满足云端前置，记录「前置不满足，未测」，不判 bug。
- **四维验收预期**：① 指南针、披露、回顾按场景出现；② 无叠层抢占；③ 0–1 秒反馈；④ 宽屏卡片排版正常。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S9 · 小圈（双配置）

- **编号与来源**：R1-S9；源自 AM、AN、AO、AP、AQ、AR、AU
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN · 两个独立浏览器配置 A / B
- **前置条件与播种**：`/?product=1`；Worker 未部署或无云时，只验诚实空白与失败提示
- **连续用户故事**：
  1. Idle 观察 Quiet Together 灯火：有人在坐才出现，0 人或无路由不出现假灯火（AM）。
  2. ? → Privacy → Focus Circle → A 建圈见六位暗号 → B 加入 → 人数变 2（AN）。
  3. A Sit → B 刷新 Idle 见圈内 sitting；A Rise 后消失（AO）。
  4. A 坐满 ≥60 秒 Rise → 留痕 / 今日来过 → B 可见并可回应一次（AP、AQ）。
  5. A 设昵称 → B 的痕迹显示昵称（AR）；请坐一次码只验入口与文案（AU）。
  6. Leave → 回到未入圈态。
- **四维验收预期**：① 建圈 / 加入 / 在坐 / 痕迹 / 离开正确；② 云不可用时给诚实失败句、不卡死；③ 0–1 秒反馈；④ 宽屏小圈面板排版正常。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S10a · 12 月新功能（一）：首页 v2 左右栏、Welcome back、自定义仪式、引导冥想

- **编号与来源**：R1-S10a；新增（#2303 首页四层问候与 Welcome back、#2103/#2106 自定义仪式、引导冥想 MVP）
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN + JA
- **前置条件与播种**：`/?product=1`；Welcome back 需有练习历史且跨过回访间隔（按 `returnAfterGapWelcome.js` 的回访日规则播种或拨日期）
- **连续用户故事**：
  1. Idle 看首页 v2 左栏与右栏五卡：卡片齐全、可点、无错位。
  2. 首次访问 / 当日未练 / 当日已练：首页问候各出对应层级的一句，同一天固定。
  3. 离开产品页一段时间后跨回访间隔再回来 → 出现 `Welcome back…` 问候横幅；记录文字是否完整、能否关闭。Web 不一定播语音，**嘴型同步在 Phase 3 验**。
  4. ⋯ → 练习 → My Practices（我的练习）：未购带锁仍能打开库、见三条起步模板；点新建 / 开始练出现解锁提示（不付款）。
  5. ⋯ → Practice → Guided meditation → 课次列表 → 点一课 → 课前音乐提示 → 进入播放 → 退出回 Idle。
- **四维验收预期**：① 左右栏、问候层级、Welcome back、我的练习、引导冥想各自可用；② 无报错、无空白卡；③ 0–1 秒反馈；④ 1280 宽屏左右栏与卡片不重叠。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S10b · 12 月新功能（二）：Growth Journey「你的专注」、Inner Mirror、Daily Noticing

- **编号与来源**：R1-S10b；新增（#2288/#2294/#2304 Your Focus 与 D5、#2082 Inner Mirror、T110 Daily Noticing）
- **阶段与运行环境**：Phase 2 (Web) · `1280×800` · chromium · EN（Inner Mirror 周回看按 tracker 口径只在英文宽屏）
- **前置条件与播种**：`/?product=1`；D5 底栏入口需累计 ≥3 个练习日，可用播种或多次完成练习
- **连续用户故事**：
  1. 左栏 Where 卡靠下见 Your Focus：未选时只有引导句；点开五阶段小框 → 选一阶段 → 高亮 → 刷新仍在。
  2. 累计满 3 个练习日后，底栏出现温和入口 → 展开四项 → Esc 收起（D5）。
  3. ⋯ → Practice → Daily noticing → 固定问句 → 写一句或 Skip → 关闭；重开状态合理。
  4. 打开 Thought Drop（Web 经首页右侧栏常显的 `Thought Drop / Leave one thought` 卡，Armstrong 2026-12-22 已确认保留）→ 看 Inner Mirror「Look at this week」：不足 3 条见 “Not enough yet”，不生成。
- **四维验收预期**：① Your Focus、D5、Daily Noticing、Inner Mirror 周回看符合 tracker 口径；② 无报错；③ 0–1 秒反馈；④ 宽屏底栏与卡片不重叠、不被裁切。
- **最近模拟记录**：2026-12-22 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S11a · 12-23～12-26 首包增量（一）：冷启动取向、可跳过 60 秒起手式、取向预选时长与延迟开场让位

- **编号与来源**：R1-S11a；新增（#2606 取向持久化、#2607 可跳过 60 秒起手式、#2619 取向预选坐禅时长、#2620 仪式 / 练习开始后不再补弹开场舞台、#2632 延迟开场不关不盖用户已打开的面板）
- **阶段与运行环境**：Phase 2 (Web) 可先跑 · `1280×800` · chromium · EN + JA；宽屏遮挡复看与真机确认放 Phase 3（Mac 宽屏 `1440×900`）
- **前置条件与播种**：全新浏览器配置（清站点数据）；`/?product=1`；不接 DEV 钩子。取向持久化键 `focus-tiger.cold-start-goal-choice.v1`，开场已看标记 `focus-tiger.cold-start-goal-seen.v1`，只读核对、不手写
- **连续用户故事**：
  1. 首次打开 → 冷启动开场舞台 → 选一条需求取向（D1–D4）→ 进入二级菜单：二级选项上方出现轻入口 `Sit with Yin for 1 minute`，不挡原有二级选项；刷新后取向仍在（#2606）。
  2. 点 `Skip`：入口消失，二级选项照常可点；返回上一级再进入可重新出现。
  3. 另一次点 `Sit with Yin for 1 minute` → 现有 1 分钟呼吸小坐 → 自然结束 → 非模态 Reflection 小卡（一句 Reflection + 观察式回指，可关闭）；中途离开则不出小卡。全程不触发 4.22 GB 模型下载。
  4. 回首页 → 右栏 `Sit with Yin` → 时长 chip（10 / 15 / 25 / 45）：用户从未手动保存时长时，按取向温和预选高亮（D1 25、D3 15、D2 / D4 10；无取向 / `browse` 保持 10）。手动点过任一 chip 后再进，高亮跟用户选择，不被取向覆盖（#2619）。呼吸练习仍是自己的 1 分钟默认。
  5. 新配置首次访问，开场舞台出现前（约 4 秒内）进入 Morning Ritual → `Leave` 或 `Done` 回首页：延迟开场舞台**不**再补弹盖住首页（#2620）。
  6. 新配置首次访问，6–8 秒内主动打开 `?` → Why Samatia（或 Help Center、Preferences、Support）：延迟开场到点时**不**关掉、**不**盖住该面板；用户关掉面板后开场舞台仍可按原流程出现（#2632）。`?` 菜单手动重播开场不受影响。
- **四维验收预期**：① 起手式入口可开始可跳过、取向刷新保持、时长预选与手动偏好保护、开场不补弹不抢面板；② 无报错、无叠层互抢；③ 入口与 Skip 0–1 秒反馈；④ 宽屏二级菜单、Reflection 小卡、时长 chip 不重叠不裁切。平台边界：Web 不要求朗读。
- **最近模拟记录**：2026-12-26 · 未测（本条为补录，结果待回填）· 模拟通过 ≠ 账本人工验收通过

### R1-S11b · 12-23～12-26 首包增量（二）：免费用户前 3 次本机 Local AI 试用（Thought Drop 与 Reflection）

- **编号与来源**：R1-S11b；新增（#2627 免费前 3 次试用钩子、#2628 Thought Drop 试用条、#2629 Reflection 试用入口）
- **阶段与运行环境**：Phase 3 (真 macOS Electron) 为主（第 3 层本机生成只在 Electron）；入口展示可在 Phase 2 Web 先看 · EN + JA
- **前置条件与播种**：免费用户（无 Pro、无终身陪伴加购、无 Sanctuary 解锁）；清站点数据，试用键 `samatia.free-local-ai-trials.v1` 不存在；Thought Drop 经首页右栏 `Thought Drop / Leave one thought` 卡打开并完成「Before you start」同意流；不接 DEV 钩子
- **连续用户故事**：
  1. 打开 Thought Drop：下载横幅之后出现轻量按钮 `Try local AI once (first 3 free)`；只打开面板、不点按钮时，**不**开始 4.22 GB 下载。
  2. 主动点该按钮 → 记录 opt-in 并开始下载，下载横幅显示进度；下载中发送照常得到固定陪伴回应。
  3. 模型就绪后连续发送，观察是否得到真实本机生成回复，以及剩余次数是否按 `3/3 → 2/3 → 1/3` 递减（只有生成成功才扣 1 次）。
  4. 坐一场 → Rise → Reflection：免费用户在问题区冷启动提示下方见 `Try an on-device AI response (first 3 free)`；打开 Reflection 本身不下载；点它才 opt-in / 开始或续传下载。Thought Drop 与 Reflection 共用同一计数。
  5. 3 次用完后的下一次：出现温和、不阻塞的 Samatia Pro 引导（`See Samatia Pro` 打开 Support Yin），回复回退为原本的固定陪伴句，不报硬错误、不打断发送。
  6. 付费用户（Pro 或终身陪伴加购）打开两处：不显示试用条。
- **四维验收预期**：① 入口、opt-in、下载只由点击触发、剩余次数、第 4 次温和升级与固定句回退正确；② 无报错、无卡死；③ 点击 0–1 秒反馈；④ 试用条与横幅不挤掉免责声明、不遮输入区。**现状核对（`origin/develop` `b4436cb47`）**：主进程 `desktop:companion-generate` 已按试用放行，但渲染层 Thought Drop（`ConfideToYinUI._localAiPaidEntitled()`）与 Reflection（`reflectionCompanionGenerateAllowed()`）仍只认 `isCompanionEntitled()`，免费用户 opt-in 后可能仍拿不到 generate 调用。第 3–4 步若只见固定句，如实记为「试用生成未接通渲染层」，不写成通过，也不另报为新 bug 前先对照此条。平台边界：Web 不 generate、不下载。
- **最近模拟记录**：2026-12-26 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S12a · 12-23～12-26 首包增量（三）：设置页 Privacy 本机 AI 下载状态横幅 + Reflection 共修上下文与取向回指

- **编号与来源**：R1-S12a；新增（#2636 设置页 Privacy 本机 AI 下载状态横幅、#2633 #2606 取向进入共修上下文与观察式回指、#2635 Reflection Companion 接入本机共修上下文）
- **阶段与运行环境**：Phase 3 (真 macOS Electron) · Mac 宽屏 · EN + JA（Web 无桌面桥时设置页不挂横幅，属预期）
- **前置条件与播种**：桌面端彻底退出后重启；免费或付费均可；不接 DEV 钩子
- **连续用户故事**：
  1. `?` 用途卡 → Privacy，或 Preferences → How Yin may speak → Privacy → 打开 Privacy 说明页：第 1 节「1. How AI inference handles your input」说明段之后出现本机模型下载状态横幅；打开设置页本身**不**开始下载、不触发磁盘检查。
  2. 横幅按真实状态显示：磁盘体检、未下载（`idle`，带用户主动点击的开始下载按钮）、下载进度、暂停 / 断点续传、就绪（`ready`）。开始 / 暂停 / 继续只在点横幅按钮时发生。
  3. 关闭 Privacy 说明页 → 横幅销毁；再打开只挂一份，不重复。切日本語后横幅文案同步。
  4. 新用户选取向 D1–D4 后走 60 秒起手式并自然结束：没有授权目标 / Your Focus / 本机记录时，Reflection 小卡的观察式回指显示对应取向标签；选 `browse` 时不出现取向回指（#2633）。
  5. 已有日记 / Daily Noticing / Inner Mirror / 授权目标记录的用户，在 Electron 宽屏邀请 Reflection Companion 并得到生成回复：回复可自然呼应这些本机记录与开场所选取向，但不逐字复述、不编造；危机句仍走 corpus_safety（#2635）。
- **四维验收预期**：① 横幅位置、状态、只读打开、关闭清理、取向回指、Reflection 共修上下文正确；② 无报错、无重复横幅；③ 横幅按钮 0–1 秒反馈；④ 宽屏 Privacy 说明页横幅不挤乱正文排版。平台边界：Web 不挂设置页横幅、不 generate。
- **最近模拟记录**：2026-12-26 · 未测 · 模拟通过 ≠ 账本人工验收通过

### R1-S12b · 12-23～12-26 首包增量（四）：Sanctuary Lifetime 含本地 AI、$99.99 与 Support 四卡

- **编号与来源**：R1-S12b；新增（Sanctuary Lifetime 含本地 AI、Support 去掉 $29.99 AI Add-on 第五卡、Sanctuary 改价 $99.99；口径对应待合入包 `feat-sanctuary-lifetime-includes-local-ai-99` `0ebbe8b53`，派单称 #2634 口径）
- **阶段与运行环境**：Phase 2 (Web) 看 Support 面板 · `1280×800` · chromium · EN + JA；Sanctuary 用户本地 AI 放行在 Phase 3 真机确认
- **前置条件与播种**：`/?product=1`；只走到结账入口，不真实支付；已购态对照只用 mock 参数
- **连续用户故事**：
  1. 右上 Support Yin → 面板出现 **4 张卡**：Sanctuary Lifetime、Yin Membership、Samatia Pro、Buy Yin a Tea（Pro 卡仍按既有规则在已拥有时隐藏）；**不**再出现 $29.99 AI Add-on 卡。
  2. Sanctuary Lifetime 卡显示 `$99.99`，权益句写明包含本机 Local AI（EN “On-device Local AI companion included” / JA “端末内の Local AI コンパニオンを含む”）。
  3. 点 Sanctuary 卡 CTA → 只到结账入口即返回，不付款。
  4. Phase 3：Sanctuary Lifetime 已解锁用户使用 Thought Drop / Reflection 本机 AI → 按付费放行，不消耗免费试用次数。
- **四维验收预期**：① 四卡、无加购卡、$99.99、含本地 AI 权益句、Sanctuary 放行正确；② 无报错；③ 0–1 秒反馈；④ 宽屏四卡排版整齐。**现状核对**：截至 `origin/develop` `b4436cb47`，该包**尚未合入**，develop 上 Sanctuary 仍为 `$89.99`，Support 仍有 $29.99 AI Add-on 第五卡。合入前执行本条时按现状记录「口径未合入」，不判 bug；合入后按本条验收。
- **最近模拟记录**：2026-12-26 · 未测（口径待合入）· 模拟通过 ≠ 账本人工验收通过

### R1-S12c · 12-23～12-26 首包增量（五）：日文官网四条需求取向标签（UJ-50，官网单独验收）

- **编号与来源**：R1-S12c；新增（#2630 日文官网 `ja.html` 四取向标签区；对应 UJ-50「从官网认识并下载」）
- **阶段与运行环境**：官网静态页（非 App 内）· `1440×900` · chromium · JA，并与英文 `index.html` 对照
- **前置条件与播种**：本地起静态服务打开 `marketing-site/ja.html`；不需要 `/?product=1`
- **连续用户故事**：
  1. 打开 `ja.html` → 滚到 Why Samatia 之后、Growth Journey 之前：出现 `#orientations` 四条需求取向标签区。
  2. 依次点 4 个标签：对应面板切换，`aria-controls` 指向正确面板，键盘可操作。
  3. 对照 App 内取向卡日文：标题「今日は、ここでどう過ごしますか？」与四条标签 / 副标题口径一致，无未替换占位符。
  4. 全页无 `.dmg` 链接；英文页 `#orientations` 行为不变。
- **四维验收预期**：① 四标签四面板、切换、日文口径正确；② 无报错；③ 切换即时；④ 宽屏标签与面板排版正常。边界：按 §0.1，官网不在 App 用户故事批次内，本条只作首包增量登记，验收仍按官网任务单独进行。
- **最近模拟记录**：2026-12-26 · 未测 · 模拟通过 ≠ 账本人工验收通过

---

## §4 Phase 3 — 真 macOS Electron 桌面场景检查单

**执行方式**：交本机 Grok Build；按两回合短命单线批，每批 ≤1 条场景线；回合 1 跑完即关 Vite / Electron，回合 2 只读 summary 写四维报告。开始前**彻底退出并重启桌面端**，避免旧主进程带着修复前的语音桥。

**复用既有检查单**：
- [`issue-entries/td03-sc27-sc28-desktop-checklist-2026-12-18.md`](./issue-entries/td03-sc27-sc28-desktop-checklist-2026-12-18.md)（托盘、桌面壳）
- [`audit/local-ai-f048-f091-mac-electron-acceptance-checklist-2026-12-21.md`](./audit/local-ai-f048-f091-mac-electron-acceptance-checklist-2026-12-21.md)（Local AI、Yin 开口说话与嘴型，§6）

| 批次 | 编号与来源 | 检查要点 | 顺带复看 | 最近模拟记录 |
|---|---|---|---|---|
| P3-1 | R1-D1 · 源自 AB | 收进托盘 >60 秒再显示 → 不出 Re-focus；窗口可见时切到别的 App >60 秒再回 → Here & Now 应 Re-focus | — | 未测 |
| P3-2 | R1-D2 · 源自 AE·Electron | ⋯ Thought Drop 与首页右栏 Thought Drop 都能打开；EN + JA 对话；L1/L2 与第 3 层本机 AI 回复；危机句不生成 | — | 未测 |
| P3-3 | R1-D3 · 源自 AG | What Yin remembers：同意 → 记住 → 面板 → 注入 → 口头 Forget | — | 未测 |
| P3-4 | R1-D4 · 源自 AL | Reflection Companion **已转正**（#2355 / #2359）：Electron 宽屏**不需要** `?reflectionCompanion=1` 即出现 invite；点 invite 后已购且 EN/JA 才 generate，否则固定观察句；危机句走 corpus_safety | #2401 双爪魔法金星单轮 pingpong 收尾 | 未测 |
| P3-5 | R1-D5 · 源自 AS | 本机 AI 意图路由关键路径（口头 Forget、Show memory、练了多久等） | — | 未测 |
| P3-6 | R1-D6 · 源自 AT | Speak to type：Thought Drop 输入框旁麦克风 → Listening → 转写可编辑；Web 不露麦克风 | — | 未测 |
| P3-7 | R1-D7 · 新增 | 真机系统朗读与嘴型同步：冷启动品牌句、首页问候、Reflection 观察句、Thought Drop 回复、Help Center 朗读 | **#2403** 离开后回归 `Welcome back` 播报时嘴型是否同步 | 未测 |
| P3-8 | R1-S11a · 新增（#2606 / #2607 / #2619 / #2620 / #2632） | 真机首次启动：选取向 → 二级菜单 `Sit with Yin for 1 minute` 可开始可跳过，自然结束后 Reflection 小卡；取向刷新保持；未存时长偏好时按取向预选（D1 25 / D3 15 / D2·D4 10），手动偏好不被覆盖；仪式 / 练习开始后回首页不补弹开场；用户已打开 Why Samatia / Help Center / Preferences / Support 时延迟开场不关不盖该面板 | R1-S11a | 未测 |
| P3-9 | R1-S11b · 新增（#2627 / #2628 / #2629） | 免费用户 Thought Drop 与 Reflection 试用入口；只打开不下载，点试用才开始 4.22 GB 下载；模型就绪后是否得到真实本机回复与剩余次数递减（渲染层仍只认 `isCompanionEntitled()`，若只见固定句如实记录）；两处共用计数；第 4 次温和 Samatia Pro 引导 + 固定句回退；付费用户不显示试用条 | R1-S11b | 未测 |
| P3-10 | R1-S12a · 新增（#2636） | 设置 → Privacy 说明页第 1 节 AI 说明后出现下载状态横幅：磁盘体检、进度、暂停 / 断点续传、就绪；打开设置不静默下载；关闭再开不重复挂载；JA 文案同步 | R1-S12a 第 1–3 步 | 未测 |
| P3-11 | R1-S12a · 新增（#2633 / #2635） | 仅存取向时 60 秒起手式回顾卡显示取向回指；Reflection Companion 生成回复可呼应本机日记 / 觉察 / 内在镜子 / 目标与开场取向，不编造；危机句仍走 corpus_safety | R1-S12a 第 4–5 步 | 未测 |
| P3-12 | R1-S12b · 新增（Sanctuary Lifetime 含本地 AI、$99.99、Support 四卡；待合入包 `0ebbe8b53`） | Support Yin 只见 4 张卡、无 $29.99 AI Add-on；Sanctuary 显示 $99.99 并写明含本机 Local AI；Sanctuary 已解锁用户本机 AI 按付费放行、不扣试用。合入前 develop 仍为 $89.99 + 第五卡，按「口径未合入」记录 | 顺带复看 R1-S12c 日文官网四取向（#2630 / UJ-50，官网单独验收） | 未测 |

四维验收同 §0.2 第 5 字段。所有记录均为模拟 / 真机检查结论，**模拟通过 ≠ 账本人工验收通过**。

---

## §5 口径确认记录（已关闭）

1. **AE·Web / 首页右栏 Thought Drop — 已确认（Armstrong 2026-12-22）**：Web 端 `/?product=1` 的倾听耳与 `⋯` 菜单**隐藏** Confide / Thought Drop 行；首页 v2 右侧栏 `Thought Drop / Leave one thought` 卡**保留常显**，点击弹出 Thought Drop，首次未同意时先见「Before you start」同意流（与 #2102、`HOME_INVENTORY.md` 第 215 行现状一致）。R1-S4 第 1–3 步与 R1-S10b 第 4 步已按此写；右栏能打开不算 bug。完整 Thought Drop 对话（含 JA、第 3 层本机 AI）仍在 Phase 3 真机验。此前「Phase 1 第 4 批 AE·Web 只验 Web 端不接线」的收口说法只适用于 `⋯` 菜单行与倾听耳。
2. **宽屏首页入口 A / S — 已确认（Armstrong 2026-12-22，有意改版）**：宽屏首页 v2 中央 `Begin Practice` 打开 Breath 时长选择（`1 / 3 / 5 / 10 / 20 min`）；正式专注入口在右侧栏 `Sit with Yin`（进 Arrival → 选方向 → Companion 三卡）或 `⋯ → How Shall We Sit?`。旧写法「中央 `Begin Practice` 与 Sit 球同效」「左球 Breath practice」对宽屏已过时。R1-S1 第 2–3 步、R1-S2 第 4–5 步已按此写。
