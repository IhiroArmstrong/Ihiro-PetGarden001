---
ledger: TD-03 · 680 条「待人工测试」归并为场景级模拟点击测试批次
kind: progress
status: 跟进中
updated: 2026-12-18
---

# TD-03 · 待人工测试归并为场景级模拟点击测试批次（SC-01 ~ SC-28）

本片只做归并与排期方案，不改 TEST_TRACKER.md、ISSUE_LEDGER.md 或任何已有文件，不标「已通过 / 已验」，也不代表任何一条已人工验收。模拟点击结果只能作为排期参考，关单仍只认 develop tip 上的用户书面确认。

## 1. 口径与覆盖核对总览

- 基线 commit：87faf838b6a380f737643134c88e61434076db81
- 解析对象：focus-tiger/docs/TEST_TRACKER.md（1592 行）、focus-tiger/docs/ISSUE_LEDGER.md（129 行）。
- 场景对照：SCENARIO_TESTS.md（场景 A–AX）、EPIC_COVERAGE_AUDIT.md、GROWTH_JOURNEY.md、HOME_LAYOUT.md 等只用来给批次命名和归线，不作为计数来源。

### 1.1 TEST_TRACKER 口径

| 口径 | 条数 | 说明 |
|---|---:|---|
| 全文含「待人工测试 / 待点 / 待测 / ⏳」的行 | 680 | 与派单所说 680 一致；其中 ⏳ 出现 0 次 |
| 其中「## 功能清单」章节内含标记的行 | 661 | 其中表格条目行 660、章节说明文字 1 行（行 329）。派单所说「功能清单 670」实测为 661，差 9，按实测写 |
| 其中功能清单以外的说明文字行 | 19 | 维护规则、状态定义、Prompt 等，不是待测条目，不纳入 |
| 功能清单内状态列（含错位列）为「待人工测试」的条目 | 653 | 本方案归并的源条目 |
| 功能清单内含标记的表格行但不是待测条目 | 7 | 见下 |

653 的构成：状态列恰为「待人工测试」647 条；状态列带后缀「待人工测试（生产 Worker 已 redeploy …）」1 条（行 782）；表格少一列、状态写在第 2 列且以「待人工测试」开头 2 条（行 606、607）；「待人工测试」被写进类型列、状态列写成单元测试名 3 条（行 841、843、844），按待测条目计入。

不纳入的 7 条：

- 行 409、590、594、687、691：只出现「待点头」（Brief / 规格等待拍板），状态为「仅单元测试覆盖」。
- 行 1292、1432：状态为「已通过」，只在用户反馈里回顾「改回待人工测试」。
- 另：行 171 属于门禁说明表，不在功能清单内，已计入上面 19 行说明文字。

docs/tracker-entries/ 有 825 个碎片文件；碎片里的待测行按功能名全部能在主表功能清单中找到同名行（未能在主表找到的为 0），所以不另计。

### 1.2 ISSUE_LEDGER 口径

- 字面「待我点」：0 条。基线 87faf838 与本机 origin/develop 的该文件里都检索不到这四个字，git log --all -S 也没有命中。
- 含义最接近的是状态「跟进中 · 未经用户在固定 QA 树点过」，共 2 条：行 10、行 11。
- 另列状态含「待人工复测 / 待 tip 复测」的 7 条作为候选：行 57、60、67、68、72、73、97。
- 下表 9 条全部映射到 SC 批次。它们不计入 TEST_TRACKER 的 653，两边分开计数。派单所说「3 条待我点」与实测不符，请 Grokie 确认是否另有口径。

| ISSUE_LEDGER 行号 | 类型 | 问题描述 | 状态 | 对应批次 | 口径 |
|---:|---|---|---|---|---|
| 10 | 优化建议 | SYSTEM-MAINT 运营系统消息：人工稿源、可标重要置顶、密钥 API 发布；无自动爬/LLM 稿、不做邮件群发 | 跟进中 · 未经用户在固定 QA 树点过 | SC-16 | 近似：状态写「未经用户…点过」，与 TEST_TRACKER 349 同题 |
| 11 | 优化建议 | 缺 notifications：首页要入口；站内消息须含呼吸/专注/正念进展、personal growth/evolution、产品发布与系统消息；频控、不焦虑 | 跟进中 · 未经用户在固定 QA 树点过 | SC-16 | 近似：状态写「未经用户…点过」 |
| 57 | 独立bug | 宽屏 Idle 倾听耳与 FocusHUD 重叠 | 跟进中（待 tip 复测） | SC-18 | 候选：待复测 |
| 60 | 独立bug | 鹦鹉动画播完回 Idle 硬闪、无 1s 可见叠化 | 跟进中（本支 · 待人工复测） | SC-24 | 候选：待复测 |
| 67 | 独立bug | 吹花 boot 占用 FLOWER 但 dispatcher quota 拒播 | 跟进中（本支 · 待人工复测） | SC-24 | 候选：待复测 |
| 68 | 根因扇出 | 宽屏 ⋯ 打开时，菜单外的 Companion 三选不消失 | 跟进中（PR 待合 · 待人工复测） | SC-09 | 候选：待复测 |
| 72 | 独立bug | 日语 Daily Wisdom 句池仍夹汉语原文 | 跟进中（本支 · 待人工复测） | SC-09 | 候选：待复测（日语文案） |
| 73 | 独立bug | 日语芥子印卡正文仍是汉语 | 跟进中（本支 · 待人工复测） | SC-12 | 候选：待复测（日语文案） |
| 97 | 优化建议 | 短答未覆盖的产品说明纳入 Help Center；诚实空态改指 Help Center + 客服邮箱 | 跟进中（#1183 / #1185 已合 develop · 待人工复测） | SC-17 | 候选：待复测 |

### 1.3 机器核对结论

- 源条目 653 条，每条以「TEST_TRACKER 行号 + 功能名」为唯一键。
- 每个源条目恰好归入 1 个批次：重复 0，遗漏 0，各批次条数之和 = 653。
- ISSUE_LEDGER 映射 9 条（字面「待我点」0 条），全部落到 SC 批次，遗漏 0。
- 总批次数：28（SC-01 ~ SC-28）。

测试面分布（按批次）：

| 测试面 | 批次数 | 批次 |
|---|---:|---|
| Web /?product=1 可模拟点击 | 20 | SC-01, SC-02, SC-03, SC-05, SC-06, SC-07, SC-08, SC-09, SC-10, SC-11, SC-12, SC-13, SC-14, SC-15, SC-16, SC-17, SC-23, SC-24, SC-25, SC-26 |
| 混合（Web 主干 + 原生受限项） | 6 | SC-04, SC-18, SC-19, SC-20, SC-21, SC-22 |
| 仅 Electron 桌面/原生能力 | 2 | SC-27, SC-28 |

条目级标注：Web 可点 491 条；Web 可点但条目另含桌面说明 74 条；Electron-only / 需桌面验收 88 条。标注按条目文字中的「仅 Electron / desktop:dev / 电脑版 / 托盘」等说法机器初判，再人工改正行 351；执行时以条目原文为准。

优先级分布（按批次）：P0 6 · P1 12 · P2 10

## 2. 总排期一览表

| 批次 | 用户场景 | 所属 Epic / 功能线 | 优先级 | TEST_TRACKER 条数 | ISSUE_LEDGER 关联行 | 测试面 | 推荐视口 |
|---|---|---|---|---:|---|---|---|
| SC-01 | 首次打开产品壳、冷启动首屏与首页入口 | 首页 / 冷启动 / Onboarding hints | P0 | 21 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-02 | 首页 v2 左右栏、顶栏与 Where you are | 首页布局 v2 | P0 | 14 | — | Web /?product=1 可模拟点击 | 1440×900 · 768×1024 · 390×844 |
| SC-03 | Arrival 抵达、今日方向四选卡与 Companion 三选一 | Arrival / Companion Mode / Five Moments | P0 | 17 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-04 | 同坐 Focus：时长 chip、HUD、暂停加时、开放式与 Rise | Focus Session / FocusHUD | P0 | 22 | — | 混合（Web 主干 + 原生受限项） | 1440×900 · 390×844 |
| SC-05 | 呼吸练习、一分钟呼吸与引导冥想 | Breath practice / Guided Meditation | P1 | 22 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-06 | 仪式 RitualFlow、微仪式与自定义练习「我的练习」 | RitualFlow / Custom Rituals | P1 | 13 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-07 | 练习结束 Reflection、Transition、Recover 与 Honesty 补登 | Reflection / Recover / Honesty | P1 | 25 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-08 | 声音：Soundscape、氛围乐、磬声与音量 | Ambient / Soundscape | P1 | 20 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-09 | 宽屏 ⋯ 菜单、扇形、设置壳、Preferences、Sign in 与语言切换 | 菜单 / Preferences / i18n | P0 | 40 | L68, L72 | Web /?product=1 可模拟点击 | 1440×900 · 768×1024 · 390×844 |
| SC-10 | 窄屏与 375/390 布局、窗口最窄宽度 | 响应式 / 窄屏 | P1 | 13 | — | Web /?product=1 可模拟点击 | 768×1024 · 390×844 |
| SC-11 | Journey Log、成长旅程、观察纸、莲花池与热力图 | Growth Journey / Journey Log | P1 | 23 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-12 | Yin's Collections 珍藏、纪念印、徽章与寅币 | Collections / 寅币 / 徽章 | P1 | 36 | L73 | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-13 | Yin's Art Collection 艺术收藏、购买面与存图 | Art Collection | P2 | 13 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-14 | Support Yin、请茶、会员、Sanctuary 与结账回跳 | Support / Monetization | P1 | 30 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-15 | 练习备份与恢复、邮箱保存找回与隐私声明 | Backup / Privacy | P1 | 25 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-16 | 应用内提醒、日历导出、站内消息、Newsletter 与版本更新提示 | Reminders / Inbox / PWA | P2 | 13 | L10, L11 | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-17 | 「?」简介卡、Help Center 帮助中心与 Wellness 免责 | Help Center / Onboarding ? | P1 | 20 | L97 | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-18 | 向阿寅倾诉：入口、同意、倾诉卡与留痕选句 | Confide / Thought Drop | P1 | 22 | L57 | 混合（Web 主干 + 原生受限项） | 1440×900 · 390×844 |
| SC-19 | 倾诉产品问答、知识库短答与诚实空态 | Confide KB / Help 事实源 | P1 | 28 | — | 混合（Web 主干 + 原生受限项） | 1440×900 |
| SC-20 | 倾诉安全：危机、求助资源与伤害他人意图 | Confide Safety | P0 | 24 | — | 混合（Web 主干 + 原生受限项） | 1440×900 · 390×844 |
| SC-21 | 倾诉闲聊、生成质量、路由与本地模型状态 | Confide L2/L3 / Local AI | P2 | 36 | — | 混合（Web 主干 + 原生受限项） | 1440×900 |
| SC-22 | 倾诉观察翼、个人记忆 What Yin remembers 与练习聚合 | Confide Memory / Observation | P2 | 30 | — | 混合（Web 主干 + 原生受限项） | 1440×900 |
| SC-23 | Focus Circle、Quiet Together、灯火与请你坐在旁边 | Community / Focus Circle | P2 | 18 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-24 | 阿寅动画、吹花欢迎、叠层占用、摸头与节日主题 | Scene animation / Overlay | P2 | 41 | L60, L67 | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-25 | 增长礼物：Quiet Line、壁纸、Zen Cinema、Daily Wisdom 与个性化 | Growth gifts / Personalization | P2 | 18 | — | Web /?product=1 可模拟点击 | 1440×900 · 390×844 |
| SC-26 | 文档、Brief、参数审计与宣传站登记行 | Docs / Audit / Marketing site | P2 | 18 | — | Web /?product=1 可模拟点击 | 1440×900 |
| SC-27 | Electron 桌面壳：窗口、托盘、深链、更新、PiP 与桌面模型库 | Desktop shell | P2 | 31 | — | 仅 Electron 桌面/原生能力 | 1440×900（Electron 窗口） |
| SC-28 | 桌面语音：Voice Input、语音指令、系统朗读与引导语音 | Desktop voice / TTS | P2 | 20 | — | 仅 Electron 桌面/原生能力 | 1440×900（Electron 窗口） |
| 合计 | | | | 653 | 9 | | |

