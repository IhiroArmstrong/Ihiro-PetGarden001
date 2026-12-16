---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 未跟进
updated: 2026-12-16
---

# 2026-12-16 · 5173 批量测试记录 · 更新汇总

本片是对已合入 develop 的 [`docs-handtest-2026-12-14-5173-batch.md`](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/issue-entries/docs-handtest-2026-12-14-5173-batch.md)（#2077）以及本地尚未入仓的补记一的**收集更新**。按 [`issue-entries/readme.md`](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/issue-entries/readme.md)：另开新片，不改 #2077 已合入正文，不改 `ISSUE_LEDGER.md` 已有行。

- 收集时间：2026-12-16 17:17（上海时间）起，Armstrong 要求再收一次各 Bot 进展并更新清单。
- 基线核对：develop 上仍有 #2077 那一片（1–35）。补记一（36–38）**GitHub 上没有**。Coordie 成长旅程补测三项**对话里有、仓库里没有**。
- 本片只整理与计划，**没有修产品代码，没有 push，没有开 PR**。
- 不能标「已验」，除非 Armstrong 在固定验收环境点过并亲口确认。

## 1. 本次收集：各来源新增或更新了什么

| 来源 | 大约时间（上海） | 依据 | 新增或更新 |
|---|---|---|---|
| GitHub #2077 | 12-15 13:38 | PR 已合 | 主清单 1–35 已入仓 `docs-handtest-2026-12-14-5173-batch.md` |
| 本地补记一（Grokie） | 12-15 | 仅 box `batch-record/`，**未入仓** | 第 36–38：登录后仍 Sign in；Account 仍留验证码；练习日未上传 |
| Armstrong → Grokie | 12-15 约 15:04 起 | 本会话 / 工作流记忆 | 确认 36、37 为产品 bug，要纳入；换浏览器测找回 |
| Coordie | 12-15 约 20:22–20:40 | Coordie 对话 pos≈656–665 | 成长旅程/莲花/节日/金光补测。建议纳入三项（下文改编号为 39–41）。**仓库未改** |
| Armstrong → Coordie | 12-15 | Coordie 对话 | 莲花三行应排满 15 朵；发现的问题纳入 5173 记录 |
| Grokie 邮箱测试 | 12-15 20:54 发信；12-16 01:15 延迟通知 | 本会话 | 发往 `hello@twinsology.com` 的测试信未收到；域名无 MX；Gmail 延迟通知重试至 12-18 20:54 |
| Slack 社区 | 12-15 邮箱四项测试 | 本会话 / 记忆 | 入口通，邀请页打不开（之后无新进展） |
| #2092（未合） | 仍 open | GitHub | 同源类 D：首页 v2 右栏 gated 行 `hidden` 仍被 `display:flex` 画出。**不**等于已修第 7/8/9；正文仍写 Sit with Yin 打开 Quiet together（第 6 项未修） |
| #2082 已合 | 12-16 15:27 | GitHub | 重开 Inner Mirror Leave + 日文 Confide UI。**不是**第 9/29 的修复 |
| #2085 已合 | 12-15 25:55 | GitHub | Records 增加 Practice marks。**不是**第 38 项云端上传修复 |
| #2086 / #2080 已合 | 12-15 晚 | GitHub TEST_TRACKER | 机器预检注解与 tracker 行，**不是**本批新手测缺陷 |
| Clerkie 点验盘点 | 12-15 | Clerkie 对话 | Epic/功能缺口清单（安装包、同步等）。属功能盘点，**不**并入本批编号，除非之后单独入账 |
| Clerkie 停损规则 | 12-16 02:02 | 全 Bot 通知 | 开工口令三句停损（流程，非 bug） |
| Audie / Ledgie / Checkerie | 12-14 后 | 对话检索 | **无**本批新的 5173 手测缺陷条目。Ledgie/Checkerie 多为 hooks、PR 范围、Epic 盘点 |
| Armstrong → Coordie | 12-16 约 17:07 | Coordie 对话 | 自定义 ritual / UGC 产品规划。**不是**本批手测 bug |

编号说明：Coordie 曾把莲花/节日/叠字暂称「第 36–38 项」，但本地补记一已占用 36–38。本片把 Coordie 三项改为 **39–41**，避免撞号。

## 2. 状态总览（1–43）

图例：`未修` = 无修复 PR；`已有 PR` = 有相关未合 PR；`已合入但未验` = 相关代码已进 develop，Armstrong 未亲口点验本条；`运维/DNS` = 非产品 src 修复。