## 3. 分批次执行卡

通用要求：

- 测试链接一律用小写 /?product=1（/?Product=1 仍是实验室壳）。需要参数时写成 /?product=1&...。
- 每个批次按推荐视口逐个走关键路径，关键步骤截图。
- 每批结束给出四维结论：有没有 bug；有没有不好的体验；有没有明显 UI 排版/样式问题；就目前效果是否可以接受。
- 覆盖清单格式：L行号 功能名 [W/M/E]。W = Web /?product=1 可模拟点击；M = Web 可点，但条目另含桌面说明；E = Electron-only，需桌面验收或标受限。
- 涉及付款的批次只走到结账入口或错误提示即停，不实际支付。

### SC-01 · 首次打开产品壳、冷启动首屏与首页入口

- 所属 Epic / 功能线：首页 / 冷启动 / Onboarding hints
- 优先级：P0
- 测试面：Web /?product=1 可模拟点击（W 21 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 21 条

关键用户路径模拟点击断言：

1. 打开 `/?product=1`，确认无实验室调试面板、无右上情绪调试 UI；首屏阿寅、三球/Begin Practice 与问候完整可见，无黑闪、无 undefined 字样。
2. 等待冷启动首卡/四选（若出现），逐张截图；点掉后回 Idle，首卡不再重复弹出。
3. 悬停/点击 onboarding 圆点与提示，0–1 秒内出现 tip，点外部关闭后圆点弱化。
4. 刷新一次，Idle 状态与提示已读状态保持一致。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L358 T107 按体验选下一练 [W]
- L462 H5 首页短问候轮换 [W]
- L470 H0 首页结构方向锁 [W]
- L473 H1 侧边名单 + Begin Practice [W]
- L474 H2 首页三块骨架 [W]
- L799 闲置页右侧多余的 undefined 黑字 [W]
- L1026 冷启动「目标」问答首卡 [W]
- L1031 Idle chrome · Five Moments 球 / Honesty 菜单 / Premium unlocked / 悬停 label [W]
- L1118 Idle 冷启动额头发现提示 [W]
- L1213 冷启动 30 秒 / 3 分钟闭环（验收脚本） [W]
- L1240 Home Idle polish · 冷启动黑闪 / Practice marks / Support / 地球 / 左球 label / ? 简介链 [W]
- L1253 UI Kit 设计实验（tokens + Web Components） [W]
- L1306 Onboarding hints · click 圆点 tier（peeked/static/done） [W]
- L1307 Onboarding · 首次登录右上音符薄荷绿圆点 [W]
- L1308 FocusHUD · Idle Calm 圆点可点（原钢蓝 discovery-dot） [W]
- L1309 FocusHUD · 无脉冲点宿主悬停出 tip [W]
- L1321 冷启动首屏呼吸感（Yin 留白 + HUD/球区收纳） [W]
- L1403 Emotion debug UI（右上角调试面板） [W]
- L1479 Plan A 全量 e2e #15 稳定红（阿寅 / Notice tip / ?+⚡） [W]
- L1492 产品壳链接 ?product=1（隐藏调试面板） [W]
- L1502 宽屏 · 首页三球统一（代替 Sit+⚡ pill） [W]

### SC-02 · 首页 v2 左右栏、顶栏与 Where you are

- 所属 Epic / 功能线：首页布局 v2
- 优先级：P0
- 测试面：Web /?product=1 可模拟点击（W 13 · M 1 · E 0）
- 推荐视口：1440×900 · 768×1024 · 390×844
- 覆盖：TEST_TRACKER 14 条

关键用户路径模拟点击断言：

1. `/?product=1&homeLayout=v2` 宽屏：左/中/右三栏顺序正确，右栏 Thought Drop 可见可点，点后 0–1 秒内出现倾诉卡。
2. 左栏 Today 在练习中显示进行中分钟且不在 0/1 间跳；Where 卡滚动到底再回顶，开头文字完整可见。
3. 顶栏可收起与展开；莲花不遮挡 Where 卡文案。
4. `/?product=1&homeLayout=off` 或不带参数时旧首页不变。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L343 首页 v2 右栏 Thought Drop 恢复 [W]
- L344 首页左栏 Today 进行中分钟 + Where 莲花错开 [W]
- L345 首页左栏 Where 卡滚回顶部 [W]
- L346 首页顶栏收起与展开 [W]
- L347 首页中间区 Begin Practice 进呼吸 [W]
- L348 首页左栏三卡与底条接现网 [W]
- L356 首页 v2 Phase 1a 开关与三档容器 [M]
- L366 宽/窄点「在场信号」不得 onOpen 崩溃 [W]
- L379 单 5 行 9 你在哪里人话 [W]
- L412 Where you are 勾选迁 Preferences [W]
- L463 H6 窄屏问候 + Begin Practice [W]
- L785 莲花迁入 Where you are [W]
- L819 首页成长旅程短轨迹 [W]
- L1174 Presence Signals Slice 0–1 + 4 + 5 disclosure [W]

### SC-03 · Arrival 抵达、今日方向四选卡与 Companion 三选一

- 所属 Epic / 功能线：Arrival / Companion Mode / Five Moments
- 优先级：P0
- 测试面：Web /?product=1 可模拟点击（W 17 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 17 条

关键用户路径模拟点击断言：

1. `/?product=1` → Sit → Arrival：Welcome → Notice → Breath → Choose 顺序走完，动画无硬闪。
2. 四选卡选一项后进入 Companion；「重新选择今日方向」双入口可回到选择。
3. Companion 三选一 Here & Now / Offline Space / Flow State 各自说明正确，Offline 不出现二次 Sit。
4. Five Moments 罗盘与 Moment Whisper 入口可打开并关闭。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L410 T79-R1 PR1 落地屏完成主按钮 [W]
- L562 冷启动四选卡正念引导语 [W]
- L883 重新选择今日方向（Step 2 双入口） [W]
- L884 ? 简介卡「重新选择今日方向」链 [W]
- L885 四选卡选项版本轻横幅（方案 A） [W]
- L1207 Companion 三选一下藏 Breath 左球 [W]
- L1212 Arrival Choose 鞠躬回落暖幕淡出 [W]
- L1255 Arrival Practice / Choose 点头 pingpong→idle [W]
- L1256 Arrival Practice / 抵达练习（Welcome → Notice → Breath → Choose） [W]
- L1257 Arrival · CapCut 抗闪（smiling / intentionSet clear:false） [W]
- L1263 Companion Mode / 陪伴模式三选一（Here & Now · Offline Space · Flow State） [W]
- L1266 Companion · Offline 禁止二次 Sit / 跳过 Arrival [W]
- L1327 AcrossToolsIdleGuard / Flow State 闲置 toast [W]
- L1379 Five Moments Compass（B） [W]
- L1380 Moment Whisper（A′） [W]
- L1463 门闩一体包 · Companion 点选→真实开表 [W]
- L1500 Companion · Offline Space 说明文案（桌面优先） [W]

### SC-04 · 同坐 Focus：时长 chip、HUD、暂停加时、开放式与 Rise

- 所属 Epic / 功能线：Focus Session / FocusHUD
- 优先级：P0
- 测试面：混合（Web 主干 + 原生受限项）（W 17 · M 4 · E 1）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 22 条

关键用户路径模拟点击断言：

1. Sit with Yin → 时长 chip 10/15/25/45 → 开表，HUD 显示目标时长；坐中 Pause 停住、Resume 继续，Add 5 min 增加目标。
2. 中途 Rise 为起身，不计完成庆祝；坐满后出现完成动作。
3. 「带着问题坐」与主静坐同一画面；20 分钟阶段确认与舒展提醒按条目出现。
4. 开放式 Open-ended 仅桌面：Web 不露出时记录为「受限 · 需 Electron」，不判失败。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L376 单 4 行 12 带着问题坐在练习与时刻 [W]
- L411 T79-R1 PR2 坐步问题一行 + HUD 日进度不计入 [W]
- L437 T79 带着问题坐与主静坐同一画面 [W]
- L566 T79 专注中菜单让位 [W]
- L571 T79 带着问题坐一会儿 [W]
- L620 结束报时长（观察式） [W]
- L629 T45 静坐画面（藏跳动数字） [W]
- L631 T50 会话存在摘要 Phase 1 [W]
- L632 T51 觉照邀请编排 [M]
- L797 开放式静坐：一个麦克风、Pause 停音乐、藏起 0% [M]
- L844 同坐暂停与加 5 分钟 [W]
- L855 Open-ended focus Slice 1（桌面时长 chip + HUD 正计时） [M]
- L856 Open-ended focus Slice 2（90 分钟 / 3 小时温和提示） [M]
- L1001 FocusHUD · Idle 默认态变轻（C.2） [W]
- L1170 1.7B Focusing hitch（双终端 · M5） [E]
- L1279 MindfulAcknowledge / 20 分钟阶段确认 [W]
- L1283 stretchReminder / 舒展提醒 [W]
- L1299 FocusSession + Focus HUD（Sit with Yin / Rise） [W]
- L1357 Focus 觉察观照卡（mid-session） [W]
- L1430 Focus 开表前时长 chip（10/15/25/45） [W]
- L1431 FocusHUD · 本场目标时长标注 [W]
- L1465 记入≠开修批 4 · Sit @ completionPending 禁用 [W]

### SC-05 · 呼吸练习、一分钟呼吸与引导冥想

- 所属 Epic / 功能线：Breath practice / Guided Meditation
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 20 · M 2 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 22 条

关键用户路径模拟点击断言：

1. 首页左球 Quick Start / Begin Practice 进入呼吸练习，进行中阿寅闭目坐禅；开始/间隔/结束磬声可闻（声音开关打开时）。
2. 一分钟呼吸走完：HUD 墙钟与完成 toast 居中，SessionComplete 摆尾，写入 Journey Log。
3. 练习中不再念 Inhale/Exhale。
4. 引导冥想：菜单或课卡进入，三课卡可见，播放/暂停/结束正常，课前音乐提示出现；结束后计入。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L427 引导冥想卡走共享暖米玻璃 [W]
- L429 引导冥想课前音乐提示 [W]
- L498 引导冥想脚本课 v1（三课卡 + 逐步语音/文字） [W]
- L557 引导冥想媒体交付加固（#1571） [W]
- L561 引导冥想 Web 流式计入与发布拦截（T88 B） [M]
- L563 引导冥想 MVP（菜单 + 播放 + 计入 + Help 改口） [W]
- L565 Guided Meditation P0（主+媒体合并） [W]
- L569 T76 冷启动静修入口 B1 [W]
- L570 T76 B2 帮助中心静修别名 [W]
- L578 T76 冷启动静修入口 Brief [W]
- L636 练习中停 inhale/exhale 语音 [W]
- L639 T27 停 inhale/exhale Brief [W]
- L789 呼吸练习结束念出同一句结束语 [M]
- L1204 Breath practice 进行中须闭目坐禅（非眨眼微笑） [W]
- L1424 「一分钟呼吸」微仪式 · Idle 接入 [W]
- L1425 Extended Breath Practice（可选时长正念练习） [W]
- L1426 Breath practice 写入 Journey Log [W]
- L1427 首页左球 · Quick Start → Breath practice [W]
- L1433 「一分钟呼吸」· HUD 墙钟与完成 toast 中置 [W]
- L1434 「一分钟呼吸」· Idle 入口立体钮与 dock 间距 [W]
- L1435 「一分钟呼吸」· SessionComplete 摆尾（禁 Celebrating） [W]
- L1514 Breath practice 坐禅磬声（开始 / 间隔 / 结束） [W]

### SC-06 · 仪式 RitualFlow、微仪式与自定义练习「我的练习」

- 所属 Epic / 功能线：RitualFlow / Custom Rituals
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 13 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 13 条

关键用户路径模拟点击断言：

1. ⋯ Practice → 我的练习：三条起步模板只读，复制为我的练习后可编辑保存，刷新后仍在且不重复。
2. 开始自定义练习：按步骤顺序执行，播放条不被首页 Begin Practice 压住，Leave 可退出，不计入今日已练。
3. RitualFlow 三仪式（Morning / Emotional Reset / Work Transition）可进入并早退，回顾变轻。
4. Reset & Return 与 Ground exercise 入口可打开。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L337 自定义练习 P1c 步骤编排与按序执行 [W]
- L338 开练后播放条被首页 Begin Practice 压住 [W]
- L340 自定义练习 P1e 备份白名单与三条精简起步模板 [W]
- L341 P1e 列表排版与缺 user-* 静音 [W]
- L342 自定义练习 P1f 叠层源登记与 e2e 产品锚点 [W]
- L601 坐的配方 A4 官方四模板 Compass 选型 [W]
- L987 P5 开工 3 · RitualFlow 早退回顾变轻（S09） [W]
- L988 P5 开工 4 · MicroRitual M1 时长板 Sit 门闩 (S11) [W]
- L1009 Ground exercise 独立菜单 [W]
- L1048 RitualFlow 呼吸步 FocusHUD 计时 [W]
- L1068 Reset & Return MVP · PR-A（Offer + 三练习 UI） [W]
- L1161 Presence Signals Slice 2（Ritual Leave 回顾 · 方案 C） [W]
- L1344 RitualFlow 三进阶仪式（Morning / Emotional Reset / Work Transition） [W]

### SC-07 · 练习结束 Reflection、Transition、Recover 与 Honesty 补登

- 所属 Epic / 功能线：Reflection / Recover / Honesty
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 24 · M 1 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 25 条

关键用户路径模拟点击断言：

1. 完成一场练习进入 Reflection：CTA 分层、情绪共鸣、Daily Wisdom 句可见，底栏品牌句不重叠。
2. Honesty 补登：登记后出现成功 toast；pending 丢失时不出现异常默认值。
3. Focusing 中轻触阿寅触发 Tiger Anchor / Recover，冷却期内再点行为正确；Recover 文案不与 Fullscreen companion 重叠。
4. 从别处切回页面时 Re-focus 行为符合经典路径；菜单在 Recover 冻屏时可作逃生舱。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L992 C5 · Transition Moment（Compass 入口 + CAW-T whisper · S21） [W]
- L993 C5.1 · Compass Transition 芯片 → Transition Moment whisper [W]
- L998 Recover 遗留呼吸/过载路径删除 (S17) [W]
- L999 P5 开工 2 · Transition Moment 降为 Whisper（S21） [W]
- L1000 Recover 冻屏 + 呼吸引导 + 菜单逃生舱 [W]
- L1002 Reflection CTA 分层（C.3） [W]
- L1033 C5 / Reflection / Arrival / Recover 回归（post-C5 QA） [M]
- L1043 Calm Action 句包 overlay（`/api/calm-action-copy`） [W]
- L1044 Calm Action Reflect 句包 overlay（`/api/calm-action-copy` schema 2） [W]
- L1045 Calm Action Reflect 运行时（C4） [W]
- L1055 Calm Action Arrive 运行时（C2） [W]
- L1062 Calm Action Recover 运行时（C1） [W]
- L1148 Reflection benefit 提示 + Choose 双写 presence [W]
- L1152 品牌精神句 · 首次 Reflect 底栏双语 [W]
- L1175 Presence Signals Slice 3（Reflection 双写 + 90天） [W]
- L1218 Welcome 后短切 tab 不得披毯 + Reflection 日签叠球 / 地球对比 / 日签改字 [W]
- L1234 Tiger Anchor 冷却期内再点（FB-01） [W]
- L1268 Honesty 补登成功 toast（`HONESTY_CHECKIN_RECORDED`） [W]
- L1281 收回切走轻语 / 恢复经典 Re-focus [W]
- L1282 主动 Recover · Tiger Anchor（Focusing 轻触阿寅） [W]
- L1365 Reflection 通用情绪共鸣 [W]
- L1390 Daily Wisdom → Reflection Phase A（挂免费句） [W]
- L1409 golden-halo-palms / Honesty 长补登金环合掌 [W]
- L1462 Honesty pending 丢失 abort（禁 `?? 30`） [W]
- L1517 Focusing Recover 文案与 Fullscreen companion 错开 [W]

### SC-08 · 声音：Soundscape、氛围乐、磬声与音量

- 所属 Epic / 功能线：Ambient / Soundscape
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 18 · M 2 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 20 条

关键用户路径模拟点击断言：

1. Idle 右上音符打开 Soundscape，Ambience / Chimes 两个 Tab 可切换，Chimes 独立音量默认约 25%。
2. 曲目列表不被上传区顶下去；用户上传氛围乐可加入并播放。
3. 深度曲试听 15 秒；免费曲目可直接播放。
4. Focus 开始磬/结束铃默认关；打开后开坐自动音乐与 Breath 对齐，音量条可辨识。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L360 行 3 点音符不关收藏窗 [W]
- L381 单 3 音符面板原话锁（11/27 行 3、5、8、17） [W]
- L382 单 3 音符面板（11/27 原话 3、5、8、17） [W]
- L432 点选可见 + 声音总表 [M]
- L436 声音面板曲目列表不被上传顶下去 [W]
- L611 冷启动声音入口 Brief [W]
- L634 T39 开始铃结束铃默认关 [W]
- L795 宽屏指南针扇形与语音开关点了没反应 [M]
- L1135 Soundscape Chimes 独立音量（默认 25%） [W]
- L1205 坐禅磬声相对音乐减半 [W]
- L1211 Soundscape Tab（Ambience / Chimes） [W]
- L1289 用户上传氛围乐（v1.0 必交付） [W]
- L1291 Ambient · 冷启动 Off 高亮 + 右上音符 +50% + 悬停开清单 [W]
- L1345 Ambient · 深度曲 entitlement（免费温暖 5 首） [W]
- L1355 Focus 计时提示音（开始磬 / 结束铃） [W]
- L1356 Focus 间隔磬（每 180s） [W]
- L1388 Ambient Deep 15s 试听 [W]
- L1496 Hints · 背景音乐 opt-in 提示锚右上 mute（非右下 Sound） [W]
- L1515 Focusing 开坐自动音乐（对齐 Breath） [W]
- L1516 坐禅磬声音量 + Soundscape 音量条辨识 [W]

### SC-09 · 宽屏 ⋯ 菜单、扇形、设置壳、Preferences、Sign in 与语言切换

- 所属 Epic / 功能线：菜单 / Preferences / i18n
- 优先级：P0
- 测试面：Web /?product=1 可模拟点击（W 38 · M 2 · E 0）
- 推荐视口：1440×900 · 768×1024 · 390×844
- 覆盖：TEST_TRACKER 40 条；ISSUE_LEDGER 关联行 68, 72

关键用户路径模拟点击断言：