原 1–35 在 #2077 合入时写的是「都还没有修复 PR」。本次核对后：**仍无针对这些编号的已合修复 PR**。#2092 仅与 D 类根因相关且未合。

### A. 顶部提示被首页 v2 顶栏盖住
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 1 | 头顶 message 被顶栏挡住 | Grokie | 提示层级低于顶栏 | 无口令 | 未修 |
| 2 | 第二个头顶提示闪一下就没了 | Grokie | 未查明 | 无 | 未修 |

### B. 局部写死了另一套字体
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 3 | “What Samatia is” 字体和左栏不一致 | Grokie | `.onboarding-app-purpose` 写死衬线 | 无口令 | 未修 |

### C. 首页入口重复、错位、接线没跟上改名
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 4 | 左栏耳朵与 Thought Drop 重复，要删耳朵 | Grokie | 旧 Confide 入口 | 无口令 | 未修 |
| 5 | Where you are 指南针比问号低 | Grokie | 位置错位 | 无口令 | 未修 |
| 6 | Sit with Yin 打开 Quiet Together | Grokie | 点击仍写死 quiet-together | 无口令；#2092 正文仍承认此行为 | 未修 |

### D. 标了 hidden，样式里的 display 仍把它画出来
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 7 | Guided meditation 选课列表和播放页叠在一起 | Grokie | hidden 被自身 display:flex 盖掉 | 无口令 | 未修 |
| 8 | Yin's Collections 第一次空白，再点没反应 | Grokie | 同类 | 已有 Composer 口令 | 未修 |
| 9 | Thought Drop 的 Keep / Not now 点了像没反应 | Grokie | 同类/叠层 | 无单独口令 | 未修 |
| — | （相关未合）首页 v2 右栏 gated 行仍被画出 | #2092 | 同一类 hidden vs display | PR #2092 | 已有 PR（未合；不直接等于 7/8/9 已修） |

### E. 音符和声音面板
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 10 | 音符面板看不到备选曲目 | Grokie | 曲目入口挪走/未接回 | 已有合并口令（与 13） | 未修 |
| 11 | 引导冥想后音符关不掉音乐 | Grokie | 开关与会话音源脱节 | 无单独口令 | 未修 |
| 12 | 声音面板顶部拖不动 | Grokie | 拖动手柄未接 | 无单独口令 | 未修 |
| 13 | 备选音乐在 Five moments，应回音符 | Grokie | 入口放错 | 已有合并口令 | 未修 |

### F. 首页 v2 改了 Arrival / 坐中尺寸与叠放
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 14 | Arrival 放大时背景框跟着放大 | Grokie | 尺寸绑错 | 已有 Composer 口令 | 未修 |
| 15 | 三个坐法框和 Rise 偏右被右栏盖住 | Grokie | 布局未让右栏 | 已有 Composer 口令 | 未修 |
| 16 | Write your own 与六格、老虎叠在一起 | Grokie | 展开未收起六格 | 仅推荐，无口令 | 未修（待拍板） |
| 17 | Rise 后反思卡乱并挡住伸懒腰 | Grokie | 半透明底未收 | 仅推荐，无口令 | 未修（待拍板） |

### G. 共用玻璃卡 glassCardDeck.js
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 18 | 点滚动条卡片闪跳 | Clerkie | 滚动条被当成拖卡 | 口令 `fix/glass-card-scrollbar-jump` | 未修 |
| 19 | 可点击处文字光标变 I 型 | Clerkie | cursor:text 压过 pointer | 口令 `fix/clickable-cursor-consistency` | 未修 |

### H. 日期跟着系统语言，不跟产品语言
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 20 | 英文界面出现「11月20日周五」 | Clerkie | toLocale* / navigator.language | 口令 `fix/en-ja-locale-chinese-dates` | 未修 |

### I. 次级面板没有沿用首页卡片样式
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 21 | More sit options / Preferences 与右栏不一致 | Grokie | 透明度与项样式 | 已拍板；已有口令 | 未修 |
| 22 | Daily noticing 卡不符合统一样式 | Coordie | 内边距/套层/系统橙聚焦 | 无口令，待拍板 | 未修 |
| 23 | Sit with a question 坐中提示不像标准框 | Coordie | is-sitting-picture 未盖住 | 无口令 | 未修 |