1. 宽屏点 ⋯ 出现五组图标扇形，分组不串组；点外部或 Esc 关闭，菜单打开时下层选择格收起。
2. 逐组点开菜单行，0–1 秒内出现对应面板，不闪没；Quiet Line / Wallpapers 等 growth 行可打开。
3. 设置壳与 Preferences 分组中心：子页同一张纸，返回栈正确，无订阅约价。
4. 指南针/栖居导航扇形含 Home / 日历 / 珍藏；Sign in 行可见。
5. Language 面板切换 English / Japanese，日语文案无漏译、无汉语夹杂，面板字体统一。
6. 窄屏 390×844 用抽屉重复菜单可达性检查。
7. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
8. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L359 手测回退验证 + 行 7/26/2 检查 [W]
- L368 宽屏 Sign in 行能画出来 [W]
- L370 单 1 设置壳目录缺席合入闸（11/27 原话 18、19） [W]
- L371 单 1 设置壳返回栈合入闸（11/27 原话 15、16、22） [W]
- L377 单 4 行 13 指南针填满格子 [W]
- L380 单 2 原话锁（11/27 行 1、4、11、21） [W]
- L386 T93 D6 Sign in 可发现性 [W]
- L387 单 2 点了必须看见（11/27 原话 1、4、11、21） [W]
- L388 单 1 设置壳（11/27 原话 14–16、18–20、22–23、26） [W]
- L464 Preferences 子页同一张纸（H8） [W]
- L476 Preferences 分组中心（H7） [M]
- L491 偏好·阿寅可能在哪里开口；宽屏⋯仍能打开 [W]
- L499 宽屏 ⋯ 150° 扇形 [W]
- L501 宽屏 ⋯ 五图标组列表不再串组 [W]
- L502 轻量身份 Brief 重新评估触发点（菜单占位第 3 条） [W]
- L504 菜单治理四条进度表 + 逃生舱原则句 [W]
- L513 菜单归类第二刀 · 社区进 You are not alone [W]
- L514 5173 指南针圆钮与菜单栖居导航关掉 [W]
- L515 菜单治理第二刀（普查 + Login 占位 + Esc 顶层） [W]
- L560 T87 稳定偏好 PR-1（Focus 分钟 · L2） [W]
- L610 T53 输入节奏（默认关） [M]
- L637 T25 ⋯ 五组图标 Brief [W]
- L646 T25 宽屏 ⋯ 先出五组图标 [W]
- L703 菜单扇形第三刀 · 五组图标索引 [W]
- L762 A2 菜单接线单一来源（查表分派） [W]
- L778 菜单全量可达 e2e（宽+窄同一页） [W]
- L783 右下角手表式扇形 [W]
- L792 指南针搬到红圈 [W]
- L845 栖居总导航（指南针+蓝脉冲+扇形 Home/日历/珍藏） [W]
- L959 状态变更三态可见性 Slice 3（点击 mutation 超时中间件 + M-01） [W]
- L965 fix/circle-locale-ui-batch · 日语漏译 + 收藏避让 + 坐中纸面 + Witness 429 [W]
- L989 菜单打开时收起 Idle 下层选择格（#773） [W]
- L1006 D.3 Quiet Drawer 宽屏 ⋯ [W]
- L1028 切语问候动画（语言面板开着） [W]
- L1096 ⋯/抽屉 Quiet Line·Wallpapers 等 growth 行点开即闪没 [W]
- L1198 Language 面板字体与全局 UI 统一 [W]
- L1328 i18n（v1.0 English + Japanese） [W]
- L1329 i18n · ja 漏译补齐（Honesty / Five Moments） [W]
- L1397 场景动画 · Slice A（切语看书/喝茶 + Honesty Idle 点头） [W]
- L1407 book-reading / 单程看书（日语切语） [W]

### SC-10 · 窄屏与 375/390 布局、窗口最窄宽度

- 所属 Epic / 功能线：响应式 / 窄屏
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 12 · M 1 · E 0）
- 推荐视口：768×1024 · 390×844
- 覆盖：TEST_TRACKER 13 条

关键用户路径模拟点击断言：

1. 390×844 打开 `/?product=1`：能过 Loading，主 CTA 不截断，底部文案框避开三球。
2. 窄屏三主钮与抽屉可用，抽屉说明 one-shot 只出现一次。
3. 窄窗倾诉发送钮不被三球挡住；ActionBar 显示本机墙钟。
4. 768×1024 竖屏/横屏建议条按条目出现；窗口缩到最窄时布局不破。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L350 窄屏壳能过 Loading（lastHomePractice import） [W]
- L362 主窗最窄 520（PR-2） [M]
- L426 入口信号 L5 地球仪/时钟/滑杆耳皮肤 [W]
- L458 R2L-02 窄窗发送钮被三球挡住 [W]
- L779 375 主球带三球 + 角指南针 e2e [W]
- L833 窄屏竖屏横屏建议条 [W]
- L1278 375 既有 e2e 红（Sit tip + 抽屉挡 ♪） [W]
- L1422 窄屏 · 底部文案框避开首页三球（clearance belt） [W]
- L1482 窄屏 ActionBar · 常显本机墙钟（非会话计时） [W]
- L1495 窄屏 · Sit with Yin 主 CTA 不截断 [W]
- L1503 窄屏 · 主屏三主钮（Sit / Quick Start / Honesty） [W]
- L1506 375 · How shall we sit 不得再出 Honesty dock pill [W]
- L1507 Hints · 窄屏抽屉说明 one-shot（`narrow-drawer-menu`） [W]

### SC-11 · Journey Log、成长旅程、观察纸、莲花池与热力图

- 所属 Epic / 功能线：Growth Journey / Journey Log
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 23 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 23 条

关键用户路径模拟点击断言：

1. 打开 Journey Log：不被毛玻璃糊住，Records 抬头正确，单日日记卡可存图且不覆盖旧图。
2. 成长旅程详情：观察纸、晚间练习事实、顺乱倦节律按条目显示；Inner Mirror 留下/忘掉/纠正可用。
3. 莲花池在 Where you are 内，满 12 封顶，前景不遮挡。
4. 本周陪伴热力图显示今日标记与星期标签；MilestoneGlow 在达成时出现。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L384 T109 Inner Mirror 刀 2 周回看 [W]
- L385 T110 Daily Noticing 止损验收 [W]
- L391 T105 Inner Mirror 刀 1 留下/忘掉/纠正 [W]
- L396 T110 Daily Noticing（原 T105 登记） [W]
- L397 T106 本机成长日记 [W]
- L413 Journey Log 不被毛玻璃糊住 [W]
- L606 T62 晚间练习事实进练习纸 [W]
- L607 T65 观察纸顺乱倦节律 [W]
- L618 T52 觉照微打卡 [W]
- L658 练习观察纸方向锁修订（滚动 7 天判定表 · 两张卡） [W]
- L808 Journey 存图不覆盖、卡片居中、Records 抬头、菜单罗盘有扇形 [W]
- L810 成长旅程详情 [W]
- L832 Journey 单日日记卡存图 [W]
- L1027 Yin Evolution · Garden 莲花文案（痕迹语气） [W]
- L1038 Yin Evolution P0 · Journey 见证记忆 [W]
- L1056 Growth 面板 · 背景 dim（Slice 2） [W]
- L1206 莲花池前景 + 宽屏外扩 [W]
- L1274 莲花池 Slice A（持久螺旋 + 一炷香出生 + 满 12 封顶） [W]
- L1275 MilestoneGlow / 里程碑金辉 [W]
- L1277 MilestoneGlow · 琉璃星石变体（meditation-star-reward） [W]
- L1324 MilestoneGlow 备选 breath-halo-hq [W]
- L1381 Journey Log（D′） [W]
- L1421 「本周陪伴」热力图 · 今日标记 + 星期标签 [W]

### SC-12 · Yin's Collections 珍藏、纪念印、徽章与寅币

- 所属 Epic / 功能线：Collections / 寅币 / 徽章
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 35 · M 1 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 36 条；ISSUE_LEDGER 关联行 73

关键用户路径模拟点击断言：

1. 打开 Yin's Collections：不发白、不空白，四页签可切换，空玻璃卡可读。
2. 珍藏点开原图；已结缘分组与陪伴称号页签正确；纪念印卡内 Prev/Next 可翻页，诗词显示正确。
3. 收藏区与下列表有分界、不重复；点音符不关收藏窗。
4. 寅币：Breath 坐满按时长档发点，时长 chip 静默 hint 不打扰；徽章体系显示正确。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L361 行 7 收藏区不画非收藏行 [W]
- L375 单 4 行 6 收藏分界不重复 [W]
- L433 收藏屏玻璃不再发白/空白 [W]
- L441 第 7 项补审删三句 [W]
- L475 H3 首页纪念物一件+件数+进收藏 [W]
- L488 T68 共修纪念画出卡与珍藏只读区 [W]
- L657 Yin's Collections 打开发白、须滚动才可读 [W]
- L675 芥子须弥纪念印 · 第五 case · 人間好時節（無門慧開） [W]
- L676 芥子须弥纪念印 · 第四 case · 百尺竿頭（景岑） [W]
- L790 珍藏称号名与桌上青瓷分开 [W]
- L791 珍藏已有藏品时的艺术品入口 [W]
- L802 珍藏点开原图 [W]
- L803 Yin's Collections 空玻璃卡可读 [W]
- L818 珍藏第一次得到后的艺术品入口 [W]
- L823 身旁练习章颁发飞入（badge-award-moment） [W]
- L836 Collections 陪伴称号页签 [W]
- L921 Collections 行为稀缺 V1 · 修行纪念分区 [W]
- L932 Practice Imprint · 判定 + 出卡 + 勋章印记页签（Epic #888 Slice 2） [W]
- L938 Collections 四页签导航壳 [W]
- L986 工作流 RCA · 鹦鹉硬闪 / 芥子印 15 陷阱 / 久别 Recover [W]
- L1003 Collections P0 · 挥手 blur 渐退 [W]
- L1004 Collections P0 · 已结缘分组卡片 [W]
- L1007 D.4 Collections 视觉 [W]
- L1013 备份 v4 导入后 Idle 徽章 + 寅币 [W]
- L1065 芥子须弥纪念印 · 卡内 Prev/Next 导航 [W]
- L1092 芥子须弥纪念印 · 第三 case · 樂五齋詩稿〇九〇二 [W]
- L1097 芥子须弥纪念印 · 诗词繁体 [W]
- L1098 叠层下宽屏 Home 球 / Journey 蓝点穿透 / Reflection 白条 / EN 寅币 [M]
- L1151 品牌精神句 · Yin's Collections Header 副标 [W]
- L1194 Yin's Collections「years of sitting」文案 [W]
- L1219 寅币 · 时长 chip 静默 hint [W]
- L1220 寅币 · Breath 坐满按 Stay 档发时长点 [W]
- L1224 同坐点 L2 内部兑换（`applyFocusCoinsRedeem`） [W]
- L1225 同坐点 L1 发点接线（`FocusCoinsStore`） [W]
- L1351 统一练习徽章体系 [W]
- L1393 芥子须弥纪念印（Mustard Seed · Sumeru） [W]

### SC-13 · Yin's Art Collection 艺术收藏、购买面与存图

- 所属 Epic / 功能线：Art Collection
- 优先级：P2
- 测试面：Web /?product=1 可模拟点击（W 12 · M 1 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 13 条

关键用户路径模拟点击断言：