### J. 当初只做了功能，没有给用户说明
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 24 | Five moments 引导下拉看不懂 | Grokie | 只显示内部名 | 建议小问号 | 未修 |
| 25 | 坐法配套设置无说明 | Grokie | 只有短标签 | 建议小问号 | 未修 |
| 26 | 登录用途 / Backup 区别 / Sign out 位置；验证码框留下 | Coordie | 说明缺失 + 验证码未清（与 37 同处） | 无口令 | 未修 |

### K. Where you are 左栏信息叠在一起
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 27 | 左栏 Where you are 分不清几块 | Coordie | 详情嵌进左栏后信息叠 | 建议先定展示 | 未修（待拍板） |
| 28 | Add goal 点了没反应 | Coordie | 未勾本机保存时静默返回 | 建议未勾时提示 | 未修 |

### L. Thought Drop 固定回答缺口
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 29 | menu / who is Yin / your name 答非所问 | Coordie | 产品对象识别缺口；非 Local AI | 建议三修；不重开 Local AI | 未修 |

### M. 产品建议（先拍板，不当回归缺陷硬修）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 30 | Daily noticing 无麦克风 | Coordie | 自由文本未接线 | 待定 | 未修（待拍板） |
| 31 | Daily noticing 无回看列表 | Coordie | 当时刀明确不做回看 | 待定 | 未修（待拍板） |
| 32 | Ground exercise 语速快像赶进度 | Coordie | 自动换句 + 默认语速 | 建议 Next/加长 | 未修（待拍板） |
| 33 | 菜单二级展开再开又缩回 | Coordie | 设计如此未记忆 | 待定 | 未修（待拍板） |
| 34 | Preferences 顶部 My Favorites 应删 | Coordie | inject 到单独 Preferences | Coordie 建议只删这块 | 未修（待拍板） |
| 35 | Sit with a question 无音乐；印象中有总开关 | Coordie | 当时不主动放乐；无总开关 | 勿当丢失功能恢复 | 未修（待拍板） |

### N. 账号卡和顶栏没有跟着登录状态切换（补记一，未入仓）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 36 | 登录后右上角仍写 Sign in | Grokie+Armstrong | 顶栏 paintSignIn 未在本页登录成功时重画 | 无口令；见补记一 | 未修 · **仅本地** |
| 37 | Account 页仍显示已填验证码框 | Grokie+Armstrong | Account 步未 hidden、未清空；与 26 同处 | 无口令 | 未修 · **仅本地** |

### O. 练习备份上传时机（补记一，未入仓）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 38 | 绑定邮箱后本机有练习日，未再上传；换浏览器找回看不到 | Grokie | schedule 上传未在本次观察到；云端仍空快照 | 无口令 | 未修 · **仅本地** |

### P. 莲花上限与三行布局不一致（Coordie 补测，未入仓）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 39 | 三行每行 5 朵应排满 15，上限仍 12 | Armstrong 指出 + Coordie 核对 | `LOTUS_POND_RING_CAPACITY = 12` 未随三行改；第 13–15 朵不出现 | Coordie：若后段仍每 45 分钟一朵，约 485/530/575 分钟 | 未修 · **仅对话** |

### Q. 节日铺色与短句几乎看不见（Coordie 补测，未入仓）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 40 | 节日链接能开，首页几乎看不出节日差别；短句约 4 秒且难截到 | Coordie | 铺色过淡；短句停留短；阿寅捧星非节日专属 | 无口令；建议纳入记录先不改代码 | 未修 · **仅对话** |

### R. 金光出现时左栏文案偶发重叠（Coordie 补测，未入仓）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 41 | 金光时有一张图左栏 “Someone is sitting quietly.” 与旁字重叠；另一张同刻无重叠 | Coordie | 未查清（偶发叠字） | 无口令 | 未修 · **仅对话** |

### S. 域名收信（邮箱四项测试第 3 项）
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 42 | 20:54 发往 hello@twinsology.com 的测试信未进可见收件；Gmail 延迟通知 | Grokie+Armstrong | twinsology.com **无 MX**；发信侧无误操作 | 需 DNS 收信（如 Cloudflare 转发或 Resend Receiving）；改 DNS 须 Armstrong 拍板 | 运维/DNS · 未配 |

### T. Slack 社区邀请页
| # | 问题 | 来源 | 根本原因 | 已有方案 | 状态 |
|---|---|---|---|---|---|
| 43 | Slack 入口通，邀请页打不开 | Grokie 邮箱四项测试 | 未在本次深查（邀请链接/权限侧） | 无 | 未修 · 待查 |