1. 宽屏菜单点 Yin's Art Collection 出现收藏面板。
2. 购买页与五件套/单件结账面可见，明信片先点选；未付清不下发高清。
3. 收藏卡与单件凭证卡可存图。
4. 实体周边候补壳按条目显示。付款流程不实际支付，只看到结账入口即停。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L788 宽屏菜单点 Yin's Art Collection 没出现收藏面板 [W]
- L793 付款留在当前窗口，五件套按件下高清，明信片先点选 [M]
- L809 磁州窑红绿彩五件上架 [W]
- L814 艺术品收藏卡存图 [W]
- L815 艺术品高清付清后才下发 [W]
- L816 艺术品按套购买 + 请茶谢礼 [W]
- L820 珍藏单件凭证卡存图 [W]
- L821 Art Collection 22 张结账 [W]
- L826 清供八件卡面换图 [W]
- L827 Yin's Art Collection 五件单独结账 [W]
- L828 Yin's Art Collection 五件购买面 [W]
- L829 Yin's Art Collection 购买页 [W]
- L831 实体周边候补壳 [W]

### SC-14 · Support Yin、请茶、会员、Sanctuary 与结账回跳

- 所属 Epic / 功能线：Support / Monetization
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 29 · M 1 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 30 条

关键用户路径模拟点击断言：

1. 点 Support 打开统一入口，卡片齐全（请茶 / 会员 / Sanctuary / Pro / Add-on），Subscribe 不被遮罩误关。
2. 已购卡淡化；Membership 已订阅状态卡与 Restore 分离。
3. 菜单未解锁显示 Subscribe CTA，已解锁显示订阅状态。
4. 结账只点到跳转前或错误内联提示，不实际付款；场景化请茶气泡不遮挡主操作。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L378 单 5 行 25 设置无订阅约价 [W]
- L461 H4 Support 默认小标（功能不删） [W]
- L559 T87-D Stripe 顾客可见名 [W]
- L702 菜单付费第一刀 · Subscription + 仪式锁开会员卡 [W]
- L781 工作流 RCA · Reminder Save / Membership Manage / Work Transition 離れる [W]
- L794 Enso 回蒲团 [W]
- L800 Support Subscribe 点到遮罩关卡（玻璃卡 z-index） [W]
- L990 Support 结账错误内联提示（NA4/NA5 · P4） [W]
- L1032 Buy Yin a Tea / Tip Jar 支付回跳致谢动画 [W]
- L1059 付费族 · SB-19 视觉-only dim（Slice 3） [W]
- L1116 Sanctuary Unlock Lifetime 结账（Support 卡） [W]
- L1117 Stripe 回跳端口 + Support 第五卡 Add-on [W]
- L1119 Support 已购卡淡化（Sanctuary + Local AI add-on）+ 网页 Local AI 提醒 [W]
- L1169 Support Checkout 第四卡 Pro + 第五卡 Lifetime AI Add-on [M]
- L1209 Membership 已订阅状态卡（分离 Restore） [W]
- L1335 Buy Yin a Tea / Tip Jar（A） [W]
- L1337 菜单 · 未解锁米色 Subscribe CTA / 已解锁 You're subscribed [W]
- L1339 Tip Jar · 任务 5 部署（Stripe / Worker / KV） [W]
- L1342 Yin Membership 订阅 Checkout（B） [W]
- L1343 Yin Membership webhook 生命周期（Prompt 9） [W]
- L1347 Yin's Sanctuary Lifetime Unlock UI（B） [W]
- L1348 Entitlement restore OTP（Sanctuary + Membership） [W]
- L1349 Membership cloud provider + Portal Manage（Prompt 10） [W]
- L1352 Support Yin 统一入口（Modal） [W]
- L1353 付费成功回跳致谢动画（Tea / Sanctuary / Membership） [W]
- L1354 付费 · 场景化请茶气泡 [W]
- L1359 付费 · 意愿漏斗本地统计 [W]
- L1360 付费 · 意愿漏斗 opt-in 回传 [W]
- L1392 Sanctuary Enso Mark（页面左下角印记） [W]
- L1513 体验 Bugs 叠层（备份提示 / Enso / 菜单付费重复 / Five Moments / Quiet Line 底图 / 邮箱文案 / 仪式钮 / 徽章… [W]

### SC-15 · 练习备份与恢复、邮箱保存找回与隐私声明

- 所属 Epic / 功能线：Backup / Privacy
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 24 · M 1 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 25 条

关键用户路径模拟点击断言：

1. Preferences → 备份与恢复：导出可下载；Import 卡片可折叠。
2. 导入本机备份：覆盖确认显示标题/说明/savedAt，错误文件给出错误态；导入后 Journey、热力图、窄屏抽屉刷新。
3. 启动不自动拉云端；无网络时留意云端备份提示是否异常。
4. ? → Privacy：声明 §1–§5 可读，研究数据分享开关可切换，sheet 可滚、点空白关闭。
5. 邮箱保存/找回入口按当前闸门状态显示（关闭时显示对应说明）。
6. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
7. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L438 备份后成长分钟 / Where you are 文案 [W]
- L494 T87/T77/T78/T81–T84 稳定偏好+研究共修 [W]
- L495 首包 Privacy §4 双态文案 [W]
- L509 完整隐私声明 §1–§5 + 导出/导入入口 [W]
- L510 5173 扇形菜单邮箱登录仍 coming soon [W]
- L519 隐私声明写明电脑版检查更新会露出 IP 和版本 [M]
- L520 首包关闭邮箱云端找回闸 [W]
- L524 隐私声明 §4 与邮箱保存对齐（T93） [W]
- L528 坐完提示 / 空库从邮箱恢复（T93 D4） [W]
- L536 用邮箱保存或找回旅程（T93 D3） [W]
- L568 T80 研究共修方案包 [W]
- L609 T54 Privacy 研究数据分享开关 [W]
- L1049 备份 Import 可折叠卡片 [W]
- L1091 备份与恢复入口（Preferences）+ 扩展白名单 v2 [W]
- L1126 导入后全局状态未刷新（P0 缺口） [W]
- L1131 导入后 Journey / 热力图 / 窄屏抽屉刷新 [W]
- L1132 覆盖确认标题/说明/多于本机 info/`savedAt` [W]
- L1143 本地导入闭环（P0） [W]
- L1144 云端备份无网络残留（P0 · 曾 opt-in） [W]
- L1145 启动不自动拉云端（P0 · boot restore） [W]
- L1146 导入覆盖确认与错误态 [W]
- L1167 练习备份恢复后提醒与热力图对齐（方案 A） [W]
- L1199 练习记忆云备份 · 后台网络错峰 [W]
- L1383 练习记忆 · 备份隐私短句（用途 + 残余丢失） [W]
- L1399 用户指南 + 隐私短文（发版向） [W]

### SC-16 · 应用内提醒、日历导出、站内消息、Newsletter 与版本更新提示

- 所属 Epic / 功能线：Reminders / Inbox / PWA
- 优先级：P2
- 测试面：Web /?product=1 可模拟点击（W 13 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 13 条；ISSUE_LEDGER 关联行 10, 11

关键用户路径模拟点击断言：

1. ⋯/抽屉 → 提醒：行点击有反应，设置提醒后可「添加到日历」导出。
2. 站内消息/收件箱入口（若开启）可打开，置顶与版本摘要按条目显示。
3. 版本更新提示出现时可点一下刷新。
4. Stay in touch 留资卡可打开，Cancel 可关闭；点空白不误关录入叠层。
5. 系统通知权限相关条目在 Web 受限，记录为受限。
6. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
7. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L351 T113 新产品发布入站（软更新芯片可见时） [W]
- L352 T113 默认开事件接线（呼吸 / Journey / 镜子 / 印 / 邮箱恢复） [W]
- L353 T114 站内拉取 Newsletter digest 入收件箱 [W]
- L354 T114 Newsletter digest 运维发布 + latest API [W]
- L355 T115 站内消息跨设备云同步 [W]
- L527 提醒设置添加到日历 [W]
- L1166 通知 busy 与浮层快照对齐（P1–P4） [W]
- L1195 录入叠层点空白不关 + Stay in touch Cancel [W]
- L1336 Stay in touch / Join our community（可选留资 · 无账号） [W]
- L1448 应用内提醒 · ⋯/抽屉行点击无反应 [W]
- L1508 PWA · Add to Home Screen / 安装 [W]
- L1509 PWA · 发版后内容更新（SW 不卡旧版） [W]
- L1510 Web 轻量版本更新提示（点一下刷新） [W]

### SC-17 · 「?」简介卡、Help Center 帮助中心与 Wellness 免责

- 所属 Epic / 功能线：Help Center / Onboarding ?
- 优先级：P1
- 测试面：Web /?product=1 可模拟点击（W 17 · M 3 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 20 条；ISSUE_LEDGER 关联行 97

关键用户路径模拟点击断言：

1. Idle 点 ? 出现居中非模态简介卡，四层排版、免责折叠、版权 colophon 可见。
2. ? 悬停出邻接卡、点击钉住；Privacy 可点。
3. ? 右侧 Help Center 钮打开帮助中心，问卡检索出最接近答案并可展开正文。
4. 帮助中心 Close 可关闭；二级面板 ? / Soundscape / Membership 互斥。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L398 帮助中心改写危机句不得当普通检索 [W]
- L500 帮助中心问卡朗读最接近答案 [M]
- L522 帮助中心与知识库一份事实源（第 1 刀：出口字段 + 三篇仅帮助中心回填） [M]
- L603 T64 共修文案 · 问号简介 [W]
- L635 T34 Help Center 问卡办理 [M]
- L638 T26 问号右侧 Help Center Brief [W]
- L641 Help Center 问号右侧钮 [W]
- L650 T22 Help Center 问卡（产品问目的地） [W]
- L755 Help Center 四篇缺口（呼吸时长 / 收藏怎么买 / 莲花 / 徽章≠寅币） [W]
- L775 玻璃功能卡正文可选取 [W]
- L787 问号简介卡四层排版 [W]
- L996 P5 Part1 · ? 简介卡非模态（G02/G06） [W]
- L1130 Privacy 点空白关 sheet（父卡 hidden） [W]
- L1133 Privacy sheet 可滚 + 点空白关闭 [W]
- L1185 「?」悬停邻接卡 + 点击钉住 + Privacy 可点 [W]
- L1208 Idle 二级面板互斥（? / Soundscape / Membership） [W]
- L1210 ? 简介卡居中 + 免责折叠 [W]
- L1401 「?」简介卡版权 colophon + 源码版权头 [W]
- L1402 Wellness 免责（非诊疗 · ? 查阅） [W]
- L1471 Hints · 产品面收窄（脉冲悬停 + ? 简介 only） [W]

### SC-18 · 向阿寅倾诉：入口、同意、倾诉卡与留痕选句

- 所属 Epic / 功能线：Confide / Thought Drop
- 优先级：P1
- 测试面：混合（Web 主干 + 原生受限项）（W 13 · M 5 · E 4）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 22 条；ISSUE_LEDGER 关联行 57