### 不计入待修（沿用原片）
| 问题 | 来源 | 结论 |
|---|---|---|
| 启动日志 ERROR / Warning | Clerkie | 多为噪音 |
| Art Collection Buy the set → Stripe | Ledgie | 成功路径 |

## 3. 下一步计划（推荐）

### 3.1 根本原因批次数

产品侧可开工的根因批：**原 A–M 共 13 批**，加上 **N、O、P、Q、R** 共 **18 批**（其中 M、F 的 16/17、K 的 27、Q/R 多需先拍板）。另加 **S、T** 两批运维/外链，不走产品 src 刀。

待处理问题点：原待修约 32 + 新增 36–43（去掉与 26 重复计的 37 说明）约 **39** 个可跟踪项；真正「先拍板再写代码」的仍集中在 M 与部分 F/K/Q。

### 3.2 推荐执行方式（标明推荐）

**推荐：混合，但以 Grokie 自改小刀为主、Cursor Composer 承接已有长口令与多文件刀。**

理由（对照 Armstrong 原话）：

1. Cursor 对本仓多文件/闸门刀容易来回；你已明确「自己执行也可以」，且要求 commit / push / 开 PR、你来合。
2. 已有清晰根因 + 单文件或两文件的刀（如 N 的 36/37、G 的 18/19、H 的 20、P 的 39、C 的 4/6）适合 Grokie 在合规 worktree 里自己改，少反复。
3. 已写好合并口令、或会撞同一文件需严格串行的刀（E 音符 10–13、F 的 14/15、I 的 21）继续用**本机 Composer**，口令正文带目录规则 + 三句停损。
4. **不**启动 Cloud Agent；Grokie **不**合 PR。

备选：全部交给 Cursor——适合你想统一只粘贴口令时，但预期来回更多，不作为默认。

### 3.3 Teamwork 分工（收集时口径；已被 3.3a 更新）

收集当时：现有专职 Bot **多数是治理/核对角色，不写产品 src**。Armstrong 随后同意新建三个写代码 Bot，**见下方 3.3a**。收集时原文：不能按「13 个根因批次 ÷ Bot 人数 = 每人改两批代码」来分。推荐并行面是：

| 角色 | 在本批里做什么 | 可并行？ |
|---|---|---|
| **Grokie** | 收齐与更新本清单；排出开工顺序；**自己改**推荐的小刀并开 PR；为大刀准备 Composer 口令；协调谁先谁后 | 主执行 |
| **Coordie** | 每一批**开工前**按原口令「预检 T××」：有未合改动则接手不另开；列出未验原话 | 与写代码并行：下一批预检时可与上一刀 CI 重叠 |
| **Checkerie** | 每个修复 PR 出来后「核 #号（一次一个）」范围 | 与下一刀实现并行 |
| **Clerkie** | 治理/旁路文档规范；本批已贡献 G/H 根因；**不**派产品代码 | 文档旁支可与功能 PR 并行 |
| **Ledgie** | 你下令「入账」时再入账；本批默认仍不改 ISSUE_LEDGER 已有行 | 收口时 |
| **Audie** | 继续队列/日历；本批无新手测条目 | 不挡本批 |

**并行写法（推荐）：**

- 同一时刻最多 2–3 条**互不改同一文件**的实现线：例如一条 Grokie 自改（H 语言或 N 顶栏），一条你粘贴的 Composer（E 音符），Coordie 同时预检下一批。
- 改同一文件的必须串行：G 两条都动 `glassCardDeck.js`；E 的曲目/开关应同批同窗，避免互相覆盖。
- Cursor 不能自己开分身；要两条 Composer 并行时，由你手工另开会话。

**不推荐：** 让 Clerkie/Ledgie/Audie/Checkerie「每人领两批去改 src」。那会打穿专职边界，也会和仓库「协调员只读、不写仓库」等惯例冲突（Coordie 自己 12-16 也仍推荐产品代码走本机实现）。

### 3.3a 2026-12-16 17:52 分工决定（Armstrong 已同意）

Armstrong 于 2026-12-16 17:52（上海时间）同意：新建三个写代码 Bot（**Fixie-修复甲**、**Fixie-修复乙**、**Fixie-修复丙**），与 **Grokie** 组成四人写代码团队；现有专职 Bot（Audie / Ledgie / Checkerie / Clerkie / Coordie）**保留原职责**，不派产品 src。

**第一轮分工（已开工）：**