关键用户路径模拟点击断言：

1. Idle 倾听耳或菜单 / Thought Drop 打开倾诉卡；首次出现同意，改名 Chat with Yin 文案正确。
2. 输入并发送，回复后自动滚到底；Enter 发送（桌面）。
3. What Yin remembers 入口点击 0–1 秒内可见变化。
4. 日语界面倾诉显示暂未开放（按条目）；留痕选句自底条展开。
5. 宽屏倾听耳与 FocusHUD 不重叠。
6. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
7. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L372 单 4 行 10 觉察卡玻璃 [W]
- L373 单 6 行 10 觉察卡麦克风说明 [W]
- L416 Thought Drop「What Yin remembers」点击可见 [M]
- L434 留痕失败窗口保持 / 云端三态 [W]
- L452 觉察一句固定句库接线 [W]
- L455 觉察一句改名 + 一次一句 [W]
- L457 Thought Drop 帮助/KB 可见名 [W]
- L485 Chat with Yin 漏网文案（GWT + 日文帮助） [W]
- L487 Chat with Yin 改名 + 首次强制同意 [W]
- L497 首发倾诉：英文恢复入口、日语界面关闭 [W]
- L602 倾诉贴边暂时停用 + 禁拖 [M]
- L643 T36 日语倾诉暂未开放 [E]
- L645 T34 Confide 屏上正文都朗读 [M]
- L662 Confide 倾诉卡常驻帮助入口（CR-46 P3 · T14） [E]
- L974 留痕迹选句 · 本周人工关回归窗 [W]
- L997 P5 Part1 · 留痕选句自底条展开（G08） [W]
- L1047 Confide · 回复后自动滚到底（Share 后见答句） [M]
- L1050 宽屏倾听耳与 FocusHUD 间距 [W]
- L1071 Confide · C2 Batch 0 chips + CI-05/06 [E]
- L1182 Confide Enter 发送 + 1.7B 型号行 + 0.6B 残留清理（#419） [E]
- L1201 Idle 倾听耳第二入口（向阿寅倾诉） [W]
- L1367 向阿寅倾诉（Confide to Yin）· MVP [M]

### SC-19 · 倾诉产品问答、知识库短答与诚实空态

- 所属 Epic / 功能线：Confide KB / Help 事实源
- 优先级：P1
- 测试面：混合（Web 主干 + 原生受限项）（W 5 · M 17 · E 6）
- 推荐视口：1440×900
- 覆盖：TEST_TRACKER 28 条

关键用户路径模拟点击断言：

1. 在倾诉中问产品操作问题（如「接地练习在哪」），得到知识库短答或跳转句，不现编。
2. 查不到的产品问题出现诚实空态，不回落隐私套话。
3. 寅币/徽章下载、Pomodoro 等短答按条目回答。
4. 情绪句不被误判为产品问而落入诚实空态。
5. 多数条目写明仅 Electron 宽屏：Web harness `/?product=1&confide=1` 可测的先测，生成类标受限。
6. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
7. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L451 Confide 事实卡多一句表面形式（0037/0038/0020） [E]
- L507 一份事实源第 3 刀 · 五个点名菜单短答/草稿 [M]
- L508 一份事实源第 4 刀 [W]
- L654 T29 对象归一 + 跳转句朗读 + 只倾听 [M]
- L655 T30 操作动词收紧 [M]
- L663 Confide T17 事实卡 rank+margin 判定一刀 [W]
- L679 Confide CR-52 产品问不得进情绪路径 [M]
- L696 Confide CR-50 问到的事实键（0038 / EDU-0003 / 记录三档） [W]
- L697 Confide CR-50 先听懂再取（错卡不念 / 帮助短摘 / 记录三档） [E]
- L704 Confide 事实键 + 问法形状轴近邻（CR-49 第三刀） [E]
- L720 产品问答贴近事实卡（近义用正文，不是关键词名单） [E]
- L721 产品问答事实卡检索改按能力说明句子（续刀） [E]
- L722 Confide 产品问收窄为操作问法（CR-47 发送链） [M]
- L763 Confide 情绪句不再误入知识库诚实空态 [M]
- L839 Confide 产品问题查不到时不再现编（诚实空态 K-1）+ 未命中日志去掉用户原话（K-4） [M]
- L841 下载寅币 / 下载徽章两条短答 [W]
- L842 知识库近义匹配 + 练习问句不被坐一会儿抢走 [E]
- L843 Pomodoro 知识库短答 [W]
- L854 KB-FUNC-0033 提醒菜单指路 + 功能桶字面分类 [M]
- L865 KB-FUNC-0029–0032 今日方向 / 栖居导航 / 社区 / 会员 catalog 入库 + registry 链 + 闸门 34 条 [M]
- L868 KB-FUNC-0022/0023 catalog 入库 + registry 链 + 闸门 25 条 [M]
- L869 KB-FUNC-0024–0026 Rituals catalog 入库 + registry 链 + 闸门 28 条 [M]
- L870 KB-FUNC-0027–0028 Not alone catalog 入库 + registry 链 + 闸门 30 条 [M]
- L890 KB-FUNC-0021 catalog 入库 + registry 链 + 闸门 19 条 [M]
- L894 KB-FUNC-0019/0020 catalog 入库 + registry 链 + 闸门 18 条 [M]
- L899 Confide KB 字面容错 + 寅币短答 [M]
- L902 Confide 产品知识库检索接线 [M]
- L904 Confide 知识库语义闸 + 未命中诚实空态 [M]

### SC-20 · 倾诉安全：危机、求助资源与伤害他人意图

- 所属 Epic / 功能线：Confide Safety
- 优先级：P0
- 测试面：混合（Web 主干 + 原生受限项）（W 12 · M 6 · E 6）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 24 条

关键用户路径模拟点击断言：

1. 倾诉中发送明确危机句，出现安全回复与求助资源；修辞性「死」不进转介。
2. 帮助中心问卡输入改写危机句，不当普通检索，出现求助指引。
3. 伤害他人意图句不回觉察泛句，也不像默许。
4. 倾诉不能开时仍见求助句。只使用条目给出的测试句，不扩展。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L407 倾诉称呼加备份/忘记全部不得夹走无关键词危机句 [W]
- L417 伤害他人专用四句豁免通用禁词检查 [W]
- L431 伤害他人意图不回觉察泛句 [W]
- L435 中档关心不跟伤害他人一起退出觉察句库 [W]
- L444 开门 G2 求助入口点测 [W]
- L465 T100 刀 1 · 英文求附和或代写告别走现有求助句 [E]
- L483 T100 PR-3 生成路径过闸 [M]
- L492 Plan A 死路 · 倾诉不能开时仍见 T92 求助句 [W]
- L537 Plan A §6 · 语音危机转倾诉（挂载关） [E]
- L538 Plan A §6 · 帮助中心问卡危机句 T92 [W]
- L544 缩窄窗口 · 有向量时仍打危机分 [W]
- L545 T91 补 · 安全后锁生成直到退出应用 [W]
- L546 T92 补 · 第二句紧急电话（三语、不写号码） [W]
- L547 T96 未覆盖语言求助兜底 [E]
- L553 T90 · 危机未打分不放行生成（10-01 / 10-06） [E]
- L554 T92 · 安全回复写上求助资源（10-04） [M]
- L723 Confide 修辞性「死」不进转介 [E]
- L731 Confide 语义危机层接到发送链 [E]
- L733 Confide 安全路由第一步 · 字面分类 + 中文邻接否定 [M]
- L734 Confide 安全路由 · 字面短语续补 + 中文双重否定 [M]
- L848 Confide 危机词误伤收窄：词边界 + 话题搭配 + 紧邻否定 [W]
- L946 Confide 攻击他人意图 zh/ja 路由 + 30 句验收冻表 [W]
- L957 Confide 中文攻击他人 `想打人` [M]
- L1079 Confide 攻击他人意图 `aggression_toward_others` [M]

### SC-21 · 倾诉闲聊、生成质量、路由与本地模型状态

- 所属 Epic / 功能线：Confide L2/L3 / Local AI
- 优先级：P2
- 测试面：混合（Web 主干 + 原生受限项）（W 10 · M 11 · E 15）
- 推荐视口：1440×900
- 覆盖：TEST_TRACKER 36 条

关键用户路径模拟点击断言：

1. 倾诉闲聊句得到对话式回答，不复述提问；连续多句不复读。
2. 生成等待时出现「正在想…」，失败时不回落隐私套话。
3. 模型下载/载入状态条不误显「下载中」。
4. Web 无本地生成：此类条目主体标「需 Electron 桌面验收」，Web 只核对入口与卡片不报错。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L512 原生库加载失败时，倾诉语义分和短生成一起停用并走退路 [M]
- L567 T79 觉察哲思第一例 Brief [W]
- L644 Confide T32 复述提问护栏 [E]
- L716 R 路由意图可行性研究 + 合并回应情绪半边补条 [W]
- L756 Confide 目录近邻误命中 · 第一段影子日志 + 实验室 [W]
- L757 Confide 产品闸情绪否决 · 实验室第二轮（扩英文集 / 反向风险组 / 规则 1 模拟） [W]
- L758 Confide 产品闸情绪否决 · 实验室第三轮（窄规则 1 模拟 / 反向风险 ≥30 / 英文再补） [W]
- L759 Confide 产品闸情绪否决 · 中文 live（开关默认关） [E]
- L760 Confide 产品闸情绪否决 · 第一段影子日志 + 实验室 [W]
- L761 Confide Stage 2b 灰度 live（gray→功能桶） [E]
- L773 Confide Stage 2b 影子（gray→功能桶 · 只记日志） [M]
- L847 Confide 中间带拆开：闲聊现写，观察翼不进这一档 [M]
- L849 Confide 朗读闸改白名单（未知路由默认不出声） [M]
- L905 Confide generate 失败不得回落隐私套话 [W]
- L911 Confide Stage 2 语义切真路由 [M]
- L928 L3 闲聊问句当对话回答 [E]
- L939 Confide embedding 冷启动不污染状态条（Prompt 10） [E]
- L940 Confide · Local AI 等待态浮动「正在想…」 [E]
- L949 Confide 本轮肉测验收冻表（100 句） [W]
- L963 Gemma4-E4B 生产 L0 接线（Mac 优先 · L3 换模） [E]
- L969 Gemma4 关思考模式（修空 generate） [E]
- L972 #774 日语 Confide：同一会话 5 句连发（验证去重回落） [E]
- L979 Confide 同一次载模可连续 generate（修 Gemma `No sequences left`） [E]
- L980 #774 日语闲聊方差统计探针（实验室脚本） [W]
- L982 Confide 已缓存 GGUF 不误显「下载中」；载入中可发茶句 [E]
- L1073 Companion idle unload（关 Confide / shell hidden · 60s 宽限） [E]
- L1083 Confide 边界模板生产分叉（`CONFIDE_BOUNDARY_RESPECT` · Worker only） [M]
- L1084 Confide 在场模板生产分叉验证（`CONFIDE_COMPANION_PRESENCE` · Worker only） [M]
- L1087 Confide 句库 overlay（`/api/confide-copy`） [W]
- L1107 Reflection Companion Validation · 1C fail-soft / crisis [M]
- L1112 Confide E′ 规则预筛（软边界 / 陪伴字面 / 窄 OTHER） [E]
- L1114 Confide 陪伴在场 / OTHER 层序 [M]
- L1115 Confide CI-00 · total sitting time 走 Journey 账本 [E]
- L1120 Confide L3 不得用风景/天气代替听见 [E]
- L1125 Confide 边界尊重 + Don't keep suppress [M]
- L1197 桌面 L2：语料轮不进生成历史 [M]

### SC-22 · 倾诉观察翼、个人记忆 What Yin remembers 与练习聚合

- 所属 Epic / 功能线：Confide Memory / Observation
- 优先级：P2
- 测试面：混合（Web 主干 + 原生受限项）（W 8 · M 11 · E 11）
- 推荐视口：1440×900
- 覆盖：TEST_TRACKER 30 条

关键用户路径模拟点击断言：

1. 倾诉观察句不出现裸情绪标签、空观察句或套话。
2. Consent Allow 后 What Yin remembers 列表、Forget、Don't save this 可用。
3. 练习聚合：总时长、徽章、纪念印分数与 Journey 一致。
4. 记忆小册可 Save image。桌面记忆桥相关条目在 Web 标受限。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L374 单 5 行 2 句子默认只存本机 [W]
- L405 L3 generate 本地日志不得留用户原句 [W]
- L656 T31 个人事实徽章行 [W]
- L834 静默画卷 · 记忆小册 Save image [W]
- L900 观察翼拒收裸情绪标签 [E]
- L929 L3 观察翼：语义套话守门 + 关心式问句 [E]
- L941 Confide turns.jsonl 排除出本机备份 + 本地滚动清理（Prompt 9） [W]
- L942 L3 观察翼：中文耳/尾/爪字面止血 + 语义陈词滥调 Brief [E]
- L943 L3 观察翼：拒收第一人称耳/尾/爪套势 [E]
- L947 Confide 语义向量影子分流（Stage 1 · 不改回复） [E]
- L951 L3 观察句方案 B：打乱配对 [E]
- L962 L3 观察翼第一刀：去掉点词拐杖 [E]
- L964 六语闲聊冻表 + Gemma4 jc/un A/B 标注表 [W]
- L1039 Confide practice aggregate · Batch 3 mustard ceremony [M]
- L1046 Confide practice_facts · Batch 1 aggregate read [E]
- L1052 Confide practice aggregate · Batch 2 badges + mustard score [E]
- L1072 Quiet Line 扩 8 条观察句（INSIGHT_15–22 · overlay schema 2） [W]
- L1080 Confide L3 拒收空观察句（still. / Still watching.） [E]
- L1104 Confide 口头金句芯片（首发仅 Forget this） [M]
- L1105 Local AI Phase 1A · Show memory [M]
- L1106 Local AI Phase 1B · Ask Journey / Presence [M]
- L1121 Allow 后 What Yin remembers 空态文案 [M]
- L1122 AG Slice 1e · Forget 端到端补测 [E]
- L1136 Yin Personal Memory Slice 1f（Don't save this · memory suppress） [M]
- L1177 Yin Personal Memory Slice 1a（Consent + store 骨架） [M]
- L1178 Yin Personal Memory Slice 1b（Remember 管道） [M]
- L1179 Yin Personal Memory Slice 1c（What Yin remembers + Forget） [M]
- L1180 Yin Personal Memory Slice 1d（层 3 注入） [M]
- L1181 Yin Personal Memory Slice 1e（口头 Forget） [M]
- L1190 Privacy 说明 · 本地 AI 层 [W]

### SC-23 · Focus Circle、Quiet Together、灯火与请你坐在旁边

- 所属 Epic / 功能线：Community / Focus Circle
- 优先级：P2
- 测试面：Web /?product=1 可模拟点击（W 18 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 18 条

关键用户路径模拟点击断言：

1. 打开 Quiet Together / 灯火：在线与灯火显示，短句不被毛玻璃糊住。
2. Focus Circle：创建/加入、Presence、Was-Here-Today、Identity、Witness 留痕按条目可见；重复 Join 不涨人数。
3. My Circle 同伴痕迹列表可见。
4. 请你坐在旁边一次码入口可打开。依赖云端的计数在本地无后端时记录为受限。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L582 智能场 v0 同坐光晕 [W]
- L596 T66 心念流 / 隐迹星云 v0 [W]
- L782 圈子陪坐轮廓 [W]
- L796 灯火短句不被 Arrive 毛玻璃糊住 [W]
- L798 Help Close、在线人数、痕迹回复、灯笼、两张玻璃卡 [W]
- L817 请你坐在旁边（一次码） [W]
- L948 My Circle 同伴痕迹列表（24h） [W]
- L966 Safari My Circle 昵称 Saving 卡死 + 重复 Join 涨人数 [W]
- L968 Focus Circle 成员态轮询互踩（拷贝提示 / Start 卡死 / Leave 闪 / 人数 1↔2） [W]
- L1029 Focus Circle Witness Idle · 左下痕迹条玻璃换肤（二期） [W]
- L1030 Focus Circle Witness Leave · 玻璃换肤 + 选句点击修复 [W]
- L1051 Focus Circle Witness Leave a trace（Electron QA） [W]
- L1063 Focus Circle Identity（刀 2e · 认人层） [W]
- L1064 Focus Circle Was-Here-Today（刀 2d） [W]
- L1076 Focus Circle MVP（刀 2a） [W]
- L1077 Focus Circle Presence（刀 2b） [W]
- L1078 Quiet Together ∪ Global Lanterns MVP [W]
- L1082 Quiet Together · Breath / RitualFlow 计入同坐 [W]

### SC-24 · 阿寅动画、吹花欢迎、叠层占用、摸头与节日主题

- 所属 Epic / 功能线：Scene animation / Overlay
- 优先级：P2
- 测试面：Web /?product=1 可模拟点击（W 40 · M 1 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 41 条；ISSUE_LEDGER 关联行 60, 67

关键用户路径模拟点击断言：

1. 冷启动吹花欢迎完整播放，之后鹦鹉 1 秒叠化回 Idle，无硬切。
2. Idle 轻点阿寅摇耳摸头；静止时好奇动作；披毯/入睡与 Reflect 打开时不冲突。
3. 节日主题按日期或开关出现 wash 与文案。
4. 叠层卡片使用共享暖米玻璃，首卡队列不抢播。
5. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
6. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L428 其余 26 张叠层旧卡走共享暖米玻璃 [W]
- L693 A11.2 在场信号卡暖米玻璃 [W]
- L984 鹦鹉→Idle 可见叠化（CapCut 门闩） [W]
- L1005 D.2 Presence 纸感侧停 [W]
- L1011 节日主题 · Phase 4 万圣节放出（wash + 文案） [W]
- L1012 节日主题 · Phase 4 元旦与跨年放出（wash + 文案） [W]
- L1015 节日主题 · Phase 4 感恩节放出（US/CA · wash + 文案） [W]
- L1019 Label/Hint/Tip 第一批 · 三球 + 窄屏诉钮 + 音符残句 [W]
- L1022 冷启动目标卡后 Yin 消失（吹花日） [W]
- L1024 #727 合入后仍无吹花（临时日志取证，不改逻辑） [M]
- L1025 吹花占用与开播不同步（quota 拒播仍占 FLOWER） [W]
- L1074 冷启动吹花后鹦鹉须 1s CapCut，不得硬切插入 [W]
- L1129 叠层占用三问接 registry（摸头 / 进睡） [W]
- L1134 Idle 摸头：?/Privacy 须进 overlay busy [W]
- L1173 Overlay slot arbitration PR-2（接线 + C1–C3 busy + 首卡队列） [W]
- L1203 精灵占用仲裁层（睡 / 欢迎 / 付款回跳） [W]
- L1217 Reflect 开着不得 cloakSleep（收回 Expand B） [W]
- L1260 调试面板 · 全入库素材试播 [W]
- L1261 一次性情绪时长标准（ack / light） [W]
- L1262 14 套新抠图算法整批替换 [W]
- L1296 PointerInteraction · 静止好奇 curiousTilt [W]
- L1298 Idle 轻点阿寅 · 摇耳摸头 [W]
- L1314 earWiggleHeadTouch / 摇耳摸头（产品回 Idle） [W]
- L1315 候选陪伴手势 · 逐条试播 [W]
- L1318 starlight-cloak v5 + 经典 50/50 [W]
- L1319 cloak Expand A/B + 长离 2B [W]
- L1320 wakeUp 调试键删除 [W]
- L1398 场景动画 · Dispatcher Slice B（欢迎/深夜/好奇/舒展池） [W]
- L1404 smiling / blink-smile（欢迎与调试） [W]
- L1405 UI 叠层玻璃泡统一（Arrival 式半透明） [W]
- L1408 magic-book-reading / 开场魔法书 [W]
- L1412 haloBreathing / 光环呼吸奖励 [W]
- L1414 tPose / 显示 3D 垫底（调试） [W]
- L1439 conjure-flowers-blow-away / 变花吹散 Lab 入库 [W]
- L1440 变花鼓励 · Phase 2c 抛光 [W]
- L1441 变花鼓励 · Phase 2b 产品冷启动 [W]
- L1442 变花鼓励气泡 · Phase 2a Lab [W]
- L1444 场景 B · 鹦鹉稀有彩蛋（轻完成池） [W]
- L1456 轻完成池撤出 curiousTilt [W]
- L1505 3D Idle GLB 换装（无红边单色灰棉麻） [W]
- L1512 节日主题 · Phase 3 圣诞放出（wash + 文案 + 翻开关） [W]

### SC-25 · 增长礼物：Quiet Line、壁纸、Zen Cinema、Daily Wisdom 与个性化

- 所属 Epic / 功能线：Growth gifts / Personalization
- 优先级：P2
- 测试面：Web /?product=1 可模拟点击（W 18 · M 0 · E 0）
- 推荐视口：1440×900 · 390×844
- 覆盖：TEST_TRACKER 18 条

关键用户路径模拟点击断言：