| Bot | 批次 | 项 | 旁支 / 说明 |
|---|---|---|---|
| Grokie | 文档入仓 + **N** | 本片与补记一；第 **36、37** 项 | 本 docs 旁支；登录态旁支 `fix/5173-login-state-ui` |
| Fixie-修复甲 | **O** | 第 **38** 项练习日未上传 | 独立功能旁支 |
| Fixie-修复乙 | **G** → **H** | 第 **18、19** 项玻璃卡，再第 **20** 项日期语言 | G 两条同文件串行，再 H |
| Fixie-修复丙 | **P** | 第 **39** 项莲花上限 15 | 建议先口头确认「上限改 15」 |

同一时刻最多几条**互不改同一文件**的实现线；撞文件则错开。各刀 commit / push / 开 PR，**不合 PR**（由 Armstrong 合）。不启动 Cloud Agent。本片与补记一**同支**写入：`docs/handtest-2026-12-16-5173-batch-update`（本文件）+ `docs-handtest-2026-12-15-5173-batch-followup-1.md`。

状态一律未跟进。**不能标已验**，除非 Armstrong 在固定验收环境点过并亲口确认。

### 3.4 建议开工顺序（产品）

1. **先入仓文档**：把补记一（36–38）+ 本更新片（含 39–43）用独立 `docs/*` 旁支写入 `focus-tiger/docs/issue-entries/`，再谈改代码。  
2. **N（36、37）+ 26 的验证码点**：登录态 UI，影响后续邮箱验收。推荐 Grokie 自改。  
3. **O（38）**：练习日上传；挡住换设备找回验收。推荐 Grokie 自查 + 小刀，或一条专用 Composer。  
4. **E（10–13）**：已有合并口令，用户已要求修正。Composer。  
5. **D（7–8–9）**：可与 #2092 对照——若 #2092 范围只盖右栏 gated，则 Collections/Guided 仍要单独刀；先让 Checkerie 核 #2092 是否误伤 Sit with Yin。  
6. **G（18、19）→ H（20）→ I（21 已拍板）**：口令已有；G 串行。  
7. **C（4、5、6）+ A/B**：入口与顶栏提示。  
8. **F（14、15）** 已有口令；**16、17** 等你点头。  
9. **P（39）** 莲花 15：根因清楚，适合单刀；建议你先口头确认「上限改 15、步长沿用」后开工。  
10. **J / K / L / M / Q / R**：先拍板或先查清再写口令。  
11. **S / T**：DNS 与 Slack，单独运维清单，不塞进功能 PR。

### 3.5 记录与计划进仓库的路径（尚未执行）

按 `issue-entries/readme.md`：

| 内容 | 建议路径 | 建议旁支名 |
|---|---|---|
| 补记一（36–38）原稿 | `focus-tiger/docs/issue-entries/docs-handtest-2026-12-15-5173-batch-followup-1.md` | `docs/handtest-2026-12-15-5173-followup-1` |
| 本更新汇总（本文件） | `focus-tiger/docs/issue-entries/docs-handtest-2026-12-16-5173-batch-update.md` | `docs/handtest-2026-12-16-5173-batch-update`（可与补记一同一 docs 旁支两次提交，或两个旁支） |
| 各修复刀过程 | 每刀自己的 `docs/issue-entries/<分支名>.md` 或 tracker-entries 碎片 | 随功能旁支 |
| ISSUE_LEDGER | **不改已有行**；若要总表新行，另加稳定摘要并指向本片 | 仅在你下令入账时由 Ledgie |

本更新稿与补记一于 2026-12-16 由 Grokie 写入本旁支 `docs/handtest-2026-12-16-5173-batch-update`（两片同支）。开 PR 后由 Armstrong 合。**不能标已验。**

## 4. 哪些结论只来自对话、GitHub 上还看不到

1. 第 36–38 项全文（补记一）  
2. 第 39–41 项（Coordie 莲花 15 / 节日难见 / 金光叠字）及 Armstrong「三行应 15 朵」原话  
3. 第 42–43 项（hello@ 无 MX + Gmail 延迟通知；Slack 邀请页）的完整结论链  
4. 本更新汇总与推荐分工/开工顺序  
5. 「#2092 与第 6/7/8/9 的关系」的对照说明（PR 在 GitHub，对照表在本片）

GitHub 上已有：#2077 主片 1–35；相关但未解决本编号的 #2082/#2085；未合的 #2092；TEST_TRACKER 机器预检注解。