1. ⋯ → Quiet Line 今日静语可打开，背景 dim，存图带品牌水印。
2. 壁纸可查看与保存；Zen Cinema 列表含策展影片；Daily Wisdom 每日一句可见。
3. 个性化同意项可开关。
4. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
5. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L583 T73 记住—响应第二刀 [W]
- L592 T73 记住—响应读层第一刀 [W]
- L677 Zen Cinema 策展列表 · 第二部 What is Zen [W]
- L678 Zen Cinema 第三部 · 百尺竿头 / Peak Performance [W]
- L1060 今日静语 Quiet Line · 背景 dim（Slice 1a） [W]
- L1061 阿寅静帧壁纸 · 背景 dim（Slice 1b） [W]
- L1085 Quiet Line 生产分叉验证（`DAILY_ZEN_QUOTE_1` · Worker only） [W]
- L1093 Quiet Line 句包 overlay（品味层 `/api/quiet-line`） [W]
- L1094 YPE V2 秘密变换（白名单 insight + algorithmVersion） [W]
- L1150 品牌水印 · Quiet Line Save image footer [W]
- L1163 Yin Personalization Engine L1 本地智能 [W]
- L1164 YPE L2 UI（第四条同意 + 本机 profile id） [W]
- L1165 YPE L2 Worker（ingest / 关即删 / Pack） [W]
- L1226 云端品味层 schemaVersion 1 可选接线 [W]
- L1377 阿寅壁纸免费赠送 [W]
- L1378 Zen Cinema / YouTube 菜单入口（增长①） [W]
- L1384 Quiet Line / 今日静语存图（增长③） [W]
- L1394 Daily Wisdom / Yin 每日一句（可插拔） [W]

### SC-26 · 文档、Brief、参数审计与宣传站登记行

- 所属 Epic / 功能线：Docs / Audit / Marketing site
- 优先级：P2
- 测试面：Web /?product=1 可模拟点击（W 17 · M 1 · E 0）
- 推荐视口：1440×900
- 覆盖：TEST_TRACKER 18 条

关键用户路径模拟点击断言：

1. 这些是文档/Brief/审计/宣传站登记行：先读条目测试步骤，确认是否有产品可见面。
2. 有可见面的（如宣传站页面）单独打开核对；纯文档行记录「非点击验收 · 文档核对」，不判产品失败。
3. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
4. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L418 说明信号方向锁 + 入口信号账本 Brief [W]
- L558 T87-C 宣传站产品名 Samatia + 域名预备 [W]
- L576 T74 预生成池 Brief [W]
- L577 T75 适应开 vs 不开一页纸 [W]
- L591 T73 记住—响应读层 Brief 点头 [W]
- L811 营销站 Hero 信任句 [W]
- L975 远程参数化候选 PO 拍板（#717 后） [W]
- L976 远程参数化 §6 本批收口（纯文档） [W]
- L991 全项目阻断式确认审计 + 决策权锁定 [W]
- L1017 Label / Hint / Tip 机制审计清单 [W]
- L1018 全项目远程参数化候选审计 [W]
- L1020 Lotus stair coefficients → GROWTH_METRICS_KV [W]
- L1021 Taste layer weights + Honesty 30 → KV (`TASTE_LAYER_KV`) [W]
- L1037 Growth metrics remote params pilot (`dailyScoreCapMinutes`) [W]
- L1057 宣传 / 营销站 Slice 1（短单页 · 见阿寅） [W]
- L1058 宣传 / 营销站 Slice 2（Slack 实验室 · 五空间旅程） [W]
- L1252 Cloudflare Workers API 骨架（cloud/ stub） [W]
- L1473 用户场景剧本 SCENARIO_TESTS（A–H + I–P + **Q–W** + **X–Z** + **AA–AK** + **AD–AJ**） [M]

### SC-27 · Electron 桌面壳：窗口、托盘、深链、更新、PiP 与桌面模型库

- 所属 Epic / 功能线：Desktop shell
- 优先级：P2
- 测试面：仅 Electron 桌面/原生能力（W 4 · M 2 · E 25）
- 推荐视口：1440×900（Electron 窗口）
- 覆盖：TEST_TRACKER 31 条

关键用户路径模拟点击断言：

1. 需 Electron desktop:dev 或安装包：窗口、托盘、⌘ 快捷键、深链协议、自动更新、PiP、右键菜单。
2. Web `/?product=1` 只能覆盖其中深链 Web Sit（526）、夜间降亮度（624）、宽屏次级面板（628）、Document PiP 原型（1264/1265）等 Web 可见项。
3. 其余标「需桌面验收」，本轮 Web 模拟点击不判通过或失败。
4. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
5. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L349 T117 SYSTEM-MAINT 密钥发布 + 收件箱置顶 [W]
- L402 T103 Shortcuts 仓库食谱 [E]
- L404 T101 全局开坐快捷键 [E]
- L484 本机有 Developer ID 时，试包用正式身份签，并核对硬化运行时后模型库仍能加载 [E]
- L490 打包后的真界面壳能否加载本机模型库 [E]
- L521 深链 Health 记入钮 [E]
- L525 深链 C 刀 Electron 协议分发 [E]
- L526 深链 Web Sit 接线（B 刀） [W]
- L564 T87-B 桌面安装包显示名 Samatia [E]
- L621 电脑版系统字体（T40） [E]
- L622 T43 适中陪伴窗 + 全屏静坐 [E]
- L623 T44 空格 / ⌘+E / 系统通知 [E]
- L624 T48 夜间略降亮度 [W]
- L627 T41 窗口置顶 + 倾诉贴边 [E]
- L628 T42 宽屏次级面板不盖脸 [W]
- L642 Mac 原生悬浮陪伴（托盘开关） [E]
- L967 Electron Confide 与探针共用 Focus Tiger GGUF 目录 [E]
- L983 Electron 开发壳复用已装好的 Gemma GGUF，不误开第二段下载 [E]
- L994 Electron 官网 DMG 自动更新器 MVP [E]
- L995 macOS ⌘+, 打开 Preferences（桌面） [E]
- L1095 Electron Support 结账回本壳（不把 Vite 当成功页） [E]
- L1184 Float Yin · Electron PiP 探针（藏钮/失败反馈） [E]
- L1186 Electron Idle 空白右键 → ⋯/抽屉同族菜单 [E]
- L1202 Electron preload CJS（桌面壳桥） [E]
- L1264 Idle Document PiP 陪伴浮窗（实验原型） [M]
- L1265 Immersive Presence / 全屏陪伴 + Document PiP 探针 [M]
- L1369 桌面端侧陪伴 · L0 机型探针 [E]
- L1370 桌面端侧陪伴 · L1 宽屏面板 [E]
- L1371 桌面端侧陪伴 · 低配内存说明 [E]
- L1518 Electron 步骤 A · 无托盘窗口（Mac 壳） [E]
- L1519 场景 AB · Electron 托盘收起 ≠ 走神 [E]

### SC-28 · 桌面语音：Voice Input、语音指令、系统朗读与引导语音

- 所属 Epic / 功能线：Desktop voice / TTS
- 优先级：P2
- 测试面：仅 Electron 桌面/原生能力（W 0 · M 0 · E 20）
- 推荐视口：1440×900（Electron 窗口）
- 覆盖：TEST_TRACKER 20 条

关键用户路径模拟点击断言：

1. 需 macOS Electron：语音输入 Speak to type、语音指令、系统朗读、引导语音。
2. Web 无产品麦与系统朗读入口：记录「需桌面验收」，可顺带确认 Web 上不出现麦克风入口。
3. 截图检查点：进入页面、每次点击后 0–1 秒、关闭/返回后各一张；对照覆盖清单逐条勾选。
4. 结论按四维写：bug / 体验 / UI 排版样式 / 是否可接受；Electron-only 条目单列「受限」，不算通过。

覆盖清单：

- L653 T10 Yin 语音指令入口 [E]
- L699 Voice Input · Confide Stop auto-sends (no extra Share / Enter) [E]
- L701 Voice Input · product lexicon (Yin not Ian) [E]
- L776 System TTS · restore default speech rate (Joelle / Otoya keep enhanced) [E]
- L777 Confide Electron 四门手测（2026-10-12） [E]
- L786 练习引导语音 + Just looking around 张望 [E]
- L801 语音播报卡改用暖米玻璃 [E]
- L840 语音朗读收口：新回复打断旧的、两个声源不再同时响、开关存不下会说出来 [E]
- L846 Voice command · say you’re done = Rise [E]
- L858 System TTS Slice 1 · global voice switch + focus end announcement (macOS Electro… [E]
- L860 Voice command · mic on duration picker title row [E]
- L861 Voice command · ask-duration chips (25 / 50 / Open-ended) [E]
- L862 Voice Input · listening bars follow the real microphone [E]
- L863 Voice command · 隐藏撤销条不得挡住旁边的点击 [E]
- L873 Confide TTS V1 · reply speaks on text (Joelle / Otoya enhanced · macOS Electron … [E]
- L876 Voice Input · empty Speak to type shows capture diagnostics [E]
- L877 Voice Input · on-device STT run loop (Speak to type empty despite audio) [E]
- L878 Voice Input · prefix shrink still shows truncation hint [E]
- L879 Voice Input · Speak again dedupe + clear field + layout [E]
- L886 Voice Input Slice 2 · Arrival typed intent + Reflection Q1–Q3 (macOS Electron wi… [E]

## 4. 前 5 个 P0 优先批次（Web /?product=1 模拟点击首轮）

| 顺序 | 批次 | 场景 | 条数 | 视口 |
|---:|---|---|---:|---|
| 1 | SC-01 | 首次打开产品壳、冷启动首屏与首页入口 | 21 | 1440×900 · 390×844 |
| 2 | SC-02 | 首页 v2 左右栏、顶栏与 Where you are | 14 | 1440×900 · 768×1024 · 390×844 |
| 3 | SC-03 | Arrival 抵达、今日方向四选卡与 Companion 三选一 | 17 | 1440×900 · 390×844 |
| 4 | SC-04 | 同坐 Focus：时长 chip、HUD、暂停加时、开放式与 Rise | 22 | 1440×900 · 390×844 |
| 5 | SC-09 | 宽屏 ⋯ 菜单、扇形、设置壳、Preferences、Sign in 与语言切换 | 40 | 1440×900 · 768×1024 · 390×844 |

SC-20（倾诉安全）同为 P0，但多数条目需 Electron 宽屏，且涉及危机语句，建议放在首轮之后，由桌面验收配合 Web 可测部分一起做。

## 5. 还剩什么

- 本方案未执行任何模拟点击，未改任何待测状态。
- ISSUE_LEDGER「待我点」实测为 0 条，近似 2 条，待 Grokie 确认口径。
- 功能清单实测 661 行含标记（表格条目 660 行）、653 条为待测条目，与派单「670」不同，按实测写。
