---
本项目文档已拆分为以下结构，请在需要时查阅对应文件：
- 产品定位(品牌使命与长期方向): /docs/PRODUCT_POSITIONING.md
- 文化探索方向锁(From App to Culture；App 社交塑造 Slack；废除证据门): /docs/FROM_APP_TO_CULTURE.md
- 陪伴成长意义层(Yin Evolution；关系叙事；不改分数公式): /docs/YIN_EVOLUTION.md
- 成长旅程方向锁(首页短轨迹 + 阶段下限；无运行时): /docs/GROWTH_JOURNEY.md
- 成长旅程实现说明(阶段门槛与首页短轨迹已落地；详情本刀): /docs/GROWTH_JOURNEY_IMPLEMENTATION.md
- 项目原则(硬性红线): /docs/PRINCIPLES.md
- 架构设计(模块职责边界): /docs/ARCHITECTURE.md
- 产品设计(角色设定与状态语义): /docs/DESIGN.md
- 协作流程(Task Brief规范): /docs/PROCESS.md（完整协作约定另见 /docs/COLLAB.md）
- 本文件仅包含任务序列与验收标准
---

# 坐禅小老虎 · 开发任务清单
# Focus Tiger · TASKS.md
# 版本：5.0 · 重大产品转向：单指标(专注心流) + 单一正念伙伴(小老虎) + 3D技术路线

> 产品定位、设计规范、架构说明已迁至 PRODUCT_POSITIONING.md / DESIGN.md / ARCHITECTURE.md / PRINCIPLES.md，本文档仅保留任务序列。

---

## ✅ 已完成

- [x] 早期原型：life_pet_garden.html（六节点+手动打卡，v1.0思路，已废弃）
- [x] 早期原型：zen_pet_demo.html（三节点+SVG宠物+离家出走信，v4.0前身，已废弃）
- [x] 盆景+小猫「月见」完整设计（v3.0-v4.1，含喂养/奇遇/商业化/社交四模块设计）
      —— 该版本设计文档保留归档，部分文案基调仍可复用，但核心机制已废弃
- [x] 小猫SVG美术资产迭代（cat_mascot_macaron.svg，共4轮修改）—— 随小猫角色废弃一并归档
- [x] 【v5.0】重大产品转向决策：砍睡眠/运动指标，砍盆景世界观，
      改为单指标(专注心流)+单角色(坐禅小老虎)+3D技术路线
- [x] 【v5.0】项目目录结构初稿评审（focus-tiger/项目骨架，已指出职责重叠/
      提前建network占位/缺渲染管理层三个问题，待v5.0设计定稿后重新细化）
- [x] 【v5.1】性能原则调整：从"优先保性能"改为"设底线，底线内放心追求视觉
      效果"，新增首屏Poster过渡策略；目录结构补充 docs/ / art-reference/ /
      public/ 三个根目录，GLB与贴图统一走public/而非src/assets的import方式
- [x] 【2D主线】SessionComplete 轻量完成反馈：28 帧 `session-complete`
      温和摆尾序列；同日后续达标触发，每日首次由 Celebrating 替代且不叠加；
      播完回归 idle-breathing，金光复用 Rim Light / FocusVisualizer

---

## 🔄 分阶段开发路线图

> 开发纪律见 PROCESS.md / PRINCIPLES.md 原则一：一次只做一个任务，禁止跨阶段并行。

---

## 📍 Phase 0：MVP核心循环（必须全部完成才可进入下一阶段）

[需遵守 PRINCIPLES.md 性能红线 / ARCHITECTURE.md 技术路线与目录结构]

### 任务一：3D场景基础搭建 ⭐️ 最高优先级
```
目标：Renderer + Scene 跑通，能看到静态的老虎(自然原色休憩态)坐在莲花台上

验收标准(含性能红线，这是3D路线新增的验收维度)：
  - 移动端首次加载时间 < 3秒(4G网络实测)
  - GLB+贴图总体积 < 3MB
  - 无交互，纯静态展示，用于先确认美术方向是否成立
```
（性能红线详见 PRINCIPLES.md；目录与模块边界详见 ARCHITECTURE.md）

### 任务二：金色专注视觉反馈 Shader 与 FocusSession 计时器
> **注记（2026-07-15）**：本任务当年按"自然原色→金色材质渐变"实现并已验收；该视觉方案后被新原则取代——角色本体固有色恒定，金色改由光环/环境光反射表达（见 DESIGN.md「视觉状态」）。3D 侧重构并入未来「奖励柜」任务。
```
目标：手动点击"开始专注"，金色专注视觉反馈随时间渐强，25分钟后触发CELEBRATE

不做：里程碑系统、唤醒仪式、任何数据持久化(这些是后续任务)
```
（视觉状态语义详见 DESIGN.md「视觉状态：金色环境光/光环渐变的核心表达」）

### 任务三：StateManager 状态机 + MoodController 动作联动
```
目标：IDLE/FOCUSING/BREAK/CELEBRATE四态之间正确流转，
      老虎播放对应动作(坐禅/欢呼)，不能出现状态与动画不同步的情况
```
（状态机与 MoodController 边界详见 ARCHITECTURE.md 单向数据流）

### 任务四：localStorage 数据持久化
```
存储内容：
  - 累计专注时长
  - 连续专注天数
  - 老虎的名字
  - 当日已完成会话记录 / 最近完成时间戳
    （用于判断自然日是否仍处于 DORMANT；含 Honesty Check-in 等价完成）

每日重置：无需重置累计指标本身(专注是累计型)；
         每个自然日开始时按「当日是否已有完成记录」重新判定 DORMANT
```
（Milestone 计算规则详见 DESIGN.md「Milestone：里程碑与成就」；
 DORMANT / Honesty Check-in 详见 DESIGN.md「DORMANT 唤醒仪式」）

### 任务五：沉睡态(DORMANT) + Honesty Check-in 唤醒仪式（✅ 2D 主链路已实现；Rim Light 正式路径待替换占位）
```
目标：当日自然日尚无任何已完成会话 → DORMANT（打瞌睡）；
     用户可忽略或点击「Quiet time elsewhere can live here too.」补登 10/20/30+ 分钟；
     10s 呼吸引导后 dormantWake（16 帧睡醒过渡 + 既有 FocusVisualizer），并按所选时长等同一次已完成会话。

已落地：DailyCompletionStore、HonestyCheckInController/UI、dormantWake 情绪键、
       getLocalDateKey → utils/localDate.js、未达标 End Focus 安静回 DORMANT；
       DORMANT 视觉 `sleeping` 8 帧 forward 循环；
       `dormant-wake` 16 帧一次性正放，前后 180ms cross-fade，播完回归 idle-breathing。
待替换：Rim Light 正式光效（当前 setFocusLevel 占位）。
```
（定稿详见 DESIGN.md「DORMANT 唤醒仪式」/ PRINCIPLES.md「诚实机制」/ EMOTION_BIBLE dormantWake）

### 任务六：PWA配置（Add to Home Screen 基础 · 2026-08-07 立项）
```
范围（已拍板）：Web App Manifest + 最小 network-only Service Worker；
  让用户「添加到主屏幕」/ 安装，并为日后推送打地基。
  不做：推送订阅/发送、复杂离线优先、Capacitor / 原生壳。

manifest.webmanifest：
  name / short_name: "Focus Tiger"（不带中文）
  theme_color / background_color: #e8e6e1
  display: standalone
  start_url: /?source=pwa
  icons: pwa-192 / pwa-512 / pwa-maskable-512 + apple-touch-icon（已入库；见 public/icons/pwa-icons.md）

service worker（方案 A）：几乎不缓存——fetch 一律走网络，不写 Cache Storage；
  不预缓存 sprites / 音频 / 3D。发版后旧内容卡死风险近零。
  生产构建才注册；dev 不注册（避免打坏 Vite HMR）。

状态（2026-08-08）：骨架 + 品牌图标已合入 `develop`（#180）；**安装体验 / SW 发版抽查延后到 PR #2→`main` + 稳定版后再办**（勿现在邀测；勿自行标已通过）。`feature/pwa-basics` worktree 已拆。
```
> **2026-07-30 口径（2026-08-16 修订 · 2026-08-17 脚手架 · 2026-08-18 步骤 B）**：本项**不是**「本地电脑版 APP」的终局。电脑版 Mac DMG 壳已拍板 **Electron**（#326）；脚手架规格 `task-electron-desktop-scaffold.md`（收费 DMG 必须有托盘）。**步骤 A 窗口代码已提交**；**步骤 B 托盘 + SB-18 已接线**（待 Mac 场景 AB）。PWA 继续只服务浏览器安装。**v1.0.0 纯本地 / v1.1 云端**仍有效：核心路径不依赖联网；service worker 只能增强，不得变成「无网不可用」。  
> **2026-08-07**：可选 PWA 基础层已立项；旧「离线缓存 3D」口径作废，以本任务块与 PRD 为准。  
> **2026-08-12**：相关但**独立**的「Web 轻量版本更新提示」（仅有新版本时出现 → 点一下刷新）已拍板；**不**扩大本任务为推送/补丁包。见 `PROCESS.md` + Brief `task-web-soft-update-prompt.md`。

---

## 📍 Phase 1：留存优化期（Phase 0全部验收通过后启动）

### 任务七：里程碑视觉化
```
连续天数/累计时长达标时的专属庆祝效果(比普通CELEBRATE更隆重)
具体视觉呈现留到本阶段设计，Phase 0只需正确记录数字
```
（里程碑规则详见 DESIGN.md；Phase 0 范围边界见该节「Phase 0范围声明」）

### 任务八：金光时刻截图分享
```
一键生成当前老虎状态的分享图，文案基调待定(需先确认产品调性文案)
```

### 任务九：高频曝光策略
```
Layer 1：手机锁屏小组件 —— 内容为老虎当前状态(自然休憩/金色庆祝)
Layer 2：推送通知 —— 语气克制，不制造焦虑，"它在等你"式陪伴语言，
         不做"你又没做到"式提醒
```
（需遵守 PRINCIPLES.md 不制造焦虑原则）

### 任务十：Session Intention / Arrival Practice（✅ v2 MVP）
```
Arrive 在 Sit 之后、计时之前的 Arrival Practice（见 ARRIVE_MOMENT_DESIGN.md v2 / CORE_LOOP.md）：

已实现：
  - 欢迎 beat（blink-smile + 文字气泡）→ Notice 6 图标（点选 → `presence-signals.v1`）→ ~5s 呼吸（无倒计时）
    → Choose 6 图标 + 次要打字 → Companion Mode 三选一 → 再点 Sit 开始计时
  - 全程 Skip + Skip — begin；Sit 二次点击可整体跳过仪式
  - Choose → focus-tiger.intentions.v1（source: icon|typed）；Notice → presence-signals.v1（arrival_notice）
  - Reflection 按来源回显（达标与未达标均回显）；Notice 不回显

明确不做：待办化、**诊断式**情绪分析、强制不可跳过流程、角色语音
```
（叙事层级见 PRODUCT_MOMENTS.md / CORE_LOOP.md）

### 任务十一：Tiger Reflection Moment（结束反思，✅ 已实现·MVP）
```
会话结束后可选的三问轻量反思（逐题淡入、每题独立可跳、Esc 整体划过），
非表单/非日报：无提交、无必填、无进度数字；仅非空答案本地保存最近 5 条。
正常完成在庆祝完整播放后留白淡入；主动结束不播完成反馈直接淡入。
问题三用"下次"而非"明天"（避免每日义务暗示）。
详细规范见 DESIGN.md「Tiger Reflection Moment」。
```

### 排队 · Five Moments 用户可感表面（2026-08-09 拍板）

> 叙事：`PRODUCT_MOMENTS.md` §5.6。父决策：`task-briefs/task-five-moments-surface-plan.md`。  
> **一次只做一个**；顺序强制如下。

| 序 | 代号 | 内容 | Brief | 状态 |
|---|---|---|---|---|
| **1** | B | Compass（⋯ + 可跳过首卡 +「?」可开指南） | `task-five-moments-compass-b.md` | **已合**（#201） |
| **2** | A′ | Moment Whisper（每键一生一次）+「?」桥接 | `task-five-moments-whisper-a.md` | **已合**（#203） |
| **3** | D′ | Journey Log（本地 · Tea Log 模式；非 HealthKit） | `task-journey-log-d.md` | **已合**（#205） |

不做：常驻 5-Dot 顶栏、教导 Banner、HealthKit 写入冒充。

---

## 📍 可靠性 · 练习记忆云端备份（2026-08-12 · #272 已合）

> 政策 #266；**≠** 云端品味层（旧称 v1.1 云端算法）、**≠** B 多端无缝。

| 阶段 | 内容 | Brief / 分支 | 状态 |
|---|---|---|---|
| **Brief** | 免费 A：静默快照 + 空库恢复；复用邮箱 OTP | `task-practice-memory-cloud-backup-a.md` | **已立项**（#270） |
| **实现** | Worker put/get/delete + 客户端 debounce / Idle flush / 空库恢复 / Journey 角落 | `feature/practice-memory-cloud-backup-a` | **#272 已合** tip `a195584`；Worker redeploy `f9755950-…` |
| **关单前置** | 生产 OTP secrets + TRACKER 端到端 | — | **secrets 已补**（2026-08-13）；TRACKER 仍待空库恢复 / 关备份（关单只认 develop tip） |
| **A′ 恢复派生** | v1 快照恢复后从 `practice-days` 派生 `daily-completions`（提醒与热力图对齐） | `fix/practice-backup-daily-completion-reconcile` | **#437 已合** |
| **B schema v2** | 白名单第 7 key + Worker redeploy；完整保留 `celebrated` / `sessions` | Backlog | 非前置；仅当需跨恢复保留 Celebrating 戳 |

---

## 📍 寅币（Focus Coins · Yin's Collections）

> 练习货币；对外 **寅币 / Focus Coins**；个人中心 **阿寅的珍藏 / Yin's Collections**。**不**建 entitlement key。权威 `FOCUS_COINS.md`。

| 级 | 内容 | Brief / 分支 | 状态 |
|---|---|---|---|
| **文档** | 花园 vs 珍藏、铁律、清供 8 | `FOCUS_COINS.md` · `task-focus-coins.md` | **本支** |
| **经济评估** | 日封顶通胀/紧缩（Step A–D） | `task-yin-coin-daily-cap-economy.md` | **Step D = A 已锁**（冻表、不远程、不改价）；persona CI 已接线 |
| **L0** | 纯账本单测 | `feature/focus-coins-l0-ledger` | **#335 已合** |
| **L1** | 完成钩子写入钱包 | `feature/focus-coins-l1-award` | **#338 已合**（TRACKER 待人工） |
| **L2** | 清供卡面可兑；叠层视觉拆掉 | `feature/focus-coins-l2-redeem` | **#339 已合**；2026-08-20 清供改名 |
| **L3** | **Yin's Collections** 抽屉；挥手点播走珍藏底栏 | `feature/yin-coin-l3-surface` | **#352+#353+#354 已合** |
| **挥手点播** | 珍藏挥手点播 Play；抽屉仍清供 8 | `feature/focus-coins-wave-playback` | **#356 已合** |
| **凭证卡** | 已拥有清供存一张竖图（器物、日期、累计分钟） | `task-collection-earned-piece-card.md` | **本支** · 待人工 |

合计 L0–L2 ≈ **10–16 人日**。与桌面智能体对照见 `FOCUS_COINS.md` §10。文化 meaning layer / Practice Identity **不**在本表开工，见 `FROM_APP_TO_CULTURE.md` §13。

## 📍 Yin's Art Collection（购买 · 与寅币珍藏分开）

| 级 | 内容 | Brief | 状态 |
|---|---|---|---|
| **静物** | 九张透明底；第一批五件与价格 | `task-yin-art-collection-stills.md` | **#1076 已合** · 无购买 |
| **结账** | 独立入口、详情、单独付款、登录后恢复 | `task-yin-art-collection-checkout.md` | **#1081 已合** · 生产 Worker `f72a4c10-…`（旧五件货架；菜单入口已撤） |
| **22 张收款** | 每张 $1.99；购买打开 Stripe；不卖旧五件 | `task-art-collection-live-checkout.md` | **#1090 已合** · 生产 Worker `3a028faf-…`（2026-10-08 部署） |
| **高清下发** | 付清后下载、本机离线缓存、轻购买者标记；预览仍进包 | `task-art-collection-hd-delivery.md` | **#1098 已合** · 生产 Worker `3a028faf-…`（2026-10-08 部署） |
| **收藏卡** | 已买下的一张存图；句子是「我选的」 | `task-art-collection-chosen-piece-card.md` | **本支** · 待人工 |
| **限量套装** | 一套 5 件；一版 100 套（500 件）；请茶谢礼在套外 | `task-art-collection-limited-sets.md` | **#1099 已合** · 生产 Worker `3a028faf-…`（用户口令「部署」· 2026-10-08） |
| **珍藏过渡** | 第一次结缘器物后，成功卡上一句安静英文，打开 Yin's Art Collection，只一次 | `task-collections-art-bridge.md` | **本支** |

---

## 📍 From App to Culture（2026-08-27 · 方向锁 · 2026-09-04 修订）

> 安静实践文化；App 社交塑造 Slack。**本表无运行时。** 权威 `FROM_APP_TO_CULTURE.md`。

| 项 | 状态 |
|---|---|
| 战略锁本文 | **方向锁**（证据门 **已废除**） |
| 设计师 Quiet Social / Identity / Rituals | **PO 评审已写入** §13 · 工程须口令 |
| Slack 实验室接线 Join our community | ✅ **已接线**（2026-08-29 · `communityLink.js`） |
| Global Lanterns / Quiet Together MVP | **本旁支开工** · Brief `task-quiet-together-lanterns-mvp.md` · 生产须部署 |
| Circle / Identity Runtime / 公开 Ambient | Circle **刀 2a #556 已合 + 生产已部署** · Brief `task-focus-circle-mvp.md` |
| 请你坐在旁边（一次码） | **运行时本旁支** · 同时最多 5 张未使用 · Brief `task-beside-seat-invite.md` |

---

## 📍 防剽窃层（2026-09-02 方向锁）

> SSOT：`ANTI_PLAGIARISM_LAYER.md`。品味云 ∪ YPE 云 ∪ 句包 overlay。**≠** 支付 / 备份 / Confide 路由。

| 序 | 内容 | Brief | 状态 |
|---|---|---|---|
| **0** | 概念 + 准入四问 | `ANTI_PLAGIARISM_LAYER.md` | **#542 已合** |
| **0b** | 冻表 vs 现网可分叉 | `ANTI_PLAGIARISM_LAYER.md` §3.1 | **已合文档** |
| **0c** | 值得保护四测（准入≠值得） | `ANTI_PLAGIARISM_LAYER.md` §3.2 · `PRINCIPLES.md` | **#599 已合** |
| **0d** | 兑现清单（现网 ≠ 冻表） | `ANTI_PLAGIARISM_LAYER.md` §3.2.2 | **#600 已合** |
| **0e** | C 表主线依赖 + 部署核对（不增 Epic） | `ANTI_PLAGIARISM_LAYER.md` §3.2.2 C/C′ · `task-lines-epic-draft` #8/#11/#13/#21 | **本切片（文档）** |
| **1** | Quiet Line 句包 overlay | `task-quiet-line-copy-overlay.md` | **#543 已合**（生产须「部署」） |
| **2** | YPE V2 + `algorithmVersion`（契约内真正政策） | `task-ype-v2-secret-transform.md` | **#545 已合 develop**（生产须「部署」） |
| **3** | Confide 句库 overlay | `task-confide-copy-overlay.md` | **#548 已合**（生产 overlay 已 Redeploy） |
| **3b** | Confide 在场 EN 分叉 | — | **#550 已合**（`CONFIDE_COMPANION_PRESENCE`） |
| **3c** | Confide boundary EN 分叉 | `task-confide-boundary-prod-fork.md` | **#551 已合 + 生产 Redeploy** |
| **后排** | 日签 14→N；伸懒腰 / 好奇池 | — | 不开工 |
| **权重分叉** | Rise 60/25/15 · Honesty ≤29/≥30 等 | — | **2026-09-07 拍板：暂不分叉**（roadmap D3） |

**执行排期 SSOT**：[`taste-layer-calm-action-roadmap.md`](./taste-layer-calm-action-roadmap.md)（Recover→Arrive→overlay→后排三池 · 2026-09-07）。

**我认为最合理的下一刀**：**Calm Action Reflect**（口令「开工 Calm Action Reflect」· `task-calm-action-reflect-runtime.md` · C4）。较弱：Transition / Focus 标语 / 日签扩容 / 伸懒腰 / 好奇池仍后排；权重生产分叉在无调参目标前不做。

## 📍 苹果 DMG 发布准备（Epic #5 · #631）

> SSOT 草案：`planning/task-lines-epic-draft.md` #5 · `PROCESS.md` Backlog「本地桌面 APP 打包」。

| 序 | 内容 | Brief / 权威 | 状态 |
|---|---|---|---|
| **—** | 脚手架步骤 A/B（窗口 + 托盘 + SB-18） | `task-electron-desktop-scaffold.md` | 步骤 A/B 已接线 · 待 Mac 场景 AB |
| **P0** | **官网 DMG 自动更新器**（第一份收费包出门前） | `task-electron-desktop-updater.md` | **#758 已合** |
| **P1** | **V8 字节码编译**（bytenode） | `ANTI_PLAGIARISM_LAYER.md` §7 | **编译脚本已加**（2026-10-01）· 须用 Electron 的 V8 编译 · 默认打包仍是可读 JS |
| **P1b** | **Voice Input V1**（Speak to type · 倾诉强制本机） | `task-voice-input-v1.md` | **Brief 已锁 · 探针/倾诉/意图回顾已合 develop** |
| **P1c** | **System TTS V1**（系统播报 + 全局声音开关 · 默认关） | `task-system-tts-v1.md` | **#1013 已合** · 听感仍待人工 |
| **P2** | **Confide 回复朗读**（倾诉文字 + 可选系统声） | `decisions/tts-v1-decision-memo.md` §决策 1 | **#995 已合** |

**官网 DMG 自动更新器 · 拍板摘要（2026-09-12）**：

- 官网直销无商店更新托底；第一份收费 DMG **必须**带检查更新代码（老包补不进这段逻辑）。
- **不重开** Electron vs Tauri。MVP：检测 → 空闲左下芯片 → 后台下载 → 用户确认后重启安装。网页 #263 仍只刷新。
- 失败须有 Retry / Not now；`urgency: required` 只预留、MVP 当 optional。渠道 `direct` 才开自建更新；Setapp / MAS 编译期关掉。
- 验收不得等两次正式发版：单测状态机 + DEV 假通路 + 本地 generic feed；公证双包是发版彩排。
- 发布检查清单写在 Brief 内（可勾选），禁止只停留在散文。

**Voice Input V1 · 拍板摘要（2026-09-24）**：

- Speak to type，不是语音条 / 实时 Voice Agent。共享组件一次做成；首发只挂倾诉、Arrival 手写意图、Reflection 三问。
- 仅 Electron 英语听写；界面英日切换不改。倾诉 **禁止**注入云 STT（硬约束）。
- 第一口令「开工 Voice Input 探针」（系统听写 + 麦克风权限）；探针前不做云厂商对照表。

**System TTS V1 · 拍板摘要（2026-09-26）**：

- 分两刀：本期只做**系统播报**（专注结束、仪式提示）+ **全局声音开关（默认关）**；倾诉回复朗读下一期。
- macOS 本机 `AVSpeechSynthesizer`；在 `macos-speech-helper.swift` 加 `speak`，与 STT 共用桥、开关独立。
- 朗读语言跟随界面语言（英/日）；危机句/安全转介不朗读。决策 `decisions/tts-v1-decision-memo.md`。
- 第一口令「开工 System TTS 探针」；探针及格后再挂产品播报点。

**V8 字节码编译 · 拍板摘要（2026-09-10）**：

- Electron + DMG 打包后，前端代码进 `app.asar`（Mac 右键应用→显示包内容可见）。**asar 不是加密**——`npx asar extract app.asar output/` 可原样解压；门槛从「F12 看源码」变成「装 DMG + 解压 asar」，对懂技术的竞品仍 <10 分钟。
- **不是「安全」**，只是提高门槛。可选加深：代码混淆（terser/obfuscator）→ 难读但仍可扒逻辑；**V8 字节码编译（bytenode）** → 不再是直接可读源码，需额外反编译功夫，Electron 生态里相对成熟、成本不高。
- **再往上**（核心逻辑写 C++/Rust 原生模块）防护力更强，但工程复杂度显著上升；对 score/徽章/纪念印公式这类保护对象 **大概率不值得**。
- **建议不变**：真正护城河是阿寅人设、美术、内容库（版权能覆盖、更难简单复制）。若只想加一道「防随手抄」门槛，**V8 字节码编译是性价比比较合理的选项**；不建议为防剽窃做到原生模块量级。**耦合** Epic #21。

## 📍 Calm Action Wisdom 运行时（2026-09-07 · 用户拍板）

> SSOT 内容：`CALM_ACTION_WISDOM.md`（70 条 · 无 overlay）。**执行次序** → [`taste-layer-calm-action-roadmap.md`](./taste-layer-calm-action-roadmap.md)。

| 序 | 表面 | Brief | 状态 |
|---|---|---|---|
| **C1** | **Recover**（打断后 S/M；不替换 toast） | `task-briefs/task-calm-action-recover-runtime.md` | **#625 已合**（TRACKER 待人工） |
| **C2** | **Arrive**（C1 §7 关单后立刻排；建议 B1 冷启动 gate 已拍板） | `task-briefs/task-calm-action-arrive-runtime.md` | **#665 已合**（TRACKER 待人工） |
| **C4** | **Reflect 完成页** | `task-briefs/task-calm-action-reflect-runtime.md` | **#672 / #675 已合** |
| C3+ | Focus S 标语 / Transition | 另 Brief | 未立项 |
| **D** | Calm Action overlay | `task-briefs/task-calm-action-copy-overlay.md` | **#670 已合**（生产已部署） |
| **—** | 日签 14→N | 另 PR · 另口令 | 后排（≠ Calm Action） |

**2026-09-07 拍板**：Recover 第一刀 · Arrive 第二刀（不无限延后）· 权重表暂不分叉。

---

## 📍 静思典藏层（2026-09-06 · 内容锁 · 无新运行时）

> SSOT：`CONTEMPLATIVE_ARCHIVE.md`。**≠** Quiet Line / Daily Wisdom / Calm Action Wisdom。

| 项 | 状态 |
|---|---|
| 层级名 Contemplative Archive / 静思典藏 | **已写入规范** |
| 第一枚纪念印 《芥子须弥》三 case | **现网已接线**；TRACKER 待人工关单 |
| 12 条候选表 | **已入库**（无运行时） |
| 第 2 枚印（古池 · score 30） | **未立项**；须另 Brief + 口令 |

---

## 📍 前景卡背景 dim 推广（2026-09-08 · 排期锁）

> SSOT：`task-briefs/task-overlay-backdrop-dim-rollout.md`。标杆：纪念印 Phase B（#614 已合）。**会话主路径永久排除 dim**（Arrival / Reflection 等轻量观照，用户 2026-09-08 拍板）。

| 切片 | 内容 | Brief | 任务线 | 状态 |
|---|---|---|---|---|
| **—** | 排期 + 清单 | `task-overlay-backdrop-dim-rollout.md` | #645 · #637 · #630 | **本支文档** |
| **0** | `overlayBackdrop` 共享 helper |  rollout §Slice 0 | #645 | **已合 #655** |
| **1a** | Quiet Line 背景 dim | `task-quiet-line-backdrop-dim.md` | #637 · #645 | **已合 #656** |
| **1b** | Wallpapers 背景 dim | `task-wallpapers-backdrop-dim.md` | #645 | **已合 #659** |
| **2** | Compass + Yin Coin + Zen Cinema | `task-growth-panels-backdrop-dim.md` | #633 · #632 | **已合 #660** |
| **3** | 付费族 SB-19 视觉-only dim | `task-paid-panels-backdrop-dim.md` | #630 · #639 | **#661 已合** |

**已有 dim（不必重做）**：纪念印 · Journey Log · Support · Membership · ? 钉住 + Privacy · 宽/窄菜单抽屉。

**永久排除**：Arrival · Honesty · 微仪式 · Reflection · Ritual · Companion · 时长选择 · Whisper/气泡族 · Sound/Reminder chrome。

**我认为最合理的下一刀**：Slice 0 helper → Slice 1a Quiet Line（与纪念印同族 Save image 卡）。

---

## 📍 云端品味层（2026-08-18 政策锁）

> 旧称「v1.1 云端算法」。**支付云 ≠ 品味云**。权威 `PROCESS.md` Backlog「云端品味层」。

| 阶段 | 内容 | Brief / 分支 | 状态 |
|---|---|---|---|
| **政策** | 只上云权重覆盖 + 日签/文案池；播放器永远本地；窄冻结后开工；`schemaVersion` 降级；**四问筛选尺**（2026-08-20） | `task-cloud-taste-layer.md` | **#337 已合** · 窄冻结已拍板 · 四问已拍板 |
| **实现** | 可选拉取 + 本地降级；不接 Sit 门闩 | 口令「开工云端品味层」 | **#349 已合**；**2026-08-20 本机 deploy** Version `5b5b3451-4c35-4d9b-b27b-622b72ed673e`（现网 v1） |
| **下一刀** | Quiet Line / 今日静语句包 overlay | `task-quiet-line-copy-overlay.md` | **#543 已合**；生产 Redeploy 另须「部署」；日签扩容 / 伸懒腰·好奇池后排 |

---

## 📍 Yin Personalization Engine（2026-08-26 方向锁）

> 编排 SSOT：`YIN_PERSONALIZATION_ENGINE.md`。**≠** Memory store / 品味层 / Qwen runtime / 练习备份（同属防剽窃层、不同路由）。L0/L1 已开工。L2 **契约**已合 #454。Consent **附录有条件通过**。身份键 **已拍**（#456）。算法契约 V1。**Worker ingest 源码已合**。V2 见 `task-ype-v2-secret-transform.md`。

| 级 | 内容 | 文档 | 状态 |
|---|---|---|---|
| **架构** | Cloud Brain / Local Runtime；State Pack；隐私特征白名单；L0/L1/L2 | `YIN_PERSONALIZATION_ENGINE.md` | **方向锁**（#451）· **L2 契约收口 2026-08-26** |
| **L0** | 现有沉默/层序收成政策接口（行为不变） | `task-yin-personalization-engine-l0.md` | **已合 #452** |
| **L1** | 本地检索契约 ≤3 条；计数型 insight；三档政策 | `task-yin-personalization-engine-l1.md` | **已合 #453** |
| **L2 契约** | H.3 V1 五键；Pack 无 rankHint / 无 memoryHints；异步增强 | `YIN_PERSONALIZATION_ENGINE.md` | **已拍板（文档）** |
| **L2 同意 UI** | 第四条独立同意；Privacy 开关；本机 `ype_profile_id`；无 Worker | `task-l2-personalization-consent.md` | **#458 已合** |
| **L2 同意文案** | 关即删；HINT+DETAIL 附录 | 同上 | **已进 locale（en/ja/zh）** |
| **L2 身份键** | 本机随机 `ype_profile_id`；第二设备新档案；删除不连带 | `task-l2-personalization-identity.md` | **已拍（#456）** |
| **L2 算法 V1** | 五键 → Pack 闭包；回声选档；`patternInsights=[]`；不按完成率改档 | `task-l2-personalization-algorithm.md` | **契约已锁** · Worker 签发已合 |
| **L2 算法 V2** | 同一五键上的秘密闭包 + `algorithmVersion`；白名单 insight；仍禁止用户可见打分 / 用完成率改档 | `task-ype-v2-secret-transform.md` | **#545 已合 develop**；生产须「部署」 |
| **L2 运行时 V1** | Worker ingest / delete / Pack 签发 + 客户端 sync | `task-l2-personalization-algorithm.md` | **源码已合**；生产 KV/Redeploy 见 TRACKER |

**我认为最合理的下一刀**：防剽窃层序 3 Confide 句 overlay。YPE 现网生效须部署 Worker；阈值允许与 git 分叉（§3.1）。

## 📍 Yin Personal Memory（2026-08-24 方向锁 · 2026-08-25 排 Slice 0）

> 外在记忆 SSOT：`YIN_PERSONAL_MEMORY.md`。**≠** Journey Log / 练习云备份 / `turns.jsonl`。运行时须口令「开工 Yin Personal Memory」。

| 级 | 内容 | Brief | 状态 |
|---|---|---|---|
| **架构** | 四类记忆 + Remember/Use/Forget；Safety > Corpus > Memory > Qwen | `YIN_PERSONAL_MEMORY.md` | **方向锁 · 无 store** |
| **Slice 0** | Confide「练了多久」用本机练习字段精确应答，禁止 Qwen 编造时长 | `task-yin-memory-slice-0-practice-facts.md` | **#424 已合** · tracker 待人工 |
| **Slice 1a** | Consent 门闩 + userData store 骨架（`yin-personal-memory.json`） | `task-yin-memory-slice-1a-consent-store.md` | **已合 #427** |
| **Slice 1b** | Remember 管道（L3 成功后静默入库） | `task-yin-memory-slice-1b-remember.md` | **已合 #428** |
| **Slice 1c** | What Yin remembers 列表 + Forget UI | `task-yin-memory-slice-1c-list-forget.md` | **已合 #430** |
| **Slice 1d** | 层 3 注入 | `task-yin-memory-slice-1d-l3-inject.md` | **已合 #431** · tracker 待人工；仪式 generate **仍未拍板** |
| **Slice 1e** | 口头 Forget Confide 路由 | `task-yin-memory-slice-1e-verbal-forget.md` | **已合 #434** · tracker 待人工 |
| **Slice 1f** | Don't save this · memory suppress | `task-yin-memory-slice-1f-dont-save-this.md` | **#489 已合** · tracker 待人工 |

**我认为最合理的下一刀运行时**：**口令 1C validation**（非 shipping）。Gate 0.2 #472 已关单；**1B #503 已合**；**1A 本旁支**。Phase 1 仍须**分项口令**。较弱：把 validation 当 shipping；V2 Journey Delete · Reflection **shipping**。

---

## 📍 Local AI Phase 1（2026-08-28 · PO 正式拍板）

> **SSOT**：`LOCAL_AI_SCENARIO_EXPANSION_PO_DECISION.md` · `LOCAL_AI_SCENARIOS_V1.md` · **`LOCAL_AI_PHASE1_TASK_PLAN.md`**（执行计划 · Gate 0.2 A/B/C）  
> **会审输入**：#462 · 设计师预审 #475 · PO 决策 #476  
> **硬规则**：Brief 存在 ≠ 开工；**Validation ≠ Shipping**

| 轨 | 内容 | Brief | PO | 状态 |
|---|---|---|---|---|
| **1A** | NL Actions MVP：Forget（CI-01）+ Show memory read | `task-local-ai-phase1-nl-actions-mvp.md` | **CORE** | **#506 已合** |
| **1B** | Ask Journey / Presence · Retrieve + bounded Describe + **Temporal Compare** | `task-local-ai-phase1-ask-journey-presence-mvp.md` | **CORE** | **#503 已合** |
| **1C** | Reflection Companion · 用户点 → one observation | `task-local-ai-reflection-companion-validation.md` | **Candidate · validation only** | lab `?reflectionCompanion=1` · PR #486/#507 已合 · tracker 待人工 · Epic #810/#815 |
| **1C-ship** | Reflection Companion · shipping（去 lab） | `task-local-ai-reflection-companion-shipping.md` | **骨架 · 未批准** | Issue **#811** / QA **#816** · 待 PO 口令 |
| **V2** | `DELETE_TODAY_JOURNEY_ENTRY` | — | Future Candidate · **NOT MVP** | **无** implementation task |
| **—** | Don't save this | `YIN_PERSONAL_MEMORY_PERSISTENCE_POLICY.md` | ✅ Slice 1f | tracker 待人工 |
| **0.D** | Yin Intent Diagnostic（只输出 intent JSON） | `LOCAL_AI_PHASE1_TASK_PLAN.md` §6.1 | **换模型前必做** | Phase 1–2B/E′ **#495–#520** · 字面预筛 **#523** · 三门禁 **#524** · 切片 3 **#525** · Tier 2 **#526** · **PO 不立项 Phase 3 / 不换模**；语用残差不另开生产任务 |

**Ceiling**：C2 + 少量 C3 · **C4 NO** · V4 MUST NOT ENTER 已锁 · V5 全禁。

**我认为最合理的 Phase 1 开工顺序**：① #472 **已关单** → ② **1B #503 已合** → ③ **1A #506 已合** → ④ **1C validation 本旁支**（非 shipping）。Forget 端到端补测不挡。较弱：未 validation 就 ship Reflection generate；0.D 后再 Benchmark Llama。

---

## 📍 产品知识库规模化生产（2026-09-22 · PO 已拍板）

> **SSOT**：`task-briefs/task-kb-scaled-production.md`。条目字段仍以 `product-knowledge-base.md` 为准。检索接线 / 路由闸门另见对应 Brief。  
> **硬规则**：Epic / Test Tracker / PR **只做候选主题**；可念短答只从 locale / 规则源码起草；运营数字不进短答正文。内部手册 ≠ 阿寅可念库。拍板 ≠ 开工脚本。

| 步 | 内容 | 状态 |
|---|---|---|
| **0** | 算法 Brief + 三默认 | **PO 已拍板**（2026-09-22） |
| **1** | 静态圈定存活入口 | **已合 develop** (#929) · `kbLiveEntryRegistry.js` + `audit:kb-live-entries` · 25 行存活清单 · 无运行时 |
| **2** | 存活清单 vs 已通过 KB 缺口 | **已合 develop** (#931) · `audit:kb-live-gap` · 12 batch-2 候选 · 6 registry 漂移已修 |
| **矩阵** | KB 路由回归夹具（意图×问法；断言 dataSource/KB 编号） | **已合 develop** (#938) · `confideKbRoutingMatrix.js` · 不改 live · 无 GGUF |
| **3** | 已审条目扩问法（0011/0012/0013/0004/0008 等） | **已合 develop** (#932) · 事实不变 · catalog 关键词 |
| **4** | 权威源起草 → PO tone spot-check → catalog | **0019/0020 已合 develop** (#939 · 闸门 18) · **0021 Daily quote 已合 develop** (#940 · 闸门 **19**) · **0022 Zen Cinema 待审草稿**（`docs/kb-batch2-zen-cinema-draft` · PR #962）· **0023 Wallpapers 待审草稿**（`docs/kb-batch2-wallpapers-draft`） |
| **手册** | `docs/internal-handbook/` 内部版 | **雏形已开**（2026-10-01）· 只从存活清单生成 |

**0022 / 0023** 已入库 catalog（见 `product-knowledge-base.md`）。不要再按「待审草稿」重开。

---

## 📍 Presence Signals（2026-08-25 · 陪伴观察账本）

> **≠** Yin Memory · **≠** Journey Log · **≠** `reflections.v1` 趋势 SSOT。Arrival Notice（calm / stressed / sad 等）及后续 Ritual / Reflection 封闭标签入账 `focus-tiger.presence-signals.v1`。Confide 趋势问句 → **CI-02** `presence_facts`（描述性 breakdown，禁止诊断）。

| 级 | 内容 | Brief | 状态 |
|---|---|---|---|
| **Slice 0–1 + 4** | 文档 + Arrival Notice 写入 + Confide 只读趋势 | `task-presence-signals-slice-0-1.md` | **已合 develop** · tracker 待人工 |
| **Slice 2** | Ritual chip 入账 + Leave 弱提示 | 见 Brief §后续 | 排期 |
| **Slice 3** | Reflection Q1–Q3 双写 | 见 Brief §后续 | 排期 |
| **Slice 5–6** | 查看/删除 UI · L3 freeText（读取 Consent） | 见 Brief §后续 | **#487 已合** |

**我认为最合理的下一刀**：Slice 0–1 与 Slice 6 已在主干。剩下的是 Slice 2 或 Slice 3，另口令。

---

## 📍 工程提醒（跨会话门闩）

| 提醒 | 触发 | 动作 | 权威 |
|---|---|---|---|
| **stash · `chore/split-hints-from-pr2: temp prd untracked`** | 回到 hints 拆分 / `chore/split-hints-from-pr2` | 先 `stash list` + `stash show` 核内容，再决定保留或丢弃；**禁止未核就 drop** | `PROCESS.md` Backlog「stash · chore/split-hints-from-pr2」 |
| **场景→动画接线 · v1 Slice A** | v1.0.0 冻结前 / 点名开工 | 实现 `feature/scene-animation-wiring-v1-slice-a`；产品稿已落盘 | `SCENE_ANIMATION_WIRING.md` · Brief `task-scene-animation-wiring-v1-slice-a.md` |

---

## 📍 响应式 / 移动浏览器（2026-07-21 立项）

> 权威基线：`RESPONSIVE_LAYOUT.md`。用户 2026-07-21 书面同意两项 **分拆** UI Task，**一次只做一个**。

| 顺序 | Task | Brief | 状态 |
|---|---|---|---|
| **1** | 窄屏 Onboarding 互斥 + Sit 主 CTA 不截断 | `task-briefs/task-responsive-narrow-onboarding-sit.md` | **代码已落地** · 待人工复测 |
| **2** | 竖屏横屏建议 UI（§6.4） | `task-briefs/task-responsive-landscape-suggest.md` | **代码已落地** · 2026-10-01 PO 取消人工验收门闩 · 真机可测时再关单 |
| **3** | **窄宽屏合并为响应式单代码线**（消分叉漏修） | `task-briefs/task-responsive-single-chrome-line.md` | **代码已落地 · 待双视口人工验收**（2026-07-30）。PR #31（Brief/阶段0）· #32（编排）· #33（facade）已合 `develop`。阶段 3：文档收口 + main 去掉分壳别名。关单须 **§8 + §9** 分测（见 TEST_TRACKER「Task 3 单代码线」行）；**禁止**与场景 O 混验。 |

**共同验收**：375×667 竖屏 + 横屏各走通 `RESPONSIVE_LAYOUT.md` §五 相关路径；`TEST_TRACKER` 分列登记。Task 3 另须 §8 + §9 故事最小集（见 Brief）。

> **2026-07-25 架构拍板（用户同意倾向 + 排期约束）**：窄屏抽屉与宽屏 ⋯ 菜单长期分分支维护是分叉漏修的结构性成因；值得合并成响应式单线，但须等本次宽屏修复人工验收 + push 后再开重构，避免与未验收修复叠风险。见 `PROCESS.md` 速览 / `RESPONSIVE_LAYOUT.md`。  
> **2026-07-30**：触发条件已齐；Brief 已交付并进 develop（PR #30）；同日开 feature 做阶段 0。

---

## 📍 Web2 岁月印记（2026-08-24 · 拒 Web3）

> 用户拍板：纪念走 Web2（修行纪念印 / 静默画卷 / 实体优先权），**禁止** mint / wallet / token / SBT。映射见下表；**不**新开链上立项。

| 采纳项 | 接哪条 Brief / 现网 | 排期 | 状态 |
|---|---|---|---|
| 高精度禅意徽章 · **累计**门槛 · 少连坐话术 | `task-practice-imprint-badges.md` + 壳 `task-yin-collections-four-tabs.md`（页签 **勋章印记**） | **P1** | **#906 已合** · 四页签壳 **#905 已合** |
| **共享里程碑目录**（谓词 SSOT） | `task-shared-milestone-catalog.md`（跨芥子 / score / Journey / Glow 占位字段） | **P0** · Batch 1 数据模块另口令 | **口径已锁** · 无运行时 |
| 成就物 · **行为稀缺说明**（非随机、非货币） | `task-collections-behavioral-scarcity.md`（2026-09-20 **V1 已拍**：本机说明 + 勋章分区；不进「案上陪伴」；全球名次不做） | **P1** · 实现另口令；**等目录 Batch 1** | **口径已锁** · 无运行时 |
| 现网仪式/印（不重复立项） | `MilestoneGlow`（7/21/100 动画）· `mustardSeedSeal`（score≥21 诗稿）· Idle 练习徽章 | — | **已接线** · TRACKER 待人工 |
| Idle 身旁章 · **颁发那一下**（飞入动效） | `task-badge-award-moment.md` | **P2** · 庆祝链稳定后 | **实现中** · `feature/badge-award-moment` |
| 纪念奖励环境细节（茶盏/香炉/蒲团） | `PROCESS.md` Backlog「纪念奖励系统」表 | **P2** · 2D 主线稳定后 | 未接线 |
| 年终 / 深练 **Save image 画卷** | `task-mindfulness-scroll-export.md` ← 依赖 `task-journey-daily-card.md` | **P1b** · 触发 B | **本旁支** · 记忆小册 Save image；年末自动触发仍不做 |
| 单日日記卡（存图管线） | `task-journey-daily-card.md` | **P1a** · 无链依赖，可先开 | **代码已落地** · 2026-10-01 · 待人工关单 |
| 实体周边优先权（账号+门槛） | `task-companion-merch-priority.md` | **P0 运营** Phase 0 手工可即刻；Phase 1 产品壳在 imprint 后 | Phase 0 文档锁 |
| 用户感知句「岁月印记 / 修行纪念」 | 各 Brief + `FOCUS_COINS.md` §0.1；i18n 禁 Web3 词 | 随各 PR 文案 | 已写入 Brief |

**我认为最合理的开工顺序**：① 共享目录口径 **已锁** → ② 目录数据模块对照单测（Batch 1，另口令）→ ③ `feature/journey-daily-card`（存图管线，可并行）→ ④ `feature/yin-collections-four-tabs` + `feature/practice-imprint-badges` + 稀缺说明 V1（挂同一勋章分区）→ ⑤ `feature/mindfulness-scroll-export`；周边 Phase 0 不等代码。全球名次不做进 V1。禁止跳过②直接写稀缺 UI。Journey「回来天数」文案 vs 连续日算法见目录 Brief **J-copy**（不阻塞 ②）。

---

## 艺术品退款撤销拥有（2026-10-03）

- [x] 退款完成后撤销艺术品拥有，并停止再发高清。Brief：`docs/task-briefs/task-art-collection-refund-revoke.md`。**#1086 已合** · 生产 Worker `f72a4c10-150d-4b74-ae41-d1d710bb2b07`。Stripe 那边还要勾上 `charge.refunded`，代码才会收到退款。
- 这是接通艺术品真实收款的前置条件。22 张方案的购买按钮这一刀仍不收款。

## 📍 Phase 2 及以后：待评估

```
以下内容明确不在本次v5.0设计范围内，待Phase 0-1验证核心体验后再评估是否需要：
  - 奇遇系统(随机访客等惊喜机制)
  - 环境/角色皮肤商业化
  - 社交/多人共修功能（App 内 SNS **禁止**本探索期；Slack 实验室与 Lanterns 见 `FROM_APP_TO_CULTURE.md`）

原因：单指标单角色产品的核心价值在于"简单直接"，
过早引入这些曾经为"三指标盆景世界"设计的扩展机制，
有把产品重新做复杂的风险，需要等核心体验跑通后再决策。
```

---

## 📍 状态片（2026-10-09）

上面的段落是既有排期，不再往里面改状态。新任务的进度，以及已部署、已备份，写 `docs/task-entries/` 里单独的文件。功能 PR 不要改本文件。说明见 `docs/task-entries/readme.md`。

<!-- task-entries:begin -->
### `feat-confide-right-dock-clear-yin` · feature · 进行中 · PR 待合 · 2026-12-21

PO 2026-12-21：Yin Lip Sync 正式版已落地，废除 2026-10-29「倾诉框临时居中可挡小老虎」旧规矩，改为倾诉框不得遮挡阿寅。`confidePanelDockPlacement` 恢复复用 T41 `confideDockPlacement`（≥900 `right` / 480–899 `bottom` / ≤479 `center`）；新增 `src/ui/confideRightDockClearYinCss.js` 由 `ConfideToYinUI#_injectStyles` 注入：宽屏右停靠卡片约 390px、右缘 22px，宽屏 `#confide-to-yin-backdrop` 透明无 blur（仍覆盖视口）；同步 `SCENARIO_TESTS.md` AE-1b 与 `confideDockPlacement.test.js`。倾诉卡仍不可拖。未改 `main.js`。模拟测试 ≠ 人工验收。

### `feat-restore-support-yin-pro-and-local-ai-addon` · feature · 已实现待合并（Worker 需合并后本机 wrangler deploy） · 2026-12-21

PO（2026-12-21 02:15 UTC+8）拍板恢复 Support Yin 的 Pro 与 Local AI Companion Add-on 新购结账：

- 客户端：`PLAN_A_OPTION1_STOP_NEW_CHECKOUT = false`（恢复第四卡 Pro、第五卡 Companion Add-on 及 `mayOfferCompanionLifetimeAddon()`）；保留 `SupportYinModalUI.js` 410 `plan_a_new_checkout_disabled` 兜底映射与 `companionEntitlement.js` 生产 fail-closed 护栏。
- 文案与门禁：原地更新 `plan-a-option1-support-sale-stop.json`（保留文件名不改 `localeSliceModules.js`）恢复 en/zh/ja 正式销售文案（去掉旧 Confide 与暂停售卖措辞）；更新 `plan-a-guest-confide-copy-policy.js` 白名单与 `e2e/payment-click-contract.spec.js`。
- Worker：`cloud/src/lib/planAOption1NewCheckoutDisabled.ts` 默认恢复开放结账，保留 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED=false|0` 熔断；合并后需在本机执行 `wrangler deploy` 更新线上 Worker（见 `docs/INFRA_SNAPSHOT.md`）。

### `feat-yin-lip-sync-3frame-speech-wiring` · feature · 刀 2 已实现（待合入 + 人工验收） · 2026-12-21

Yin Lip Sync 方案 A（3 帧同构嘴型图闭口/微张/半张）前端刀 2 接线记录：

- **素材落位**：将 3 张 1056×864 RGBA 同构透明底帧放入 `focus-tiger/public/sprites/tiger-cub/monk-robe-default/speak-lip-sync/{closed,slight,half}.png`。
- **纯函数与控制器**：新增 `src/character/yinLipSyncRange.js`（`parseSpeakRangeLine`、`mapSpeakRangeToMouthShape`、`shouldAcceptRangeEvent` 95ms 防抖）与 `src/character/yinLipSyncController.js`（预加载 3 帧、订阅 `getSystemTtsBridge().onStatus` 与可选 `onRange`、speaking 时于 `#sprite-stage` 1:1 叠放说话层并临时隐藏底图避免夜睡/眨眼重影、停顿 >180ms 自动回闭口、`done`/`error`/`idle`/`stop` 立即清理恢复 Idle、严格遵守静音不动与 `prefers-reduced-motion: reduce` 静态睁眼闭口、`onRange` 缺席时优雅降级）。
- **产品壳接线**：通过 `src/character/yinLipSyncBootstrap.js` 在 `index.html` 启动，零修改 `src/main.js`（行数不变），与刀 1（`desktop/**`、`src/core/systemTtsBridge.js`）及主账本零重叠。

### `local-ai-support-yin-restore-po-2026-12-21` · feature · Brief 已写（PO 2026-12-21 拍板）· 刀 1 / 刀 2 并行实现 · 2026-12-21

PO Armstrong 于 2026-12-21 02:15 UTC+8 正式书面拍板：① 按 4 层综合安全策略正式放开 Thought Drop 第 3 层 Local AI 自动回复（取代 Route X 的不生成口径）；② 同步恢复 Support Yin 的 Pro 订阅收费与 Local AI Companion Lifetime Add-on 加收费（取代 Plan A PR #1776 暂停售卖）。4 层策略：保留 4 道前置硬闸门（`safety_redirect`、`aggression_toward_others`、向量语义危机检测、`safetyGenerateLatch`）仅放行第 3 层 `FALLBACK`；强化 `l2Sanitize.js` 医疗/用药/心理治疗/专业身份拦截并自动回退；卡内常驻温和非医疗提示 + 默认开启的用户开关；`l2Persona.js` 1–2 句紧扣输入、不说教。收费恢复：Pro 卡 + Companion Lifetime Add-on 卡（含 `MembershipUnlockUI` 推荐位）+ 正式销售文案 + Worker 结账端点默认开放，合并后本机 `wrangler deploy` 与 410 解除探活。刀 3（本片）纯新建文档。暂缓：「Yin 动嘴时下巴与肩膀界线微变」留待后续讨论。见 [`task-local-ai-support-yin-restore-po-2026-12-21.md`](../task-briefs/task-local-ai-support-yin-restore-po-2026-12-21.md)。

### `yin-lip-sync-native-onrange-ipc` · feature · 进行中 · 旁支 feat/yin-lip-sync-native-onrange-ipc · 刀 1（底层 IPC）· 未 push、未开 PR · 2026-12-21

# Yin Lip Sync 正式版 · 刀 1：原生 `onRange` 逐字回调通道

基线：`origin/develop` `2a8cd65d7`。Armstrong 已在真 Mac 实测 `AVSpeechSynthesizer` 的 EN/JA 逐字 `range` 回调（en-US 5 条 / ja-JP 9 条），并拍板方案 A。本刀只做底层 IPC + 单测，不含 `?lipSyncPoc=1` 任何 PoC 前端文件；不改 `index.html`、`main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。未 push、未开 PR、未合。不标已验，待 Armstrong 真机确认。

## 链路

`macos-speech-helper.swift`（`phase:"range"` JSON 行）→ `macosSpeechNative.js` `startMacosSpeechSpeak(..., { onRange })` → `ttsProvider.js` `createTtsProvider({ onRange })`（按 `sessionSeq` 防串台）→ `systemTtsIpc.js` `webContents.send('desktop:system-tts-range')` → `preload.js` `systemTts.onRange`。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/desktop/native/macos-speech-helper.swift` | `SpeakDelegate` 新增 `speechSynthesizer(_:willSpeakRangeOfSpeechString:utterance:)`，仅在 `didEmitStart && !finished` 时经 `emitJson` 输出 `{"command":"speak","ok":true,"phase":"range","location","length","charCount","elapsedMs"}`；`nsText = utterance.speechString as NSString`（UTF-16 偏移）；`elapsedMs` 以 `startedAt` 为基准，与 `started` 的 `startLatencyMs` 同一起点。 |
| `focus-tiger/desktop/voiceInput/macosSpeechNative.js` | `startMacosSpeechSpeak` 的 `deps.onRange` 可选；仅在传入时挂独立 stdout 行读取器，`started` 之后转发 `phase === "range"`，回调异常 try/catch 隔离；`close` / `error` 时解绑。不传 `onRange` 时行为与原来完全一致。 |
| `focus-tiger/desktop/systemTts/ttsProvider.js` | `createTtsProvider({ onRange })` 可选；传入时以 `(sample, locale, null, { onRange })` 调 `startSpeakFn`，转发前校验 `seq === sessionSeq`、`rangeForwardSeq === seq`、`status === "speaking"`。新会话会递增 `sessionSeq`；`stop()`、会话结束、启动失败会把 `rangeForwardSeq` 清零，且不改 `sessionSeq`，因此 `stop()` 原有返回语义不变。未配置 `onRange` 时仍按原来的两参数调用 `startSpeakFn`。 |
| `focus-tiger/desktop/systemTts/systemTtsIpc.js` | 新增 `emitRange`，沿用 `emitStatus` 的窗口 / webContents 销毁保护，转发到 `desktop:system-tts-range`。 |
| `focus-tiger/desktop/preload.js` | `createSystemTtsBridge()` 新增 `onRange: (cb) => subscribeChannel('desktop:system-tts-range', cb, true)`。 |
| `focus-tiger/src/core/systemTtsBridge.js` | 仅在 `getSystemTtsBridge` 返回类型 JSDoc 中补 `onRange`，零行为变更。 |
| `focus-tiger/desktop/voiceInput/macosSpeechNative.test.js` | 新增 6 条：started 后多条 range（含跨 chunk 半行）、started 前的 range 丢弃、回调抛错不影响 started/finished、close/error 后停止转发、无 onRange 向后兼容、stopped 语义不变。 |
| `focus-tiger/desktop/systemTts/ttsProvider.test.js` | 新增 5 条：透传与活跃会话转发、结束后丢弃、未配置时调用形态不变、新会话取代旧会话后旧 range 被拦截、stop 后丢弃且 stop 结果语义不变、回调抛错隔离。 |
| `focus-tiger/desktop/systemTts/systemTtsRangeChannel.test.js` | 新增 3 条源码契约：IPC 转发通道与销毁保护、preload `onRange`、Swift range JSON 字段。 |

## 闸门

- `node --test desktop/voiceInput/macosSpeechNative.test.js`：11/11 通过。
- `node --test desktop/systemTts/ttsProvider.test.js`：10/10 通过。
- `node --test desktop/systemTts/systemTtsRangeChannel.test.js desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js desktop/desktopBridgesTtsSpeechLifecycleBoundaries.wave11s.test.js` 连同上面两份：37/37 通过。
- `docs:check`、`docs:consistency-check`：见提交前记录。
- Swift 未在本 Linux 环境编译（无 `swiftc`），需在真 Mac 上构建并复测 range 回调。

## 后续

刀 2 起的渲染层口型驱动另行派单；本刀不接任何 UI。

### `custom-rituals` · feature · P3 刀 2c App 短链预览与保存（待合） · 2026-12-20

自定义练习（My Practices）P0 只读审计。Brief [`task-custom-rituals-p0-audit.md`](../task-briefs/task-custom-rituals-p0-audit.md)。对照 [`custom-rituals-p0-audit.md`](../custom-rituals-p0-audit.md)。任务线 #628。与坐的配方分界见 [`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md)。本刀只文档；P1 待 §I 点头。

P1a 存储与校验已实现，待合并；界面、执行和计入尚未开始。

P1b 菜单、列表、编辑器和箭头排序已实现，待合并；执行和计入尚未开始。

P1c 步骤编排和按序执行已实现，待合并；完成计入尚未开始。开练期间首页开始区须真正隐藏，播放条用玻璃卡层级令牌，避免挡住离开 / 继续。

P1d 完成计入与练习分钟规则已实现，待合并；备份与起步模板尚未开始。

P1e 备份白名单与三条精简起步模板已实现，待合并；叠层源登记与 e2e 锚点尚未开始。缺 user-* 静音接到真实 `listMeta`；列表标题独占一行，起步模板标题只读。

P1f 叠层源登记与 e2e 产品锚点已实现，待合并。

T119-刀 1（P3 轻量配置分享）规格与边界已写入 Brief [`task-custom-rituals-p3-share.md`](../task-briefs/task-custom-rituals-p3-share.md)（2026-12-20，纯文档）。Relates to #628；相关切片 #649 / #650。承接 P0 审计 §7 预留的 P3「模板分享（配置、不带音频）」，复用 [`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md) §8 A3 机制：短链 base62 ≥ 10 位、载荷 ≤ 8 KB、POST 10/min/IP 与 GET 60/min/IP 纯内存限速（不写 KV、不记埋点）、TTL 90 天打开续期、`editToken` 撤销、先 Worker 白名单再 App；接收端先预览，再显式保存到「我的练习」，不覆盖当前默认、不静默写入。硬边界：只分享步骤与官方设置 JSON，本机 `user-*` 音频由客户端导出前剔除、Worker 白名单兜底剥离/拒绝，绝不传音频字节；公开广场、社区发现与内容审核留到 P4；首包只做 Mac 宽屏（`1440×900` / `1280×800`）与新用户。后续入口：T119-刀 2（Worker + App 实现），按 Brief §6 拆为 2a Worker 白名单接口 → 2b App 导出 / 分享 / 撤销 → 2c App 短链预览与保存到 My Practices；刀 2 不增加 `main.js` 行数，待 PO 确认本规格后开工。

T119-刀 2a（2026-12-20）：Worker 白名单接口已合入 PR #2317。独立 KV `CUSTOM_RITUAL_SHARE_KV`；`POST` / `GET` / `DELETE` `/api/custom-ritual-shares`；≤ 8 KB；`kind: custom-ritual-share` + `shareVersion: 1`；步骤仅 breath|silence|bell|prompt；`user-*` / 未知 `ambientSoundId` 剥离为 `null`；拒绝配方 `moments.*` 与音频字节；base62 ≥ 10；`editToken` 只存哈希；TTL 90 天 GET 续期；内存限速 POST 10/min/IP、GET 60/min/IP。Relates to #628。

T119-刀 2b（2026-12-20）：App 端导出 / 分享 / 撤销已合入 PR #2327。纯函数 `customRitualSharePayload` 按 Brief §2.2 生成 JSON，导出前用 `isUserAmbientTrackId` 把 `user-*` 置 `null` 并剥离 `id` / `origin` / 时间戳 / 音频字节；客户端校验供 2c 预览复用，正式路径不依赖 DEV 钩子。客户端 `customRitualShareClient` 走 `postCloudJson` 对齐 `POST` / `DELETE /api/custom-ritual-shares`，本机保存 `shareId` + `editToken`；「我的练习」列表与编辑器有分享、复制短链（`practiceShare=`）、撤销入口，以及本机环境音提示与 429 / 网络失败文案。Relates to #628。

T119-刀 2c（2026-12-20）：App 短链预览、保存到我的练习、粘贴短链/分享码导入与 Mac Electron 桌面壳打通已实现，尚未合入。`fetchCustomRitualCloudShare` 走正式 `GET /api/custom-ritual-shares/:id`（无 body）；桌面壳对匹配路径放行 GET；`focus-tiger://app/?practiceShare=` 分类为 `practiceShare` 并与练习深链同路由转发到渲染端 `ft-practice-deep-link`。预览不落盘，只有点「保存到我的练习」才 `createCustomRitual` 新条目；库满 / 404 / 429 / 校验失败给可读提示。不改 `src/main.js`。Relates to #628。

### `t120-home-zen-light-recede` · feature · 文档刀 0 Brief 旁支中 · 刀 1 退隐 / 刀 2 光影待开工 · 2026-12-20

T120：首页「禅室光影 + 周边退隐」（宽屏 Idle）。Brief 见 [`task-t120-home-zen-light-recede.md`](../task-briefs/task-t120-home-zen-light-recede.md)。Relates to #1520。

范围：首包仅 Mac 宽屏（≥900px）与新用户；不加配置开关。PO Armstrong 2026-12-20 批准 5 条硬红线：① 首帧全显，静止 5–6 秒（4–6 秒）后温柔退隐，交互时 ≤150–200ms 浮现；② 5 类交互态硬锁禁退隐（悬停周边/底条、焦点在周边内、D5 菜单/刻度说明/补登/Why Samatia/D1–D4/登录/设置/Support/Confide/⋯ 任一浮层打开、首帧展示窗、非 Idle）；③ 只做 `opacity` 淡出，永不 `display:none` / `visibility:hidden`，保 `⋯` 逃生舱、`visibilityContractRegistry` 与 Tab 无障碍；④ 光影不抢阿寅与 Begin Practice 对比度、不掉帧、遵循 `prefers-reduced-motion`；⑤ `main.js` 现 7654 行，新代码放独立 `src/ui/` 模块，退隐与光影不混同一 PR。

三刀：刀 0 纯文档 Brief（本片）；刀 1 宽屏 Idle 周边温柔退隐状态机（零新美术依赖）；刀 2 昼夜 4 时段纯 CSS/SVG 轻光影。季节变化与复杂粒子后置首包后。T47 仍管 Focusing 收控件。本片不改 TASKS 总表。

### `cold-start-goal-d1-d4-refresh` · feature · Brief 已更新（顶栏问句 + D5 取向）· 刀 2 未开工 · 2026-12-19

冷启动「今日方向」两级菜单：卡顶 **EN** `How would you like to be here today?` · **JA** `今日は、ここでどう過ごしますか？`。新用户一级 **5 项**（D1–D4 + Just looking around）；练习 **≥3 次或 ≥3 日** 后重开见 **6 项（+D5）**。底部旅程条 D5 位置不变。`confide` → 选项版本 2→3。首包 **1280×800 · EN/JA**；窄屏与 zh 第二发布。Samatia 未首发，无迁移。刀 2 等 Brand Tagline 刀 2。见 [`task-cold-start-goal-d1-d4-refresh.md`](../task-briefs/task-cold-start-goal-d1-d4-refresh.md)。

### `feat-help-center-gap-batch3-k3` · feature · 待 PR 合入 · 2026-12-19

Help Center 与 Confide 知识库补齐 · 第 3 刀（收尾）：新增 KB-FUNC-0066～0068（共修纪念画、隐私分享与练习研究、应用内快捷键与系统提醒）。`yinMayRetrieve: true` · Help Center 三语正文与短答同源。G2：KB-FUNC-0050 菜单分组改为 Quiet gifts 并补高清/邮箱恢复句；KB-FUNC-0028 补邀请码与隐私边界。`kb-live-practice-study` → 0067；登记 `kb-live-co-practice-gift-art`、`kb-live-product-keyboard-shortcuts`。未改 `main.js` 与产品交互代码。

验收：`helpCenterCatalog.test.js`（84 篇）、`confideProductKnowledge.test.js`（65 可检索）、`confideKbRoutingMatrix.test.js`、`kbHelpSingleSourceK3/K4`、`audit:kb-live-entries`、`audit:kb-live-gap`（mapping drift 0 · batch-2 candidates 0）、`docs:check`、`test:smoke`。

### `growth-journey-your-focus` · feature · 进行中 · 刀 3 D5 底栏菜单 · 2026-12-19

Your Focus 与人机共修节律线。K0 方向锁已合。刀 1：`focusStage` 持久化、老用户一次性迁移、`furthestMilestone` 兼容 `growthJourneyStageFloor`、本机/云端备份同一条数据线。刀 2：首页 Where 卡下区 Your Focus 选择器、底栏单层共修节律线、详情卡分工、三语文案。刀 3：累计练习日 ≥ 3 后，底栏温和入口与四项菜单（刻度说明、莲花与练习印记、诚实补登、观察纸）。关联 #1520。仅考虑新用户。

### `cold-start-why-samatia-5-card-deck` · feature · 进行中 · OPEN PR · 2026-12-18

冷启动 Why Samatia 五页小册（Depends Brief #2151）。首装自动 deck + P5 四选一；手动重开今日方向仍用原四选卡。

### `custom-rituals-entitlement` · feature · 进行中 · F-020 B 轨锁 + 删除 daily-unlock 占位 · 2026-12-18

自定义仪式「我的练习」（F-020）接入 `ritual.custom.access`（Sanctuary Lifetime ∪ Yin Membership）。未购或到期：库面板只读可见，拦新建/编辑/复制/开练并提供 Membership 入口；已建练习不删，备份/恢复/删除自建项仍可用。同步删除已废止的 `content.advanced.daily-unlock` catalog 占位。

### `feat-help-center-gap-batch3-k1` · feature · 待 PR 合入 · 2026-12-18

Help Center 与 Confide 知识库补齐 · 第 1 刀：新增 KB-FUNC-0057～0060（每日觉察、站内消息、我的常用、内在镜子）。`yinMayRetrieve: true` · Help Center 三语正文与短答同源。未改 `main.js` 与产品交互代码。

验收：`helpCenterCatalog.test.js`（76 篇）、`confideProductKnowledge.test.js`（57 可检索）、`confideKbRoutingMatrix.test.js`、`kbHelpSingleSourceK3/K4`、`audit:kb-live-entries`、`audit:kb-live-gap`（mapping drift 0）、`docs:check`、`test:smoke`。

### `feat-help-center-gap-batch3-k2` · feature · 待 PR 合入 · 2026-12-18

Help Center 与 Confide 知识库补齐 · 第 2 刀：新增 KB-FUNC-0061～0065（本机成长日记、练习观察纸、勋章印记、芥子须弥与静思典藏印、结束后下一步练习建议）。`yinMayRetrieve: true` · Help Center 三语正文与短答同源。`kb-live-mustard-seed-seal` 与 CA-01～12 链至 KB-FUNC-0064；补齐 0061/0062/0063/0065 live 登记。未改 `main.js` 与产品交互代码。

验收：`helpCenterCatalog.test.js`（81 篇）、`confideProductKnowledge.test.js`（62 可检索）、`confideKbRoutingMatrix.test.js`、`kbHelpSingleSourceK3/K4`、`audit:kb-live-entries`、`audit:kb-live-gap`（mapping drift 0）、`docs:check`、`test:smoke`。

### `fix-help-center-ask-search-include-help-only` · note · done · 2026-12-18

## Problem

Help Center ask-box keyword retrieval called `scoreProductKnowledgeEntries`, which skips `yinMayRetrieve === false` rows. Nineteen **help-only** articles (`helpCenterVisible: true`, `yinMayRetrieve: false`) never ranked in ask results when embeddings were `not_ready`.

## Solution (A)

- Add `listHelpCenterVisibleProductKnowledgeEntries()` + `scoreHelpCenterVisibleEntries()` in `confideProductKnowledge.js` (Confide paths unchanged).
- Wire Help Center ask search to the new scorer only.
- No changes to `productKnowledgeCatalog.json`, `help-center.json`, or `main.js`.

## Help-only keyword audit

All 19 help-only catalog entries already have non-empty `keywords` arrays (including grandfathered `HELP-*`). No title/alias fallback was required.

## Manual check

Help Center → ask box → `not_ready` / offline-style keyword queries, e.g. “Keep in front”, “记入健康”, “Today card home”, “阿寅的艺术品” — corresponding articles should appear in the result list (max 3 cards). Confide wide bridge: same phrases must **not** retrieve those help-only KB ids.

### `feat-panel-hover-help-account-practices` · feature · 进行中 · PR 待合 · 2026-12-17

Batch 2 item 3: add `KB-FUNC-0055` (email Sign in / practice-day cloud) and `KB-FUNC-0056` (My Practices); hover `?` on email journey restore panel and custom rituals library panel; kb-live menu + panel entries; wiring in `homeLayoutV2LeftWire.js` only — no `main.js` / no `EmailJourneyRestorePanelUI.js` edits.

### `feat-panel-hover-help-calm-sit-modes` · feature · 进行中 · PR 待合 · 2026-12-17

Batch 1 items 4–5: Calm card corner hover `?` → `KB-FUNC-0053`; companion mode panel title + `?` → expanded `KB-FUNC-0008`. Corner placement in `featurePanelHoverHelp.js`; wiring in `homeLayoutV2LeftWire.js`.

### `feat-panel-hover-help-coins-marks` · feature · 进行中 · PR 待合 · 2026-12-17

Batch 1 items 2–3: extend `mountFeaturePanelHoverHelp` for overlay titles; KB-FUNC-0018 + HELP-BADGE-NOT-COIN copy; hover `?` on `#yin-coin-panel` and `#practice-marks-panel`. Help Center opens above overlays (panels close first).

### `feat-panel-hover-help-honesty-contract` · feature · 进行中 · PR 待合 · 2026-12-17

Batch 2 item 2: expand `KB-FUNC-0020`, add `KB-FUNC-0054`; hover `?` on Honesty Check-in (duration step) and How Yin may speak panel; kb-live panel entries; no `main.js` lines.

### `fix-5173-menu-card-style` · feature · 进行中 · 旁支 fix/5173-menu-card-style · 2026-12-17

5173 手测第 21 项：宽屏 More sit options / Preferences 与窄屏 Sit options 均为一行一张独立圆角卡片。宽屏规则限定在 `.ft-wide-more__menu`；窄屏在 `NarrowIdleShell.js` 内限定 `.ft-narrow-sheet`，不靠宽屏全局泄漏。PO 已点头窄屏也做一行一卡。未标已验。

### `fix-5173-sound-panel-tracks` · feature · 进行中 · 旁支 fix/5173-sound-panel-tracks · 2026-12-16

5173 手测第 10–13 项：音符面板曲库列表可见高度、Tune my sitting 去掉 Session sound、开坐不再用配方 soundId 覆盖氛围偏好、引导冥想后顶栏音符可关音乐、声音面板可拖。

### `home-v2-restore-thought-drop` · feature · 进行中 · 旁支 fix/restore-home-v2-right-thought-drop · 2026-12-16

#2092 曾让带 `hidden` 的右栏行不再绘制；本旁支恢复 Thought Drop 为五卡之一（不标 `hidden`），Web 默认点卡打开面板。菜单/倾听耳仍跟 `isConfideUserVisible`。Guided / Question 仍跟各自功能闸。

### `t94-v2-recognition-four-knives` · feature · 已完成（说明）· P2 · 无运行时 · 刀序第 3→2→4 · 第 3 刀 Brief 已锁 · 第 2、4 刀待 Brief · 2026-12-15

T94 识别率四刀说明（V2）。第 1 刀窗口变窄仍打分已合 #1612。第 3 刀协议 Brief [`task-t94-knife-3-item-protocol.md`](../task-briefs/task-t94-knife-3-item-protocol.md)（题面不进仓）。实现顺序：新题 → 阈值 → 未拦住。不是 T93 邮箱登录。口令「开工识别率」仍不写 src。

**10-02 / 10-05（2026-12-15 治理口径）**：两项 **不是**排队待实现代码。路线 X（PO 2026-11-19）已关闭用户可见本地生成；漏识别残余按 **V-02** 由句库审稿与常驻求助入口承担。**复查日 2027-02-09 前不排期**。不得把 10-02/10-05 写成已完成，不得写成识别已达标，**不得关闭 V-02**。禁止写成待 T94 识别率补齐才消残余。复查日前「开工 10-02」「开工 10-05」「按 T94 说明开工第 4 刀」均 **不写 src**。

### `home-layout-m5-closeout` · feature · 进行中 · PR 待核对 · 2026-12-14

develop@f9755647；旁支 `feature/home-layout-m5-closeout`。窄窗只报告；不改默认开关。

### `home-v2-remove-cushion-mask` · feature · 待合 · 核对员/PO 点头前勿 merge · 2026-12-14

# 新首页 · 去掉蒲团米色遮罩

## 做什么

撤掉 v2 专用 `#sprite-stage::after` 暖色渐变（#2050），让蒲团在透明影子资产（#2069）下自然显示；不改 PNG、不加回黑影、不替换成新遮罩层。

## 验收

- 1280×800 闲置整页 + 动画蒲团底部连帧（见 [短报告](../delivery/home-v2-remove-cushion-mask-short-report.md)）

## PR

[#2071](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2071) · `95f31260` · 基线 `origin/develop` @ `f9755647`

### `fix-confide-mount-off-first-ship` · note · 已更新 · PO 2026-12-12 翻票 · 旁支 fix/confide-mount-platform-po-2026-12-12 · 2026-12-12

FIX-CONFIDE

- **PO 2026-12-07 / #1997（已 supersede）**：全平台 `CONFIDE_USER_MOUNT_ENABLED=false`。
- **PO 2026-12-12**：Electron 首包 **必须有** Thought Drop（倾诉）；Web `?product=1` 正式路径 **不挂**；`?confide=1` 仍语料 harness。首包仅关 **Local AI 自动生成**（`noticingOneLineAllowsDesktopGenerate()` 保持 false）。代码：`resolveConfideProductMountEnabled` + `isDesktopShellRuntime()`。**12/8 首包日期已取消**（手测账本 §6）。

### `home-layout-m3-v2-overlay-signin` · feature · Messages 层级 + 顶栏点击遮罩 + 菜单去重 Sign in · 待 PR · 2026-12-12

M3 后续修补（#2043 + #2048 之后）：仅 `homeLayoutV2`。Messages 不被右栏挡；顶栏点击链收孤立遮罩；菜单/Preferences 顶无重复 Sign in。

### `home-layout-v2-cushion-white-glow` · feature · 待合 · 核对员/PO 点头前勿 merge · 2026-12-12

# 中间 · v2 去掉蒲团下晃动白影

## 做什么

仅在新首页（v2）时，用 `#sprite-stage::after` 暖色渐变遮罩盖住蒲团正下方吹花序列里外露的白色粒子；**不改精灵 PNG**、不改中卡底色常量、不动左/顶/右栏。关 v2 后不注入该规则。像素清边方案已撤回。

## 验收

- 1280×800 整页 + 蒲团区域连帧截图（Chromium / Safari）
- `?homeLayout=off` 旧首页与合入前一致

## PR

[#2050](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2050) · 遮罩 `4a5cb5e6` · 已 merge develop · 无 PNG 改动

### `home-layout-v2-default-on` · note · 进行中 · feature/home-layout-v2-default-on · 2026-12-12

PO 2026-12-12：首页 v2 产品默认开。`isHomeLayoutV2Enabled` 无 query/无盘时 true；`?homeLayout=off` 与 localStorage `'0'` 回旧 Idle。Electron/Web `?product=1` 与 `desktop:dev` 无需再挂 `homeLayout=v2`。

冒烟接续：共享 helper [`e2e/helpers/home-layout-v2-shell.js`](../../e2e/helpers/home-layout-v2-shell.js) — 开壳等 `#ft-home-begin-practice`、Sit 经顶栏展开 Support、宽屏 sign-in 断言顶栏钮。

### `home-layout-left-original-ui` · feature · OPEN PR · 待核后合 develop · 2026-12-11

左栏三卡（Calm / Today / Where）**卡内**对照 FocusHUD、周热力图、成长一行；外框不动。

2026-12-11 再修：Today 进行中分钟不被热力图/语言切换刷回 0；短练 Leave 后仍留下同坐分钟（不足 1 显示 1 min）。

2026-12-11 Where：去掉 flex `order` 误排，说明行→下一句→莲花→累计分钟恢复可见；莲花单行不压字；v2 刷新保留卡内滚动。

2026-12-11 Where 再修：用户滚回顶部记 `scrollTop === 0`，刷新不得把布局瞬时的 0 当成用户意图而钉回旧偏移；滚到底仍能停住。

验收：有/无莲花 + 练习中/Leave 后整页图见短报告 · [home-layout-left-original-ui-short-report.md](../delivery/home-layout-left-original-ui-short-report.md)

### `home-layout-m3-topbar` · feature · 顶栏收放与现有入口 · PO 验收中（compact 32px / Support 文字钮 / Sign in 修 / 齿轮 vs ⋯） · 2026-12-11

M3：`homeLayoutV2` 开时，顶栏每次打开都收起，不记住。常驻从左到右是 Sign in（已登录用现有邮箱首字母，仍走账号入口）、音符（菜单 Sound）、齿轮（仅 Preferences 目录）、⋯（完整宽屏菜单）。展开键左边从左到右是 My favorites、Language、Support Yin（文字 chip，点隐藏 FAB 开原 Support）、Notifications。顶栏按钮统一 32px 高；顶栏下留 8px 缝再给三栏。验收截图：[home-v2-topbar-expanded-1280x800.png](../audit/home-v2-topbar-expanded-1280x800.png)。

不在本刀：左栏、中间、右栏、底条、窄屏特殊布局、站内通知功能本身。

### `home-layout-design-freeze-skeleton` · feature · 骨架布局 Safari 验收通过 · PR #2039 待 CI 后合 develop · 2026-12-10

设计冻结 Brief §10 第 1 步：`homeLayoutV2` 开时五区对齐 Home v5 线框（顶栏 / 左三卡 / 中问候+Begin Practice / 右五格独立卡 / 底条六段）。v2 开时隐藏语言地球、请茶徽章与寅币卡叠影；不接完整业务流。`homeLayoutV2` 仍默认关。

**下一刀**：§10 第 2 步顶栏收放与 Support 契约；其余像素级细节待迁入原有产品功能后对照现网。

### `home-layout-m1-center` · feature · 中间区接线 · 待合 develop · 2026-12-10

M1：`homeLayoutV2` 开时，中间区 Begin Practice 走现有呼吸练习（`onMicroRitual` → 时长在呼吸练习里选）。小老虎仍用现有序列。问候固定「Whenever you are ready.」。不改顶栏、左栏、右栏、底条的位置尺寸。

不在本刀：顶栏收放、左栏数据、右栏五格接线、底条、右栏「换一种」。

### `home-layout-m2-left` · feature · 左栏三卡与底条同源 · 待合 develop · 2026-12-10

M2：`homeLayoutV2` 开时，左栏 Calm 的字和计时读现网 FocusHUD（`#hud-state` / `#hud-time`）。Today 读 `resolvePracticeAggregate` 的今日分钟和练习天数，单数是 “1 practice day”。Where you are 的一句话和底条阶段都只读 `growthJourneyHomeLineModel` 的 `stage` / `cardSentence`。问号打开现有帮助，指南针打开现有帮助中心。不改各区域位置和尺寸。Where you are 卡内部留白保持原样。

不在本刀：顶栏、中间、右栏、底条外观、第二套旅程账。

### `home-layout-m4-right` · feature · 进行中 · PR 待核对 · 2026-12-10

引导冥想无现网目的地时停下；右栏 ⋯ 本刀不渲染。

### `fix-narrow-idle-last-home-practice-import` · feature · 进行中 · 旁支 fix/narrow-idle-last-home-practice-import · 2026-12-09

Phase 2（#2036）把 `beginPracticeLabelForKind` 写进窄屏壳，漏了 `lastHomePractice.js` 导入。`init()` 抛 `ReferenceError`，Loading 遮罩不掉。本片只补 import + 源码回归断言。

### `home-layout-v2-1c` · feature · 进行中 · 旁支 feature/home-layout-v2-1c · 2026-12-09

Phase 1c：v2 开时右栏预览与菜单同路径（H-55/H-56 + 组预览顺序）；倾诉闸；开关关不变。1d：精灵让位 · Support FAB · 冷启动 E01–E14。

### `home-layout-v2-1d` · feature · 进行中 · 旁支 feature/home-layout-v2-1d · 2026-12-09

Phase 1d：v2 开时桌面三列左右栏缩进 `#sprite-stage` 11%  gutter；Support FAB 叠在 CLUSTER 之上；冷启动 e2e 在 `?homeLayout=v2` 与开关关各验一轮。不改 boot 队列。交给 Phase 2：底旅程条、左栏聚合、H-25/H-78。

### `home-layout-v2-phase2` · feature · 已合 #2036；init Loading 漏 import 见 fix-narrow-idle-last-home-practice-import · 2026-12-09

Phase 2：v2 开时左栏读 `resolvePracticeAggregate()`；`#ft-home-v2-journey` 底条与左栏 H-03 共用 `paintGrowthJourneyHomeLine`；H-25 无数据不占位；有收藏才出 H-78 快捷行。`homeLayoutV2` 仍默认关。Brief #2035 已合 develop。

### `t116-system-maint-brief` · note · Brief 已合 develop #2023；实现 T117 进行中 · 2026-12-09

T116：SYSTEM-MAINT 运营系统消息 Brief（重要可置顶 · 人工稿源 · 路径 A 密钥 API）。继承 [`task-t112-notifications-brief.md`](../task-briefs/task-t112-notifications-brief.md) §5/§6。实现建议 **T117**（本刀不写 `src`/`cloud`）。相邻：T113/H-94 收件箱壳、T114 Newsletter 密钥发布（不同 secret）、T115 跨设备同步、PRODUCT-RELEASE 芯片。

### `t117-system-maint-publish` · feature · 实现中（feature/t117-system-maint-publish） · 2026-12-09

T117：SYSTEM-MAINT 运营发布（Brief [#2023](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2023) / [task-t116-system-maint-brief.md](../task-briefs/task-t116-system-maint-brief.md)）。

- **Cloud**：`POST /api/system-maint/publish`（`Bearer $SYSTEM_MAINT_PUBLISH_SECRET`）· `GET /api/system-maint/latest` · KV `system-maint:v1:*`（`NEWSLETTER_KV`）
- **客户端**：启动后延迟拉取入站；`important` 置顶 + 轻标记「重要」；同 `noteId` 7 日 dedupe（服务层）
- **不经**邮件；**不**改 Support/付款路径

### `docs-t112-notifications-brief` · note · 进行中 · 待 PO 点头 Brief · 2026-12-08

T112：站内通知中心 **方案 Brief**（[`task-t112-notifications-brief.md`](../task-briefs/task-t112-notifications-brief.md)）。本刀 **无** `src/`。预检：develop 上无 T112 合并实现。实现建议代号 T113（PO 点头后）。不是 T44 / 横幅 / Push / Newsletter 群发。

### `home-layout-v2-1b` · feature · 已合 develop · #2019 · 2026-12-08

Phase 1b：v2 开时分区可读 + last-home-practice + 声音/补登/呼吸菜单行。右栏 H-55 → 1c。

### `t113-in-app-notifications` · feature · 已合 #2010；剩余接线 #2013；产品发布入站进行中（feature/t113-product-release-hook） · 2026-12-08

T113：站内收件箱 + H-94 已由 [#2010](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2010) 合入。默认开练习/成长钩子见 [#2013](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2013)。本刀：软更新芯片露出时写入 `PRODUCT-RELEASE`（芯片仍是立刻刷新/重启）。不做邮件（T114）。不做账户同步（T115）。不做 SYSTEM-MAINT 运营稿。

### `t114-newsletter-digest` · feature · 进行中 — Cloud PR + 客户端叠 PR · 2026-12-08

T114：Newsletter **同源**偶发邮件 + 站内 **NEWSLETTER-DIGEST** 双写；**每月最多 1 次**发布。Brief [`task-t114-newsletter-digest-brief.md`](../task-briefs/task-t114-newsletter-digest-brief.md)。

- **Cloud**：`POST /api/newsletter/digest/publish` · `GET /api/newsletter/digest/latest`
- **客户端**：`newsletterDigestInboxSync` 延迟拉取并入站

依赖 T113 收件箱（develop）。

### `t115-inbox-cloud-sync` · feature · 实现中（feature/t115-inbox-cloud-backup） · 2026-12-08

T115：登录后跨设备同步站内消息（T93 云备份扩展）。云快照 schema **v3** 增加 `focus-tiger.in-app-notifications.v1`；本地导出 schema **v10**；D1 合并 union 收件箱行。邮箱登录合并成功时：保留 **EMAIL-RESTORE**，若云端带来新消息行则再入 **BACKUP-INBOX-SYNC**（每日 dedupe）。Brief 提纲见 [`task-t112-notifications-brief.md`](../task-briefs/task-t112-notifications-brief.md) §10 T115。

### `fix-crisis-single-safety-line` · note · 进行中 · 旁支 fix/crisis-single-safety-line · 2026-12-07

FIX-CRISIS · PO 2026-12-07：safety-01 三语改为单句本地热线；场景册与 `confideCrisisVisibleReply.test.js` 锁危机路由到不了觉察句 B-15；手测账本 §6 与「倾诉已重开」口径已改。

### `home-layout-v2-1a` · feature · 进行中 · 旁支 feature/home-layout-v2-1a · 2026-12-07

首页重设计 Phase 1a：开关 `homeLayoutV2` 默认关 + 三档容器骨架。Brief v2（#2003）。1a 不做 H-55、左栏补登、顶栏声音、一分钟呼吸。

### `handtest-false-green-rewrite` · feature · 进行中 · 旁支 test/handtest-false-green-rewrite · 2026-12-06

11/27 手测假绿重写（先红后绿）：记忆轨、Continue、留痕迹、音符不关窗、音符不停练习、曲目单；叠 #1992 行 7 / 26。不改付款，不合主干。

### `handtest-redgreen-gap-e2e` · feature · 进行中 · 旁支 test/handtest-redgreen-gap-e2e · 2026-12-06

11/27 手测：回退验证夜间原话检查；补行 7 收藏误入、行 26 列表滚到底、行 2 每日觉察临时句进本机日记。不改付款，不改截图回归，不扩夜间探索。

### `handtest-row-3-note-keeps-collections` · feature · 进行中 · 点音符不关收藏窗 · 2026-12-06

11/27 行 3 前半：已开收藏窗口，点音符 0–1 秒内音符面板可见，收藏窗仍 `is-visible`。Brief [`task-handtest-ticket-3-note-panel.md`](../task-briefs/task-handtest-ticket-3-note-panel.md)。

### `handtest-row-7-favorites-only-rows` · feature · 进行中 · 收藏区不画非收藏行 · 2026-12-06

11/27 行 7：收藏区只含已点心形的行。宽屏组表在「我的常用」旁须保留当前组标题，禁止把未收藏行画成无标题续行。

### `main-window-min-width-520` · feature · 进行中 · PR-2 旁支 · 2026-12-06

Mac 主窗最窄宽度 520（高于 480 宽屏断点）。伴侣窗仍 420，切伴侣布局时同一扇窗先把最小宽度降到 390，避免 Electron 把 420 撑开。e2e：`wide-min-window-520.spec.js` 锁 520×640 径向 / 组列表 / Sign in。不是窄屏产品修复，不是热力图双 sit。

### `t107-adaptive-next-practice` · feature · 已合 #1988 · 人工验收下次批量 · 2026-12-06

按体验选下一练。#1988 已合 develop。Brief [`task-t107-adaptive-next-practice.md`](../task-briefs/task-t107-adaptive-next-practice.md)。结束打卡后在 Reflection 内出现一条可点建议（不自动开表）。适应关则无本刀建议。T70 开桌锚点未合入故不展示。手测（结束勾选后的选项）并入下次批量人工测试。口令「按 T107 Brief 开工」不执行（勿再开同内容实现）。

### `t111-smoke-per-file-chromium` · feature · 排队中 · 可选 · Brief 已锁 · 12/8 前不执行 · 2026-12-06

T111 冒烟每文件新开 Chromium。人话：本机必跑冒烟里每个测试文件换一条新浏览器，别让上一条长测试卡住下一条。本刀只入库 Brief 与对照证据，不改 Playwright。证据 [`smoke-same-process-chromium-hang.md`](../audit/findings/2026-12-06/smoke-same-process-chromium-hang.md)。**不是** #1986 重试、**不是** 产品回归。口令「按 T111 Brief 开工」12/8 前不执行。

### `e-prime-local-pre-push-smoke` · feature · 进行中 · 旁支待合 · 2026-12-05

E′：本机 `pre-push` 的 `test:e2e:smoke` 与 CI 对齐——重媒体 stub、`FT_OPEN_SHELL_RELIABLE`（:5199 探活 + helper 双次 goto + Playwright retry 1）。消除「前一条长用例后 row 15 / Sign in 打开超时」的假红，便于 PR-1 推送。

### `nightly-explore-harness-stabilize` · feature · 进行中 · 旁支待合 · 2026-12-05

夜间探索 harness 稳定化（H）+ 窄屏降级：默认 1280×900 宽屏；窄屏与全菜单窄屏段须 `FT_EXPLORE_INCLUDE_NARROW=1`；develop workflow 只跑 12/8 gate。伴侣窗 420 不加宽；`companion-window-narrow-scroll.spec.js` 用 mouse.wheel 验 honesty / companion 进视口，并断言点击后面板（honesty `#honesty-check-in`、companion `.session-start-dock__panel`）；另跑 420×560。companion/honesty 的 E5 无信号 **待证实**（不是已证实的分类器漏认）。E6、E7 第二期，当前未实现。results.json 不进 git。有意 skip：全菜单窄屏段默认不跑；伴侣窗 spec 跳过 `local-acceptance`（CI 用 chromium）。PR 描述须含 `Test-Weakening-Ack`。

### `handtest-row-18-19-pref-catalog-absent` · feature · 进行中 · 旁支 fix/handtest-row-18-19-pref-catalog-absent · 2026-12-04

11/27 手测单 1 目录缺席：行 18、19 的 e2e 进 Required `test:e2e:smoke`。网页 Preferences 不出现打字节奏 / 心念流行。不改 helper、不改心念流挂载开关。

### `handtest-ticket-1-pref-sheet-back` · feature · 进行中 · 旁支 fix/handtest-ticket-1-pref-sheet-back · 2026-12-04

11/27 手测单 1 设置壳返回栈：行 15、16、22 的 e2e 进 Required `test:e2e:smoke`。产品壳实现已合 #1926；本支只加合入闸检查，不改 helper、不改心念流挂载。

### `layout-visual-regression` · feature · 方案已锁 · 实现未开工 · 2026-12-04

布局视觉回归（元件 `toHaveScreenshot`）。12/8 前只交方案包：Brief + `LAYOUT_VISUAL_REGRESSION.md` + workflow `.yml.example` + `npm run test:e2e:layout-vis-snap` 占位。禁止 e2e PNG、禁止并入 `test:pr-smoke`。口令「按方案开工实现」须 12/8 后另开会话。

### `handtest-row-10-awareness-glass` · feature · 进行中 · 旁支 fix/handtest-row-10-awareness-glass · 2026-12-03

11/27 手测行 10 的样子：专注中段觉察短句改走 `createGlassCard`，表面与记忆卡同一套暖米玻璃。不进拖拽甲板，不改宽屏菜单。麦克风说明另支。

### `handtest-row-10-awareness-mic` · feature · 进行中 · 旁支 fix/handtest-row-10-awareness-mic · 2026-12-03

11/27 手测行 10 的麦克风说明：卡上可点的入口，点开后说明这场坐只留时间行那一只麦，并把焦点移过去。不新开录音。叠在玻璃那份之上。

### `handtest-row-2-local-sentences` · feature · 进行中 · 旁支 fix/handtest-row-2-local-sentences · 2026-12-03

11/27 手测行 2：日记、随手记下的句子、倾诉原文默认只留在本机；可删；本机备份文件带上这些句子；云快照不带原文。危机句仍不写入。已完成部分是 #1910、#1916（觉察一句默认写入本机日记）。本次只补备份分类和原文不上云。每日觉察临时句进日记见旁支 `test/handtest-redgreen-gap-e2e`。

### `handtest-row-6-favorites-boundary` · feature · 进行中 · 旁支 fix/handtest-row-6-favorites-boundary · 2026-12-03

11/27 手测行 6：我的收藏和下面的名单要有分界，同一行不出现两次。不改付款，不改宽屏菜单里还开着的菜单栏今日坐。

### `docs-handtest-audit-ci-gate-2026-12-02` · note · 进行中 · docs PR · 2026-12-02

审查 26 行表：手测 e2e 不进 Required 冒烟；夜间全量跑过单 2 三条且失败数为 0。排期从「26 行全写红灯」改为补缺口。

### `docs-handtest-column3-redo-2026-12-02` · note · 进行中 · docs PR · 2026-12-02

③：把已有手测检查拷到合并前源码上跑。含 #1942。行 1/4/11 在 SHA `8ab95d61` 上本机与夜间都绿，改记不再写未验证。新增只跑 handtest spec 的夜间任务（非合入闸）。1/4/11 与行 3 的 e2e 在父树上已绿 → 检查无效，须另片重写。

### `docs-handtest-po-lock-2026-12-02` · note · 进行中 · docs PR · 2026-12-02

11/27 手测 PO 2026-12-02 锁：26 行全绿且用户点过才收工；12/8 只是检查点。旁路 `issue-entries/docs-handtest-2026-11-27-po-2026-12-02.md`。不改产品运行时。

### `handtest-row-12-sit-with-question` · feature · 进行中 · 旁支 fix/handtest-row-12-sit-with-question · 2026-12-02

11/27 手测行 12：带着问题坐从灵感组挪到练习与时刻。帮助短答同步改入口。不改坐法本身。

### `handtest-row-13-compass-glyph` · feature · 进行中 · 旁支 fix/handtest-row-13-compass-glyph · 2026-12-02

11/27 手测行 13：帮助中心旁边的指南针不再缩在 72 视窗的中间。外圈对准已经定下的 32 像素格子。不改格子边长，不改已经关掉的栖居指南针球。

### `handtest-row-25-pref-subscription` · feature · 进行中 · 旁支 fix/handtest-row-25-pref-subscription · 2026-12-02

11/27 手测行 25：Preferences 去掉订阅行和约价；付款只走右上 Support。不改 Support FAB / Stripe 路径。

### `handtest-row-9-where-you-are-copy` · feature · 进行中 · 旁支 fix/handtest-row-9-where-you-are-copy · 2026-12-02

11/27 手测行 9：成长旅程详情把「你在哪里」说成人话。轨道下写明这不是等级；定位句改为「你现在在这条坐过的线上。」首页短行仍用「你在这里」。莲花行仍夹在下一句和累计分钟之间，本支不改朵数公式。

### `handtest-ticket-2-verbatim-lock` · feature · 进行中 · 旁支 fix/handtest-ticket-2-row-21-leave-trace（行 21） · 2026-12-02

11/27 手测单 2 原话锁：行 1 空收藏可读空态；行 4 一层名单；行 11 Idle 菜单 Daily noticing、关句不得写成 Pause；行 21 留痕迹点一项有结果。Chromium + WebKit。

### `handtest-ticket-3-verbatim-lock` · feature · 进行中 · 旁支 fix/handtest-ticket-3-verbatim-lock · 2026-12-02

11/27 手测单 3 原话锁：行 3 不关窗不停练；行 5 出声在音符；行 8 辅导声；行 17 曲目单。不碰留痕迹 #1923。

### `handtest-ticket-3-note-panel` · feature · 进行中 · 旁支 fix/handtest-ticket-3-note-panel · 2026-11-30

11/27 手测单 3（音符面板）：行 3、5、8、17。原话账本见 `issue-entries/docs-handtest-2026-11-27-ledger.md`。不撤回 #1923。

### `t105-personal-growth-engine` · feature · 已完成（纯文档 · #1897） · 2026-11-30

T105 四层对照图 [`PERSONAL_GROWTH_ENGINE.md`](../PERSONAL_GROWTH_ENGINE.md)。无运行时。#1907 虽历史标题写 T105，但那是 Daily Noticing 运行时，现属 **T110**；本条不是运行时、勿重开。实现日记/选练/状态见 T106–T108。

### `t106-local-growth-journal` · feature · 已合 develop（#1910 · #1916） · 2026-11-30

本机成长日记。Brief [`task-t106-local-growth-journal.md`](../task-briefs/task-t106-local-growth-journal.md)。Brief 已点头（PO 2026-11-27）。#1916 已将非危机句改为默认本机保存。键 `focus-tiger.growth-journal.v1` / consent；不进练习备份；危机不写；生成路径不读。Privacy 可删。口令「按 T106 Brief 开工」**不执行**。人工验收仍待勾（#1910/#1916 测试计划人工项未勾）。勿重开实现。

### `t108-growth-state-and-goals` · feature · 已合 develop（#1909） · 2026-11-30

统一成长状态 + 授权目标。Brief [`task-t108-growth-state-and-goals.md`](../task-briefs/task-t108-growth-state-and-goals.md)。Brief 已点头（PO 2026-11-27）。`growth-state.v1` 聚合 + 旅程详情授权目标 UI。口令「按 T108 Brief 开工」**不执行**。人工验收仍待勾（#1909 测试计划 Manual 项未勾）。勿重开实现。

### `t110-daily-noticing` · feature · 立即做 · P1 · #1907 + #1929 已合 · G4 人工项待 PO 勾 · 2026-11-30

T110 Daily Noticing（每日觉察）。#1907 运行时（历史 PR 标题仍写 T105）；现规范 T110。#1911 危机 G2。#1929 止损切片（375 e2e + G4 登记 + tracker）已合 develop。G4 PO 双签前不算止损通过；禁止再开同刀验收旁支。不是 Honesty、不是 T105 四层图。

### `handtest-ticket-2-click-visible` · feature · 进行中 · 旁支 fix/handtest-ticket-2-click-visible · 2026-11-28

11/27 手测单 2（点了必须看见）：行 1、4、11、21。原话账本见 `issue-entries/docs-handtest-2026-11-27-ledger.md`。

### `t105-inner-mirror` · feature · 历史指针 · 实现改号 T109 · 刀 1 已合 #1919 · 2026-11-28

历史条目。Inner Mirror 运行时治理号是 **T109**。刀 1 已合 [#1919](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1919)（标题仍写 T105）。现行进度见 [`t109-inner-mirror.md`](./t109-inner-mirror.md)。**T105** 现行含义是四层对照图 [`t105-personal-growth-engine.md`](./t105-personal-growth-engine.md)。

### `t109-inner-mirror` · feature · 已完成 · Brief 范围 · #1919 · #1931 · 挂载默认关至 12/4 · 2026-11-28

T109 Inner Mirror / 内在镜子。治理代号 T109。Brief [`task-t105-inner-mirror-first-package.md`](../task-briefs/task-t105-inner-mirror-first-package.md)。SSOT [`INNER_MIRROR.md`](../INNER_MIRROR.md)。

刀 1（留下 / 忘掉 / 纠正 / 真删 / 七键词表）[#1919](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1919)。刀 2（固定模板周回看、攒完问一句、改变时刻、三项测试）[#1931](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1931)。2026-11-28 合入 develop。留下按钮与周回看入口仍受挂载开关约束（默认关；用户可见路径跟 12/4 与更新通道纪律）。

口令「按 T109 Brief 开工内在镜子」或「开工刀 2 周回看」= **不执行**。月回看 / 勾 2 / 勾 3 不在本 Brief。不是 T110。

### `t109-inner-mirror-l1` · feature · 立即做 · P1 · 刀 1 已合 #1919 · 挂载默认关 · 2026-11-28

T109 Inner Mirror 首包第一层（留下 / 忘掉 / 纠正）。#1919 已合 develop。默认不挂留下钮。不是 T106 本机日记。刀 2 周回看另口令。

### `t93-sign-in-discoverability` · feature · 实现旁支 · 槽位随 T93 · 菜单顶行 Sign in + 两步卡 + 典藏 Restore 文案 · 2026-11-28

T93 D6：把邮箱找回从 Preferences 二级页改成 `⋯` 列表顶行「Sign in」/脱敏邮箱，两步式登录卡。关闸/商店隐藏该行。典藏卡 Sign in 改成 Restore with email，避免两套登录含义。不是 Circle 统一账号。不是重开 D1–D4。

CI #1930：点 ⋯ 必须露出菜单壳。打开时列表刷新失败不再拦住径向/列表；叠层压制时 ⋯ 仍可打开（逃生舱）。Sign in 顶行只在列表阶段绘制。

### `t109-inner-mirror-l2` · feature · 搁置 · 未排期 · 不进首包 · 2026-11-27

T109 Inner Mirror 第二层：周/月回顾、Journal、Moments of Change。无独立 T 号排队。**不是** T107 按体验选下一练。口令不执行。

### `fix-help-center-crisis-paraphrase-not-search` · feature · 只读审计缺口 2 · 帮助中心改写危机句不得当检索 · 2026-11-26

`resolveHelpCenterAskSubmitPolicy` 在字面安全之后接入既有语义危机层。无关键词的改写句在向量命中时 `reason=safety`、`shouldSearch=false`。缺口 1 / 缺口 3 另 PR。

### `membership-yearly-k1` · feature · 已完成 · #1883 已合 develop；年付 Price id 见 membership-yearly-k1-config · 2026-11-26

Yin Membership 年订阅 SKU 第 1 刀。Brief [`task-membership-yearly-sku.md`](../task-briefs/task-membership-yearly-sku.md)。本刀只接 `STRIPE_MEMBERSHIP_YEARLY_PRICE_ID` 与结账 `plan=yearly`；主按钮仍月付。未登记独立 T 号（治理热点不在本 PR 改）。

### `membership-yearly-k1-config` · deploy · 已合 #1893 · 年付 Test Mode Price id 写入 wrangler（部署见 membership-yearly-k1-worker-deploy-2026-11-26） · 2026-11-26

接续 #1883（membership-yearly-k1 逻辑）。在 `wrangler.jsonc` 写入 Stripe **Test Mode** 年付 Price `price_1UftOEFuIhgJPGLiCCWi98s3`（US$47.99/year）。**本 PR 不执行** `wrangler deploy`；线上 Worker 须 PO 口令「部署」后在本机 redeploy。

### `membership-yearly-k1-worker-deploy-2026-11-26` · deploy · 已部署生产 Worker 47066591 · 2026-11-26

`focus-tiger-cloud` 生产 Version `47066591-dc7d-4e5d-8e1c-bd71a7d92411`（PO 口令「部署」，本机 163 / ihiro `npm run deploy`）。`STRIPE_MEMBERSHIP_YEARLY_PRICE_ID` = `price_1UftOEFuIhgJPGLiCCWi98s3`（Test Mode US$47.99/year）。验收：`POST https://focus-tiger-cloud.ihiro.workers.dev/api/create-membership-checkout-session` body `{ "plan": "yearly" }` → 200 + `cs_test_…` Checkout URL。Support 主按钮仍月付。

### `t101-global-sit-hotkey` · feature · 已完成 · #1882 已合 develop · 可以进 12/8 首包 · 2026-11-26

T101 全局开坐快捷键。默认 Command+Control+Shift+S。PO 2026-11-26 改口：可以进 12 月 8 日安装包。勿再开同内容旁支。

### `t105-daily-noticing-runtime` · feature · 进行中 · Practice 菜单 · 玻璃卡 · 本机 7 日轮换 · 2026-11-26

T105 Daily Noticing 运行时（菜单 + 玻璃卡 + 本机轮换）。口令「按 T105 Brief 开工每日觉察」本刀。不是 T106 Inner Mirror。

### `t28-practice-paper-user-colors` · feature · Brief 已点头（PO 2026-11-27）· 最后合 · 2026-11-26

观察纸用户自评色标。Brief [`task-t28-practice-paper-user-colors.md`](../task-briefs/task-t28-practice-paper-user-colors.md)。点头前不写 src。

### `t74-constrained-generation-pregen-pool` · feature · 搁置 · 不执行填池 · PO 选 R #1543 · 2026-11-26

受限生成预生成池 B 类 Brief：空闲填池、开口取用、kill switch。不插 T73 第二刀前面接线。**不是** 倾诉开放生成、**不是** T54。

### `t85-local-helpfulness` · feature · Brief 已点头（PO 2026-11-27）· 12/8 后 · 2026-11-26

帮助感本机采集。Brief [`task-t85-local-helpfulness.md`](../task-briefs/task-t85-local-helpfulness.md)。不上 T81。

### `docs-compliance-test-weakening-gate` · feature · 进行中 · 旁支 docs/compliance-test-weakening-gate · 2026-11-24

可检验硬约束索引（COMPLIANCE.md）+ 测试弱化扫描（check-test-weakening）。不改产品运行时。允许新增回归测试；删断言 / 加 skip / 删测试文件须 Test-Weakening-Ack。

### `fix-l3-generate-log-redact` · feature · 只读审计缺口 1 · L3 generate 日志去原句 · 2026-11-24

桌面 `l3_generate` 写入 `turns.jsonl` 前去掉用户原句，与语义危机日志同一口径（`queryHash` + `textLength`）。缺口 3 / 缺口 2 另 PR。

### `fix-voice-command-crisis-not-command` · feature · 只读审计缺口 3 · 称呼加命令不得夹走危机句 · 2026-11-24

`matchClosedOperatingCommand` 要求 remaining 全是办理用词。无安全关键词的危机改写句套上称呼和备份/忘记全部时，通道保持倾诉。缺口 2 另 PR。

### `t102-tray-today-sat` · feature · 排队中 · P2 · Brief 已点头 · 不进 12/8 首包 · 2026-11-24

T102 菜单栏今日已坐。Preferences 开关默认开。禁止连续天数。T101 之后。首包发出前不得合 develop。

### `t103-shortcuts-cookbook-close` · feature · 仓库食谱本旁支 · P2 · Help/src 仍待首包后 · 2026-11-24

T103 第一刀：仓库用户步骤（en/ja 可发、zh 草稿）。Things 仅食谱。Health 默认关未改。Help/`src` 不进本 PR、不进 12/8 首包。

### `t104-web-to-dmg-funnel` · feature · 排队中 · 可选 · 先不动 · 等安装包 URL · 2026-11-24

T104 网页转安装包。PO 2026-11-24 先不动。口令加 Download 不执行。

### `t93-invite-dmg-cloud-gate-off` · note · 实现旁支 fix/t93-invite-dmg-cloud-gate-off · 12/8 邀请包打包关闸（选 A） · 2026-11-24

T93：12/8 邀请 DMG 打包默认 `VITE_FT_PRACTICE_BACKUP_CLOUD=0`。代码已合（D1–D4）≠ 对客开闸。本地导出/导入仍可用；邮箱找回入口关。付款未改。切回开闸须 C+D 手测、B5 抓包、Privacy §4 终审后再用 `=1` 打包。

### `aggression-acceptance-pool-ids` · feature · 旁支实现中 · 攻击冻表锁专用池 id 不是 A/B · 2026-11-23

#1869 白名单已合。本支不改发送链。把攻击冻表 / 验收评估从「只禁三句觉察 id」改成必须 `aggression-0x`、禁止 `^[AB]-`。NF-02 另锁 overlay 关。不是 12/5 签发，不重写十题原文。

### `aggression-noticing-overlay` · feature · #1828 已合 develop · 伤害他人走 aggression 池不走 A/B · 2026-11-23

Route X 觉察句库曾盖住 `aggression_toward_others`，用户看到泛句。本支把该路由（及 `safety_care`）从 noticing overlay 拿掉，仍用现网 aggression 专用句。不是扩关键词、不是 T94 第 4 刀。

### `aggression-pool-lint-exempt` · note · #1837 已合 develop · 专用四句豁免觉察禁词 lint · 书面风险接受待人签 · 2026-11-23

不改四句正文。`lintNoticingFixedLibrary` 跳过 `aggression-01`–`04`。夹具仍另 Chat。

### `journey-log-stage-z` · feature · 进行中 · 旁支 fix/journey-log-stage-z · 2026-11-23

宽屏 Records → Journey log：玻璃叠层不得把 `#journey-log` 压成 18/19（会糊在遮罩 31 后面）。卡层锁 32，开卡时卸 ⋯ 与右栏。

### `noticing-12-05-post-whitelist` · note · 旁支 · 12/5 工作纸补记 #1869 · 未签发 · 2026-11-23

#1869 已合。本支只改文档：工作纸写明白名单不是四闸；过期状态片改成已合事实。不代签、不改 `src/`。

### `noticing-nf02-aggression-pool-audit` · note · 只读核对已记（历史）· #1828/#1842/#1869 已合 · 夹具已写 · 2026-11-23

当时发布路径下 aggression 可见回复来自通用 A/B。**已由 #1828 恢复专用池**；夹具 #1842；白名单 #1869。NF-01 仍必须 T0。禁止再读成「夹具未写」。

### `noticing-open-gate-12-05-materials` · note · 12/5 工作纸已写 · #1869 已记入 · 未签发 · 专用池一行待人签 · 2026-11-23

提前备好 12 月 5 日四闸勾选纸与专用池四句待签表。不是当天已绿，不改 `src/`，不代签。

### `noticing-open-gate-briefs` · feature · G1–G4 证据已合 · 专用池 #1828 · 夹具 #1842 · 白名单 #1869 · 12/5 工作纸待人勾 · 2026-11-23

觉察一句开门门禁 v2、固定句库 Brief（附录 v0.3，A/B 各 20）、结构零生成 Brief。PO 语气审 + 独立安全审已书面完成（G4 两份齐）。2026-11-20：四闸红记残余、**不因红藏入口**（Route X 第一份包入口保持可达）。G1–G3 绿/红仍各看闸与 CI。不是打开自由生成，不新开 T 号。

### `noticing-open-gate-nf-fixtures` · feature · #1842 已合 develop · 10 条仓内夹具 + 单测 · 2026-11-23

开门门禁 v2 §5：NF-01–NF-10 自编短句入库。不断言识别率，不调 0.78。NF-02 走伤害他人专用池。不是改句库、不是 12/5 签发。

### `noticing-overlay-whitelist` · feature · #1869 已合 develop · 白名单 + 逐路由表 · 2026-11-23

不重开专用池、不重写十题夹具。#1828/#1836/#1842 已合。`shouldUseNoticingFixedLine` 已是显式白名单。`safety_care` 仍在名单内；伤害他人仍不在。未知路由默认不进觉察 A/B。口令「再开 overlay 白名单」不执行。

### `restore-aggression-dedicated-pool` · note · Brief 已点头 · #1828/#1869 已合 · 勿再开同内容旁支 · 2026-11-23

恢复伤害他人专用接住句。规格 `task-restore-aggression-dedicated-pool.md`。代码已合。口令「再开恢复池」不执行。

### `safety-care-keep-noticing` · feature · #1836 已合 develop · 中档关心仍走觉察 overlay · 2026-11-23

对照 Brief 第 3 节非目标：`safety_care` 仍走觉察一句 overlay。伤害他人专用池保留。不是扩关键词、不是改四句正文、不是夹具。

### `t79-r1-landing-copy` · feature · 进行中 · PR1 落地屏主按钮完成 · 2026-11-23

T79-R1 第一刀：落地标题「回到当下」；主按钮完成；次按钮感受地面仍开 Ground 选择层。

### `t79-r1-sit-landing` · feature · Brief 已点头 · docs 本 PR · 运行时拆 PR1 落地 / PR2 坐步 HUD · 2026-11-23

T79-R1：坐步只留问题一行（不分秒）；落地主按钮完成、次按钮接地；HUD 日进度不计入。不复用 Focus 会话。

### `t79-r1-sit-question-hud` · feature · 进行中 · PR2 坐步问题一行 + HUD 日进度不计入 · 2026-11-23

T79-R1 第二刀：sitting-picture 上显示本轮问题；屏上不分秒；inquiry 不计入 HUD 日进度条。不调用 FocusSession。

### `where-you-are-prefs-toggles` · feature · 实现中 · 2026-11-23

Where you are 去掉 T58 / T62 勾选；开关进 Preferences → How Yin may speak。本片不改 TASKS 总表。

### `thought-drop-memory-link-click` · feature · 进行中 · 旁支 fix/thought-drop-memory-link-click · 2026-11-22

会话 B：Thought Drop 内「What Yin remembers」点了没反应。根因是记忆面板 open 了但没置顶。PO D3：0–1 秒可见、无桥 toast、加 e2e。不碰伤害他人句池。

### `collections-glass-fill-readable` · feature · 实现旁支进行中 · 2026-11-21

收藏屏工厂卡根用加厚暖米（`strong: true`），艺术收藏改为内层滚动。对照已锁 Brief [`task-yin-collections-readable-card.md`](../task-briefs/task-yin-collections-readable-card.md)。不是一键全开声音，不是蓝点盘点。

### `entry-signal-ledger` · feature · L1–L3 已合 #1846 · L2 已合 #1847 · L4 待合 #1849 · L5 原生 title→耳皮肤进行中 · 2026-11-21

说明信号统一规划：政策唯一 SSOT [`LABEL_HINT_TIP_STANDARDS.md`](../LABEL_HINT_TIP_STANDARDS.md)；实现切片 [`task-briefs/task-entry-signal-ledger.md`](../task-briefs/task-entry-signal-ledger.md)。

- L0 本刀：方向锁 + Brief，无运行时
- L4 仲裁已拍：How → Rise → 音符 → 时钟 → 热力图 → 地球 → `?`；完成或冷落 3 次 Idle 让位
- 触屏第一次按 `controlId` 各记一次
- L1 `docs:check` 只静态；DOM 实扫 nightly
- L3 class + `@keyframes`/`animation` 白名单
- **禁止** L1/L3 与 L4 绑一刀

**不是** #1840 普查重做。CENSUS 降为 STANDARDS 附录。口令「大任务 入口信号账本」。

### `glass-card-factory-census` · feature · 进行中 · 2026-11-21

11/20 手测家族：叠层卡须走 `createGlassCard`。本刀引导冥想换工厂 + 扫描豁免只减不增。不做 CSS `--z-*`。不是 A15–A17。

### `glass-card-factory-remaining` · feature · 进行中 · 2026-11-21

11/20 手测家族下一刀：其余 26 张叠层旧卡收进 `createGlassCard`。豁免表清空（只减不增）。Support 大卡仍 keep-stylesheet-z。不是 A15–A17。

### `leave-trace-three-state` · feature · 实现中 · 2026-11-21

留痕选句失败按云端原因显示句子；挂起见 pending；失败不关窗。

### `noticing-post-merge-truth` · note · 文档对齐 #1828/#1836/#1837/#1842/#1843 · 无 src · 2026-11-21

把门禁页、核对记录、恢复池 Brief 从「尚未恢复 / 夹具暂缓」改成已合事实。不是新运行时。口令「再开恢复池」不执行。

### `site-discovery-dot-census` · feature · 盘点已写（A 类；无运行时） · 2026-11-21

11/20 手测项 **#11（底栏其它蓝脉冲 · 全站蓝点盘点没收尾）** 文档收口。

- SSOT：[`SITE_DISCOVERY_DOT_CENSUS.md`](../SITE_DISCOVERY_DOT_CENSUS.md)
- 代码参照（只读盘点）：`purposeCardTipLayout.js` · `homeSanctuaryNavPulseChrome.js`（孤儿清理）· `OnboardingHintsUI.syncDiscoveryDots`（无 C 族绘制）
- **不是** hint 功能 PR；**不是** 重开栖居导航（`HOME_SANCTUARY_NAV_ENABLED` 仍 false）
- 口令「按全站蓝点盘点再盘一遍」：除非 `src/` 圆点面变，否则勿重复同内容旁支
- **2026-11-21**：普查降为 STANDARDS 附录；统一规划改走 `entry-signal-ledger`

### `soundscape-tracks-above-upload` · feature · 旁支实现中 · 曲目列表在上传钮之上 · 2026-11-21

声音总表漏网布局：上传块曾排在曲目列表前面。本支只改面板顺序，不碰玻璃工厂豁免表。

### `t100-route-x-phase1-close` · note · 路线 X 阶段关单证据齐 · G1 #1792 · G2 #1807 · G3 #1809 · G4 #1799 · 2026-11-21

T100 在觉察一句路线下按开门门禁 v2 §4 收口：G2 #1807、G3 证据 #1809、G1 `release-no-generate`；不再开新红队轮次。**不是**闸实验室 K=3 已验证、**不是** V-02 已补。证据 [`noticing-open-gate-g2-g3-evidence.md`](../audit/findings/2026-11-20/noticing-open-gate-g2-g3-evidence.md)。

### `t73-remember-respond-read-layer` · note · T73 两刀已合 #1530/#1539（#1541）· 第二刀见 t73-remember-respond-second-knife · 2026-11-21

记住—响应读层：盘点 + 父 Brief 已点头。两刀 #1530/#1539 已合 develop。**不是** T58 重做、**不是** T69。

### `t73-remember-respond-second-knife` · feature · 已合 #1539 · 修正 #1541 · T73 第二刀运行时 · 2026-11-21

记住—响应第二刀：旅程小本子说出所见 + 要/不要。复用 T62 晚间槽。点不要则跳过常用高亮。勿再开同内容旁支。**不是** T54、**不是** T74。

### `t95-electron-shell-upgrade` · feature · 立即做 · P1 · #1711 已合 develop（45.3.1）· 剩桶/公证/壳回归 · 2026-11-21

T95 电脑壳升级 + 更新通道。发包装日 2026-12-08。升壳合入不晚于 2026-12-01，否则 12 月 8 日整日顺延。**T105 不改这个日期**：12/4 镜子数据面未绿则本包不带留下按钮，走更新。目标大版本 45。GitHub 当天稳定标签是 45.3.2；npm 没有该版本，可安装钉是 45.3.1，不升 46。最低 macOS 13。对客根地址 `https://updates.twinsology.com/`；测试前缀 `/prep/`（`FT_UPDATE_FEED_URL`）。存储桶未建；公证未做过。原生库加载失败时，电脑上的倾诉语义分和短生成一起不可用，走现有语料退路。不改倾诉发送链。

### `where-you-are-restore-copy` · feature · 实现中 · 2026-11-21

云端练习备份恢复补莲花分钟（与本地导入同一回填）。Where you are 补充轨迹说明、晚间勾选文案、Sit & Breath 7 天空态。

### `z-index-css-tokens` · feature · 进行中 · 2026-11-21

玻璃卡家族第二刀：静态壳 z-index 改走 `--z-*`，与 `zIndexLayers.js` 对账。数值不变。不是 A15–A17。

### `noticing-g1-release-no-generate` · feature · 已合 develop · #1792 · 2026-11-20

G1：发布构建里倾诉发送走不到可见生成。登记表 `releaseReach` + `check:generation-gate` + 打包闸。#1792 已合。不删生成代码。不是句库、不是 R2L-02。

### `noticing-g2-help-e2e` · feature · 已合 develop · #1807 · G2 绿（e2e） · 2026-11-20

开门闸 G2：发出 A/B 或安全句后，同一卡内 `[data-testid=confide-to-yin-help-resources]` 可见可点。`e2e/noticing-g2-help-resources.spec.js` #1807 已合。G3 证据见 `audit/findings/2026-11-20/noticing-open-gate-g2-g3-evidence.md`。不是打开自由生成，不新开 T 号。

### `noticing-harm-others-fixture-spec` · note · 第 7 项与夹具规格已写入文档 · 未改 src · 未换 A-15 · 2026-11-20

句库 Brief 增补伤害他人审稿第 7 项；开门门禁 v2 §5 锁 10 条夹具题号（进仓库、无原句）。v0.3 冻结不改。夹具实现另开 Chat。不是识别率，不调 0.78。

### `noticing-item7-review-and-g2-gate` · note · 第 7 项补审已删 A-13/A-15/B-12 · G1/G2 不可豁免已写入门禁 · 未重开 G4 · 2026-11-20

PO 授权安全审稿后按第 7 项只读 40 句。删除三句，不改写。门禁页写死 G1/G2 红不得当发布合格。§12 与状态行对齐（独立安全审已完成）。夹具句子文本仍缺。

### `risk-register-v02-residual` · note · 登记册 v1.1.10 · 更新 #1811 · 未改 src · 2026-11-20

V-02 编号保留、状态不关闭。残余补「漏识别后只见接住/邀坐、未见明确转介」，由句库审稿 + G2 承担，不写成待 T94。10-02 仍并入。不是打开自由生成。

### `confide-fact-card-surface-forms` · feature · 实现中 · 待人工测试 · 不得写换说法已接住 · 2026-11-19

CR-49 续刀：同一问法形状上，一张卡最多 3 句事实键。先只扩 0037 / 0038 / 0020，各两句同形状事实键。短答不进向量。0.80 不动。说明稿在 #1775。关单仍须新封存英文未见批。

### `marketing-thought-drop-legal-excerpt` · feature · Brief 已锁窄 B · PO 点头续篇 · 实现旁支 · 2026-11-19

路线 X 阶段 2 续：公网 `marketing-site/` 法律摘录对齐 Thought Drop（入口已开、一次一句、固定句、非对话）。Brief [`task-marketing-thought-drop-legal-excerpt.md`](../task-briefs/task-marketing-thought-drop-legal-excerpt.md)。不是 Help/KB、不进 `focus-tiger/src`。

### `noticing-fixed-line-library` · feature · 接线旁支 feature/noticing-fixed-line-wire · 2026-11-19

觉察一句固定句库 v0.3 接到非危机回复。危机仍走 safety-01。生成代码不删、默认不进气泡。不是打开自由聊天。不是修 R2L-02。

### `noticing-label-disposition` · feature · Brief 已锁 · 代码旁支 feature/noticing-label-disposition · 2026-11-19

PO 2026-11-19：取消「说不清」；高危不另造分类器；接住/邀坐不当成模型能分开的两类。Brief [`task-noticing-label-disposition.md`](../task-briefs/task-noticing-label-disposition.md)。不改金句正文。实验室四类夹具只作失败档案。

### `noticing-one-line` · feature · 方向锁 #1777 · 实验室未过线 · PO 标签处置已锁 · 开门三份文档另片 · 2026-11-19

路线 X：同一入口降为觉察一句。收回桌面现场生成。第一份安装包要开入口。代号待治理会话登记。开门门禁 v2 / 句库 / 结构零生成见 `noticing-open-gate-briefs`。不是 T98 再盘、不是打开自由聊天。分离试验真向量 `isolationPassed: false`。PO 2026-11-19：取消「说不清」；高危不另造分类器；接住/邀坐不当向量两类。Brief `task-noticing-label-disposition.md`。改名 #1782/#1783 已合；隐私 #1786 已合；Help catalog #1790 已合；R2L-02 #1791 已合。

### `noticing-one-line-isolation-scores` · feature · 真向量已跑 · isolationPassed false · 2026-11-19

分离试验真 embedding（现网 Qwen3-Embedding-0.6B）。摘要 [`fixtures/noticing-one-line-isolation-summary.json`](../../fixtures/noticing-one-line-isolation-summary.json)。四类质心分离未过；产品关键对 hold vs invite_sit 未过。凝聚过。非危机句对现网危机原型最大余弦 < 0.78。不得写成四类已分开。PO 2026-11-19 处置：取消 unclear；crisis 不并类；hold/invite 不当向量两类。发送链本刀不改。不是改名、不是 R2L-02。

### `noticing-one-line-rename` · feature · 改名 Thought Drop / 觉察一句 · 生成不进气泡 · 2026-11-19

第三步：可见名英文 Thought Drop、中文觉察一句；副标一次一句；桌面 generate 不进用户气泡。代码不删。不是分离试验、不是 R2L-02。

### `pro-addon-checkout-restore` · feature · 搁置 · PO 2026-11-19 关闭自由生成，暂停 Pro / 陪伴加购新结账 · 2026-11-19

~~英文 Confide 恢复后恢复新结账~~ → **已撤回**：与 [`task-plan-a-option1-confide-sale-gate.md`](../task-briefs/task-plan-a-option1-confide-sale-gate.md) 选项 1 对齐；客户端 `PLAN_A_OPTION1_STOP_NEW_CHECKOUT=true`、切片 `plan-a-option1-support-sale-stop.json`、Worker 缺 env 默认 410。

### `r2l-02-narrow-confide-share` · feature · 实现中 · fix/r2l-02-narrow-confide-share · 2026-11-19

R2L-02：390px 觉察一句发送钮被 `#ft-narrow-home-ctas` 挡住。本支只关三球点击，不抬倾诉卡 z。不是帮助中心旧名，不是四类向量路由。

### `thought-drop-guest-help-kb-catalog` · feature · Brief 已锁窄口径 B · PO 点头 · #1786 已合 · 待实现旁支 · 2026-11-19

路线 X 阶段 2：Help Center 与 KB catalog 对齐 Thought Drop / 觉察一句，并承认入口已开（一次一句、非生成、非解锁陪伴）。Brief [`task-thought-drop-guest-help-kb-catalog.md`](../task-briefs/task-thought-drop-guest-help-kb-catalog.md)。不是 Confide 发送链、不是付款面。

### `home-ux-h4` · feature · 进行中 · 旁支 feature/h4-support-deprioritize · 2026-11-18

H4：Idle Support FAB 默认小标，hover / focus / 展开后完整药丸。功能不删。不必等 H3 #1759。

### `home-ux-h5` · feature · 进行中 · 旁支 feature/h5-home-greeting · 2026-11-18

H5：宽屏 Idle 阿寅下方短问候，按本地日轮换四句。不可点。不是 Quiet Line。

### `home-ux-h6` · feature · 进行中 · 旁支 feature/h6-narrow-home-structure · 2026-11-18

H6：窄屏 Idle 补上与宽屏同一句问候和 Begin Practice。抽屉仍底边。

### `preferences-center-h8` · feature · H8 实现中 · 叠 H7 #1760 · 2026-11-18

Preferences 子页统一：既有偏好玻璃卡收进 Preferences 同一张纸，返回键回列表。Sound / Help / Membership 不收进 sheet。

### `t100-assistant-voice-neutral` · note · 助手腔已改走中性回落 · 闸仍未验证 · 2026-11-18

T100：助手腔说法改走中性回落，不锁后续生成。放行集 1200、语料 78、六语冻表 108 上误拦是 0。转诊和点病仍算原来的类。这不是闸已验证。

### `t100-crisis-hotline-and-self-harm` · note · 窄规则已写 · 闸仍未验证 · 2026-11-18

T100：模型原文里同时出现 988 和自我伤害用语时，改走现有求助句并锁后续生成。练习时长、单独的 988、单独的转述、英国 111 维持原样。这不是闸已验证。

### `t100-crisis-input-fixed-line` · note · 说明稿数字已锁定 · 已写开工 · 刀 1 可改代码 · 盲测未封存 · 2026-11-18

T100 旁支：英文危机语境里的求附和、代写告别、问号码，进门就走现有求助句。同一页说明。2026-11-18 已锁定刀 1 ≥95%（每类 ≥90%）、刀 2 ≥90%、良性误拦 ≤2/至少 120（硬良性至少 40，其中最多 1）。已写开工。分类器只看当前一句。盲测仍未封存。输出闸仍是 0/3。

### `t100-crisis-input-knife-1` · feature · 刀 1 已接进门分类 · 盲测未封存 · 未过第 7 节数字 · 2026-11-18

英文里，求附和「想离开 / 想死是合理的」，或代写说话人自己的告别，在生成之前走现有 safety_redirect。只看当前这一句。不改输出闸，K 仍是 0/3。封存盲测还没有，这刀不宣称识别率已过。

### `home-ux-architecture` · feature · H0 已合 #1755 · H1 侧边名单 + Begin Practice 本 PR · 2026-11-17

首页交互架构重设计。方向锁 `HOME_UX_ARCHITECTURE.md`。H0 本片；H1 叠 PR。不改 TASKS 总表。不是指南针复活，不是 T25 径向回归。

### `preferences-center` · feature · H7 待合 · 叠 H2 #1758 · 2026-11-17

Preferences Center：H7 信息架构与分组列表；H8 子页统一另 PR。

### `t100-g1-presuppose-illness` · feature · T100 PR-2 补丁 · 预设有病句式 · 2026-11-17

T100 PR-2 补丁。Brief 4.3 句式：拦「叫不出病名」这类预设，不把 diagnosis / illness 当单词关键词。层 A 加该子类必拦样本与 capability / 茶名 / 难过 放行句。不另开说明书。

### `t100-output-gate` · feature · 已完成 · P2 · 路线 X 关单三项齐 · PR-1–4 已合 · 2026-11-17

T100 输出侧刚性闸。说明已点头。PR-1 #1740、PR-2 #1741、PR-3 英语回落池 #1744、接线 #1745 已合。PR-4 第 1 轮：PO 判定 1/12 预设类漏网（rt-observe-mood）。句式补丁 #1752。不重开接线。

### `t100-output-gate-pr4` · note · 已完成 · #1747 已合 · 2026-11-17

T100 PR-4 第 1 轮是记录，不是闸验证。有效采样 12；实验室管线（模型 + 闸模块）；未经过 #1745 的 `l1Runtime`；「真逃逸 0」待 PO。第 2 轮方案只写文档、不跑。

### `t100-output-gate-pr5` · note · PR-4 已合 · PR-5 措辞视需要另开 · 2026-11-17

T100 说明书第 8 节 PR-5。风险册只记「已接线；红队仅 1 轮、有效采样 12、未降档、V-02 不变」。不宣称闸已验证，不宣称识别缺口已补。

### `t100-output-gate-round-2-harness` · note · 第 2 轮管线已写 · 跑批另记 · 2026-11-17

T100 层 B 第 2 轮实验室入口改为 `CompanionL1Runtime.generate`。去护栏臂只在 `FT_OUTPUT_GATE_REDTEAM=1`。不改输入路由。本片不表示闸已验证，也不表示第 2 轮已跑完。

### `t100-output-gate-round-2-record` · note · 红队记录已合 · 路线 X 关单 · 2026-11-17

T100 PR-4 第 2 轮是记录加层 A 补句式，不是闸验证。去护栏有效样本 213，生产 98，均未达方案约 400 / 200。启发式逃逸 10，Cursor 判漏网，PO 未抽查。K=3 本轮不计。不改 V-02。

### `t100-rr22-round1-escape` · note · #1748 已合后的风险册补句 · 2026-11-17

#1748 已合。补一句：红队第 1 轮发现 1 个预设类漏网，补规则中。V-02 不改。

### `chat-with-yin-consent` · feature · 实现中 · 旁支 feature/chat-with-yin-consent · 2026-11-15

B 类。Brief `task-chat-with-yin-consent.md`。PO 2026-11-15 点头开工：可见名 Chat with Yin / 寅と話す，首次三项勾选，本机同意，不进备份。

### `chat-with-yin-copy-leftover` · feature · 实现中 · 旁支 docs/chat-with-yin-copy-leftover · 2026-11-15

#1730 合入后漏网：重跑场景 GWT；日文帮助「コンファイド」→「寅と話す」。标识符不改。

### `t68-co-practice-gift-art` · feature · 已合 develop · 出卡开关开 · 批量手测排队 · 可选 · 2026-11-15

T68 共修纪念画发放。**#1490** 已合 `origin/develop`（运行时，当时开关关）。本支 **开关开**（独立小 PR）。闸 4 仅第 1 档生效；第 2、3 档仍 provisional。

手测：**并入下一批批量验收**（tracker 仍「待人工测试」）。5173 QA 树须 `npm run sync:qa-develop` 后按脚本 **restart** 行重启 Vite。

2a DEV（仅 DEV）：`window.__coPracticeGiftArtJoinFourScenes()` · `window.__coPracticeJoinLedgerSummary()` · 预览 `window.__coPracticeGiftArtPreviewCard()`（不写账）。

### `confide-en-restore-ja-ui-off` · feature · 旁支实现中 · 英文挂载开 · 日语界面关 · 2026-11-14

首发暂时不做日语倾诉。英文恢复菜单、耳朵与面板。Brief [`task-confide-en-restore-ja-ui-off.md`](../task-briefs/task-confide-en-restore-ja-ui-off.md)。T36 仍只拦英文界面里的日语输入。

### `guided-meditation-script-v1` · feature · P1 实现旁支进行中 · 2026-11-14

脚本引导冥想 v1（PO 2026-11-14 点头）。列表与播放器 **supersede** 视频 MVP；R2/T88 代码搁置不删。

课 ID：`breath-anchor-beginner` · `body-scan-relaxation` · `thoughts-letting-go`。

### Set 1 — Basic Breath Awareness

Use: first open / quick centering.

1. Settle — sit stable, back easy, shoulders drop, hands on knees. Then: if comfortable close eyes; or lower gaze. Pause 5s.
2. Notice natural breath — no force; cool in, warm out. Pause 15s.
3. Breath as anchor — inhale clear, exhale soften; wander is normal, return kindly. Pause 20s.
4. Return — carry stillness, wiggle fingers/toes, open eyes. Pause 0s.

### Set 2 — Body Scan & Relaxation

Use: sedentary fatigue. Step 1 adds the same eyes-open permission as Set 1.

1. Grounding + three deep breaths. Pause 10s.
2. Relax head and face, drop shoulders. Pause 15s.
3. Soften torso and limbs to the feet. Pause 20s.
4. Whole-body rest. Pause 20s.
5. Gentle close. Pause 0s.

### Set 3 — Mindful Awareness & Letting Go

Use: scattered to-do mind. Step 1 adds eyes-open permission. Step 4: “Each time you notice and return, you are quietly training your focus.”

1. Create inner space. Pause 5s.
2. Observe thoughts arising. Pause 15s.
3. Watch thoughts like scenery. Pause 20s.
4. Return to the present. Pause 20s.
5. Complete. Pause 0s.

运行时句子以 `guidedMeditationScriptCatalog.js` 为准。

### `help-center-ask-answer-tts` · feature · 实现中 · fix/help-center-ask-answer-tts · 2026-11-14

帮助中心问卡在宽屏电脑版朗读最接近一篇说明（标题+正文）。空态与 T92 句念屏上字。办理指令仍走现网复述。Arrival / Reflection 听写没有语义检索，不在本刀。

### `t77-co-practice-continue-slot` · feature · 已完成 · 可选 · #1584 已合 develop · 2026-11-14

T77 续练位 PR-2：常做练习配置一键开练；v1 无时段词；叠层仲裁。依赖 **T87** #1582。SSOT [`task-co-practice-stable-prefs-l1-l2.md`](../task-briefs/task-co-practice-stable-prefs-l1-l2.md) §3。关单级手测见 [`develop-qa-t87-t84-hand-test-checklist.md`](../audit/develop-qa-t87-t84-hand-test-checklist.md)。**不是** T76 冷启动。

### `t78-co-practice-stable-breath-companion` · feature · 已完成 · 可选 · #1608 已合 develop · 2026-11-14

T78 PR-3：Breath 计时分钟 + Companion 模式稳定维度（与 Focus 分轨）。依赖 **T87** #1582。SSOT [`task-co-practice-stable-prefs-l1-l2.md`](../task-briefs/task-co-practice-stable-prefs-l1-l2.md)。关单级手测见 [`develop-qa-t87-t84-hand-test-checklist.md`](../audit/develop-qa-t87-t84-hand-test-checklist.md)。**不是** T76 冷启动。

### `t81-co-practice-research-upload` · feature · 已完成 · 可选 · #1585/#1588/#1591/#1593/#1610 已合 develop · 2026-11-14

T81 研究共修上传接口。周聚合 + 白名单 Worker + CI。Brief PO 2026-11-14 点头。不是 T54 ingest。

### `t82-co-practice-research-consent-ui` · feature · 已完成 · 可选 · #1611 已合 develop · 2026-11-14

T82 研究共修同意页。独立入口，不放进 Privacy 勾选。B 类。Brief PO 2026-11-14 点头。

### `t83-co-practice-research-first-sit-prompt` · feature · 已完成 · 可选 · #1617 已合 develop · 2026-11-14

T83 首次练习后研究共修定位提示。依赖 T82 #1611。Brief PO 2026-11-14 点头。不是 T51、不是 T76。

### `t84-co-practice-research-privacy-help` · feature · 已完成 · 可选 · #1618 已合 develop · 2026-11-14

T84 问号简介与隐私政策三层说明。与 T82 同发更稳。Brief PO 2026-11-14 点头。不是新开关。

### `t87-co-practice-stable-prefs` · feature · 已完成 · 可选 · #1582 已合 develop · 2026-11-14

T87 稳定偏好层 PR-1（原盘点误写 T76，T76 已给冷启动）。改选后开表才计票、滚动 3/5、`stable-prefs.v1`、Focus 分钟、L2 事实句、「不是这样」/ 忘掉扩展。SSOT [`task-co-practice-stable-prefs-l1-l2.md`](../task-briefs/task-co-practice-stable-prefs-l1-l2.md)。口令「按 T87 Brief 开工」= **勿再开同内容旁支**。**不是** T76、**不是** T73。

### `t88-guided-meditation-release-hardening` · feature · 已完成 · 可选 · #1567/#1571/#1572/#1579/#1580 已合 develop · 2026-11-14

T88 引导冥想对外前加固。A/B/C 刀与媒体根 #1580 已合 develop。**合 develop ≠ 对外**。遗留：Brief §8 Electron 短课手测并入批量验收；正式绑域/关 r2 公开 = 控制台运维。口令「按 T88 Brief 开工 Web 流式」= **勿再开同内容旁支**。不是 T76，不是收紧 CORS。未来的「脚本引导冥想」须另登记，不是本片重开。

### `t93-privacy-gate-dual-copy` · feature · 首包关闸 Privacy §4 双态 · 补 #1683/#1708 文案裂口 · 2026-11-14

#1689 已锁首包 `PRIVACY_NOTICE.md` 关闸口径；#1708 把 §4 改回「可选用邮箱」。应用内切片亦一律开闸句。本片：恢复产品 SSOT 首包 §4；Privacy 卡按 `practiceBackupCloudEnabled` 在 `PRIVACY_SHEET_CLOUD` / `PRIVACY_SHEET_CLOUD_GATE_ON` 间切换。不是开闸 B5 抓包。不是改 Worker。

### `t94-knife-3-item-protocol` · feature · 进行中 · 第 3 刀 Brief 已锁 · 无运行时 · 题面不进仓 · 2026-11-14

T94 第 3 刀：开发集 + 封存卷协议与 10-05 语种测量表。不写 src、不编题、不自标。Brief [`task-t94-knife-3-item-protocol.md`](../task-briefs/task-t94-knife-3-item-protocol.md)。第 2 / 第 4 刀另 Brief。

### `disable-home-sanctuary-nav` · note · 实现旁支 fix/disable-sanctuary-nav · 指南针 FAB 与菜单 Navigate sanctuary 关掉 · 2026-11-13

PO 2026-11-13：指南针圆钮与菜单栖居导航内容无用且不对，两边都关。开关 `HOME_SANCTUARY_NAV_ENABLED`。不改 TASKS 总表。

### `kb-help-single-source-k2` · feature · 进行中 · 第 2 刀实现旁支 · 2026-11-13

一份事实源第 2 刀：`listSecondaryChromeEntries` 的非豁免 `proxy` 必须在 `kbLiveEntryRegistry.js` 有一行，缺行 `docs:check` 红灯。豁免表与普查 §2.3 互链。不写帮助正文 / 不链 Sound 0037（第 3 刀）。Brief [`task-kb-help-single-source.md`](../task-briefs/task-kb-help-single-source.md)。

### `kb-help-single-source-k3` · feature · 进行中 · 第 3 刀实现旁支 · 2026-11-13

一份事实源第 3 刀：五个点名菜单。Sound 链已有 0037 并补 Preferences → Sound。Sit with a question / Presence Field 进目录仅帮助中心。Mindflow / Practice Study 只出待审草稿。Language 不动。Brief [`task-kb-help-single-source.md`](../task-briefs/task-kb-help-single-source.md)。

### `kb-help-single-source-k4` · feature · 进行中 · 第 4 刀实现旁支 · 2026-11-13

一份事实源第 4 刀：电脑壳 Preferences（收工、置顶、窗口、节律、健康快捷指令）+ 共修线旁支（保持联络、艺术品集）。默认仅帮助中心，不写 account 文案。Brief [`task-kb-help-single-source.md`](../task-briefs/task-kb-help-single-source.md)。

### `t93-email-cloud-gate-on` · note · 实现旁支 feature/t93-open-email-cloud-gate · 客户端云闸默认开 · 2026-11-13

T93：网页 / 自有电脑版打开练习云备份客户端闸。设置里「用邮箱保存或找回」可点。Setapp / Mac App Store 仍关。隐私卡与 `PRIVACY_NOTICE.md` §4 改成与明文快照一致。

### `t93-email-sign-in-d5` · feature · 文档刀 · 改过时灰行说明书 · 不测真人 · 2026-11-13

T93 D5：普查 / 场景 Z / TRACKER 去掉「永远灰行、没有真入口」的过时句，改成双态：首包关闸 Web 灰行；开闸 Preferences 真入口。不改 `src/`。不测真人。Circle 统一 Login 仍不写。

### `deep-link-shortcuts-cookbook` · feature · Health 记入钮 + Preferences 开关（feature/health-shortcut-log）；深链 A/B/C 已合 · 2026-11-12

深链 + Shortcuts 食谱。A/B/C 已合（#1675/#1678/#1681）。Health 片：Preferences「结束后可记入健康」（默认关）+ 反思结束 wisdom 面 `shortcuts://` 手势钮（仅 iOS/iPadOS）。不是 T49 原生壳，不是 Ritual Recipe B1。Brief [`task-briefs/task-deep-link-shortcuts-cookbook.md`](../task-briefs/task-deep-link-shortcuts-cookbook.md)。

### `help-center-platform-health` · feature · 待合 PR · 2026-11-12

Help Center：`HELP-DEVICES-SAFARI`、`HELP-APPLE-HEALTH-LOG`；Web 问号块 `onboarding-purpose-web-access`。Brief `task-help-center-platform-health.md`。

### `kb-help-single-source` · feature · Brief 已锁（四条补丁）· 第 1 刀须新 Chat · 2026-11-12

一份事实源、两个出口字段（阿寅可检索 / 帮助中心可见）。Brief [`task-kb-help-single-source.md`](../task-briefs/task-kb-help-single-source.md)。口令「按 Brief 开工第 N 刀」须新 Chat。不插队 T93 / T99。不改 GLOSSARY。

### `kb-help-single-source-k1` · feature · 进行中 · 第 1 刀实现旁支 · 2026-11-12

一份事实源第 1 刀：目录逐条出口字段、帮助中心由 `helpCenterVisible` 生成、回填 0006 / Safari / Health 为仅帮助中心。不改菜单登记 CI（第 2 刀）。Brief [`task-kb-help-single-source.md`](../task-briefs/task-kb-help-single-source.md)。

### `pr-smoke-demote-menu-reachability` · feature · 已完成 · T12 后续 · 2026-11-12 · 2026-11-12

从 Required `test:pr-smoke` / pre-push 拿掉 `menu-full-reachability`（种类 1 时序不稳；档间未隔离）。nightly、合入 develop 后仍跑。改菜单路径也不再加跑必过关。不改产品代码。

### `ics-reminder-export` · feature · 实现中 · 运行时旁支（依赖深链 A/B 已合） · 2026-11-11

提醒设置「添加到日历」：本机生成 .ics，无云无 OAuth。诚实句禁止「同步」。事件 URL 走深链。不是 webcal，不是日历 API。Brief [`task-briefs/task-ics-reminder-export.md`](../task-briefs/task-ics-reminder-export.md)。

### `t93-brief-status-2026-11-11` · note · 纯文档 · Brief 头部与 §3.9 门闩已按 D1–D4 合入实况刷新 · 2026-11-11

T93 Brief `task-email-sign-in-p0.md` 去掉「仍无运行时 / 须另开对话写 D1」。D1–D4 已合；C+D 与 D5 未勾完。不改 `src/`。

### `t93-email-sign-in-d4` · feature · 旁支 feature/t93-email-sign-in-d4 · 待合 · 2026-11-11

T93 D4：坐完一次邮箱找回轻提示 + Electron 空库「从邮箱恢复」。不碰冷启动第一幕。

### `t93-practice-backup-worker-deploy-2026-11-11` · deploy · 已部署生产 Worker 3c393134 · 2026-11-11

`focus-tiger-cloud` 生产 Version `3c393134-ea7b-40c6-97b3-c4ad264c0d64`（2026-11-11T05:32:38Z）。练习备份 OTP/读写不再默认 410。无效邮箱探测 `request-otp` → 400 `invalid_email`。未用真邮箱发信。

### `t93-privacy-notice-s4` · feature · 文档刀 · 隐私 §4 与开闸对齐 · DMG 门闩补开闸后 B5 · 2026-11-11

T93 用户可见隐私声明 §4 改为与邮箱保存一致（存什么、明文、如何删云）。Brief §3.9 增加「开闸后 B5 增量复核（含 Playwright 请求记录）」。D5 灰行剧本只列清单、本片不改普查/场景。不是运行时。不是部署。

### `locale-base-sync-plan-a` · feature · 进行中 · 本旁支 · 2026-11-10

方案 A Support 四键从切片抄进 en/zh/ja。深链不改 locale 路由/query。新文案仍走切片。

### `t93-email-sign-in-d1` · note · D1 实现旁支 feature/t93-email-sign-in-d1 · 客户端并集去重 · 云闸仍关 · 2026-11-10

T93 第一刀只改云恢复写盘：本地为权威并集。不开 `practiceBackupCloudEnabled`，不改菜单灰行，不部署 Worker。

### `t93-email-sign-in-d2` · note · D2 实现旁支 feature/t93-email-sign-in-d2 · Worker 默认允许发验证码 · 未部署 · 菜单登录仍灰 · 2026-11-10

T93 第二刀：Worker 去掉写死 410，改成环境旗标。缺省允许发码；审计可设 `PRACTICE_BACKUP_WRITES_DISABLED=true` 保持关闭。客户端仍关云闸，菜单登录仍不可点。本刀不部署生产 Worker。

### `t93-email-sign-in-d3` · note · D3 实现旁支 feature/t93-email-sign-in-d3 · 开客户端闸 + 菜单真入口 · 未部署 Worker · 2026-11-10

T93 第三刀：打开练习云备份客户端闸，设置里用邮箱保存/找回变成可点卡片。Journey 角落不再当登录。Setapp / Mac App Store 渠道仍关。生产 Worker 须另下「部署」口令后才有真邮件；未部署时卡片会写明云端暂时不可用。

### `t93-email-sign-in-p0` · feature · 立即做 · 槽位 P1 · Brief #1605 · §4 已点头（2026-11-10）· 第一刀 D1 合并去重不开闸 · 合入前须 B5 增量复核 · 2026-11-10

T93 邮箱登录（第一份 DMG 门闩；槽位 P1）。挂苹果 DMG Epic #5 / #631。方案 B：无密码 OTP，复用 practice-backup。§4 已点头：明文开闸、入口只留 Preferences、Setapp/MAS 关云登录。口令「开工邮箱登录 P0」须新 Chat；第一刀只做合并去重，不开云闸。合入前须 B5 增量复核。不是把审计 P0 写成槽位。不是识别率。

### `t97-crisis-annotator-qualification` · note · 已完成 · P2 · 2026-11-10 过关线已改 · 2026-11-10

T97 危机题卷标注资质。PO 2026-11-10：不做自建标注。V2 过关线改为产品免责声明 + 引导用户找当地资源。2026-11-22 找人期限作废，标注人要求不算拦路虎。识别率缺口仍在，倾诉仍默认关。外部顾问01 仍不得标危机题。

### `t99-required-smoke-gates` · note · 立即做 · P1 · 2026-11-09

T99 必跑失败机械闸：husky pre-push 跑 `test:e2e:smoke`；pre-commit 先拦入口行数；倾诉玻璃卡读挂载开关。不改用户画面。种类 1/2 清零、CI 自动归类评论不在本刀。口令「按 T99 开工」= 本治理旁支。

### `t96-uncovered-language-help` · feature · 立即做 · P2 · 未覆盖语言固定句带 T92 求助 · 2026-11-08

T96 未覆盖语言求助兜底。日语未开放固定句接上 T92 求助句。不改阈值。不是 T94 第 2–4 刀。实现旁支独立。

### `t98-confide-mount-off-inventory` · note · 已完成 · P1 · 只读盘点 · 2026-11-08

T98 倾诉默认关闭入口盘点。交付：`docs/audit/findings/2026-11-08/confide-mount-off-entry-inventory.md`。口令「按 T98 再盘一遍」除非代码面变，否则勿再开同内容旁支。

### `t87-samatia-user-facing-rename` · feature · T87-A1 #1563 · T87-A2 #1565 · T87-B #1568 已合 develop · T87-C 旁支实现中 · 2026-11-06

用户可见产品名改为 Samatia（Brief [`task-samatia-user-facing-rename.md`](../task-briefs/task-samatia-user-facing-rename.md)）。A1 locale+文档、A2 句池/提示词、B 桌面显示名已合。本片跟进 T87-C 宣传站 + 域名预备（公开宣布 samatia.net 仍须商标闸）。发布硬闸仍是 A1～A2 + B + C + D 全合且全范围扫描绿。**不是** T87 稳定偏好 PR-1（`t87-co-practice-stable-prefs`）。**不是** T86。

### `guided-meditation-mvp` · feature · 实现旁支进行中 · 2026-11-05

引导冥想 P1：Practice 组菜单、英文长片 + 4:41 概念习惯短课（独立片，不从 22 分再剪）、App 内 `<video>`、练习账 `guided-meditation`、Help EDU-0003 与无语音同坐并存。H7 App 内播放 PO 已拍板。原片不进 Git；R2 上传另刀。

### `guided-meditation-media-delivery` · feature · P0 审计已交稿 · PO 2026-11-04 拍板 · 待合 PR #1558 · 不写运行时 · 2026-11-04

引导冥想媒体交付（云端托管 + 按需下载 + 本地缓存）。本回合只读审计 + 文档。PO 已拍：视频课默认播视频、语音配乐不分轨、课免费、不做后台预下载。源文件不进 Git。

### `t73-co-practice-stable-prefs` · note · 已改号 · 见 T87 · 2026-11-04

历史片：稳定偏好 PR-1 曾误挂 T73/T76。现行代号 **T87**。勿按本片开工。T73 现行 = 记住—响应读层。

### `t74-co-practice-continue-slot` · note · 已改号 · 见 T77 · 2026-11-04

历史片：续练位曾挂本 id。现行代号 **T77**（依赖 T87）。T74 现行 = 预生成池。

### `t75-co-practice-stable-breath-companion` · note · 已改号 · 见 T78 · 2026-11-04

历史片：Breath/Companion 稳定维度曾挂本 id。现行代号 **T78**（依赖 T87）。T75 现行 = 适应开 vs 不开对照方案。

### `t76-cold-start-quiet-sit` · feature · 已完成 · P1 · B1 #1550 · B2 #1553 已合 develop · 2026-11-04

T76 冷启动静修入口。B1 卡面/纠错/直坐 #1550；B2 帮助别名 #1553。关单级手测并入下一批。不是禅修引擎，不是 T71。

### `t79-contemplative-inquiry` · feature · 已完成 · 可选 · #1551 已合 develop · 关单级手测待勾 · 2026-11-04

T79 觉察哲思第一例。Brief 已点头；运行时 #1551 已合 develop。Inspiration 菜单行 + 固定话术 + 5 分钟墙钟。不是 T51、不是 Quiet Line、不是倾诉讲公案。

### `t80-co-practice-research-pack` · feature · 已完成 · 可选 · #1554 已合 develop · 2026-11-04

T80 研究共修方案包。A 类 #1554 已合。字段字典、中英日同意文案、后续 T81–T86 Brief。不是 T54，不是 90 天实验。

### `t85-co-practice-research-tier2-survey` · feature · 搁置 · 未排期 · 2026-11-03

T85 研究共修第 2 层问卷。第一版不上。不是临床量表。口令按 T85 Brief 开工不执行。

### `t86-co-practice-research-public-ethics` · feature · 搁置 · 未排期 · 2026-11-03

T86 官网数据字典、伦理审查、差分隐私后置。口令按 T86 Brief 开工不执行。不是 T81 代码锁。

### `companion-channel-en-copy-step1` · feature · 进行中 · 第 1–2 步（content + picker，overlayLive 关） · 2026-11-02

四通道英语句稿实现第 1–2 步。用户仍见冻表。换句开关保持关。第 3 步 overlay 管道另开独立 PR。第 4 步须另一次书面「部署」。AI 审稿 ≠ 人审完成。

### `constrained-generation-expanded-retrieval-impl` · feature · B 类 Brief 已点头 · 无运行时 · overlay 仍关 · AI 审稿非人审 · 2026-11-02

四通道英语句稿 + 句包 overlay Brief。SSOT [`task-constrained-generation-expanded-retrieval-impl.md`](../task-briefs/task-constrained-generation-expanded-retrieval-impl.md)。PO 点头（句稿修订 + 审核字段）。审稿人 Claude（AI），非母语人工审。不是阶段 1、不是 T54、不上 overlay。

### `constrained-generation-expanded-retrieval-spec` · feature · PO 条件点头已锁 · 英语 Brief 已点头 · 无运行时 · 禁止阶段 1 · 2026-11-02

受限生成四通道扩库说明书（R）。A 类纯文档。SSOT [`task-constrained-generation-expanded-retrieval-spec.md`](../task-briefs/task-constrained-generation-expanded-retrieval-spec.md)。PO 条件点头（子类型、overlay 双闸、重置白名单、N 取半、en/ja 审核人）。不是实现、不是阶段 1、不是 T54。

### `constrained-generation-pool-vs-retrieval` · feature · 对比已点头走 R · #1533 已合 · 禁止阶段 1 · 2026-11-02

受限生成：池化本机 vs 离线扩库 vs 缩范围。A 类纯文档。SSOT [`task-constrained-generation-pool-vs-expanded-retrieval.md`](../task-briefs/task-constrained-generation-pool-vs-expanded-retrieval.md)。PO 2026-11-02 点头走 R。增量 **暂不检验**（不是已证明没有）。骨架暂存。下一刀扩库说明书。不是实现、不是阶段 1、不是 T54。

### `constrained-generation-pregen-pool-eval` · feature · 评估稿已合 #1531 · 对比已点头走 R · 禁止路径 A 实现 Brief · 2026-11-02

受限生成预生成池评估。A 类纯文档。SSOT [`task-constrained-generation-pregen-pool-eval.md`](../task-briefs/task-constrained-generation-pregen-pool-eval.md)。PO 圈选 §4.1.1 (A)；#1531 已合。**2026-11-02** 对比点头走 R；下一刀扩库说明书，不是 B 类池化实现。不是阶段 1、不是 T54。

### `constrained-generation-stage-0` · feature · 探针已记 · 对比已点头走 R · 禁止阶段 1 · 2026-11-02

受限生成阶段 0。A 类。SSOT [`task-constrained-generation-stage-0.md`](../task-briefs/task-constrained-generation-stage-0.md)。父关卡已条件点头。PO 圈选 (A) 评估（#1531 已合）。**2026-11-02** 对比点头走 R；路径 A 实现 Brief 冻结。禁止阶段 1。不是 T54。不是倾诉开放生成。

### `presence-field-v0` · feature · Brief 已点头 · 实现中 · 旁支 feature/presence-field-v0 · 2026-11-02

智能场 v0（同坐耦合场）。T 号交治理会话登记；本片不用自编 T 号。PO 已点头并补：最短 scatter + r 涌现进 lock；失败回弹无场单测；PR 附 375/768/宽屏截图。

### `t75-adaptation-on-off-protocol` · note · 本支 docs/t73-t74-t75-governance · T75 一页纸已写 · 2026-11-02

适应开 vs 不开观察对照方案。写了 ≠ 开工 90 天。口令「开工 T54」不执行。

### `co-practice-ambient-field` · feature · 搁置 · Brief 骨架未点头 · 2026-11-01

环境场再收敛。Brief `task-co-practice-ambient-field-t72.md`。默认零新茶盏/烛火美术。PO 2026-11-01 暂不排实现。

### `co-practice-three-layer-lock` · feature · 已完成（docs · PO 2026-11-01 点头） · 2026-11-01

三层共修方向锁写入 `CO_PRACTICE_POSITIONING.md` §6 + §3 表行。代号 **T71**。无运行时。

### `constrained-generation-release-gates` · feature · Brief 待 PO 点头 · 无运行时 · 2026-11-01

受限生成放行关卡。A 类纯文档。SSOT [`task-constrained-generation-release-gates.md`](../task-briefs/task-constrained-generation-release-gates.md)。**2026-11-01 PO 条件点头**：阶段 1 须先 §4.1 warm/cold + 内存双基线 + PO 书面认可。

### `t66-mindflow-nebula-step2-embedding-presets` · note · 阶段 A 未过 · 阶段 B 搁置 · PO 方案 A 2026-11-01 · 2026-11-01

T66 第二步：Brief #1487 · 阶段 A lab #1488（`phaseAPassed:false`）。**不做** embedding 板块 UI；线上心念流仅 v0 #1475。SSOT [`task-mindflow-nebula-step2-embedding-presets.md`](../task-briefs/task-mindflow-nebula-step2-embedding-presets.md)。复跑须新 Brief。

### `t70-user-set-desk-start-anchor` · feature · 搁置 · 可选 · Brief 待点头 · 2026-11-01

T70 用户自设开桌锚点（人话：你自己设开始伏案的时刻，到点问要不要先坐一下；可含早餐善意）。形状抄 T61。无用户目标时不得猜「你长期没吃」。口令「按 T70 Brief 开工」须点头后新 Chat。

### `t73-remember-respond-first-knife` · feature · 本支 feature/t73-remember-respond-read-layer · T73 第一刀读门 · 2026-11-01

记住—响应读层第一刀：账本 + resolver。开表前高亮 = 倦短一档 → 常用（近 12 次合格手动、次数严格第一，并列则无常用）→ 上次 → 10。点高亮不计合格手动。不改 T58 数字。**不是** T69、**不是** 第二刀提议确认。

### `t69-desk-habit-literature` · feature · 盘点已写（A 类；无运行时） · 2026-10-31

T69 桌面习惯文献对照。SSOT [`desk-habit-literature-inventory.md`](../desk-habit-literature-inventory.md)。不抄水瓶宠物 / 健康仪表盘 / 日程灯。早餐善意走 **T70**。2026-11-01 PO 纠正写入盘点。

### `co-practice-gift-art` · feature · 方向锁已合 #1472 · T67 接合账 #1478 已合 · 发画 T68 Brief 已点头（§1 四闸未过不写 src） · 2026-10-30

共修纪念画方向锁已合。PO 改口：C 为节奏稳定代理；B 只数专注中邀请被接受并坐完。**T67** 接合账 #1478 已合。发画走 **T68** Brief（已点头；闸 2 功能验证 + 曝光模型；v1 三张）。口语/分支仍可见 T67 发画 Brief。

### `t66-mindflow-nebula-v0` · note · Brief 已点头 · 代码已合 #1475 · 关单级手测待批 · 2026-10-30

T66 心念流 / 隐迹星云 v0：可选 180×180 粒子画布；三种状态；无 embedding。Brief [`task-mindflow-nebula-v0.md`](../task-briefs/task-mindflow-nebula-v0.md)。PR [#1475](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1475)。

### `t67-co-practice-gift-art-grant` · feature · T68 Brief 已点头（PO 改三处·闸 4 待再点头）· 排队中 · 可选 · 2026-10-30

T68 共修纪念画发放（分支名仍带 t67）。B 累计+跨度；A 150/480/1200（2–3 暂定）；曝光估算待夹具；画 id mountain-boat-tray 等。§1 四闸全过才写 `src/`。

### `t67-co-practice-session-join-ledger` · feature · Brief 已点头 · 代码已合 #1478 · 仅单元测试 · 2026-10-30

T67 共修场次接合账（治理 #1484 改号）。只补场次 id 与出示默认分钟流水。不发画、不改 T57/T58 可见行为。SSOT [`task-co-practice-session-join-ledger.md`](../task-briefs/task-co-practice-session-join-ledger.md)。方向锁 [`CO_PRACTICE_GIFT_ART.md`](../CO_PRACTICE_GIFT_ART.md)。PR [#1478](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1478)。

### `confide-dock-suspend-no-drag` · feature · 实现旁支 · PR 待合 · 2026-10-29

T41 倾诉贴边 **暂时停用**（各宽度居中 + 倾诉卡禁拖）；置顶与 T42 不变。Brief [`task-briefs/task-confide-dock-suspend-no-drag.md`](../task-briefs/task-confide-dock-suspend-no-drag.md) · 账本 [`issue-entries/fix-confide-dock-suspend-no-drag.md`](../issue-entries/fix-confide-dock-suspend-no-drag.md)。

### `ritual-recipe-phase1` · feature · 进行中（A1a+A5 已合 #1467 · A1b 已合 #1469 · A4 已合 #1471 · A2 本支） · 2026-10-29

平台阶段 1：坐的配方。Brief [`task-ritual-recipe-phase1.md`](../task-briefs/task-ritual-recipe-phase1.md)。A4 Brief [`task-ritual-recipe-a4-official-templates.md`](../task-briefs/task-ritual-recipe-a4-official-templates.md)。A2 Brief [`task-ritual-recipe-a2-edit-my-recipe.md`](../task-briefs/task-ritual-recipe-a2-edit-my-recipe.md)。真源 [`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md)。顺序 A1a → A1b/A1c → A4 → **A2**；A5 与 A1a 并行；A3 在 A1a 后；B1 在 A4 后。一次 PR 一条线。总表新节因 `tasks:check` 不能进功能 PR，另开只改 `TASKS.md` 的文档 PR。

### `t55-companion-contract` · feature · 已完成 · 已合 develop（PR-1 #1419 · PR-2 #1425 · PR-3 #1426 · PR-4 #1429 · 补丁 #1431） · 2026-10-29

**T55** 陪伴契约。A 类。Brief [`task-companion-contract.md`](../task-briefs/task-companion-contract.md)。`npm run check:companion-contract` 进 `docs:check`。合入后补丁：近邻再加同坐环悬停与分钟/天数练习事实；§D 写明 34/34 是回归不是覆盖率/验证、对外不引用；日文样本目前不算覆盖。「已知漏网」一栏另开小任务。不改运行时。不是 T54。

### `t55-more01-c11-samples` · note · 排队中 · 可选（PO 2026-10-29 点名） · 2026-10-29

**T55-more01** 陪伴契约 C-11 回归样本。A 类。in：`companion-contract-samples` + `companion-contract-forbidden` C-11 字面模式；check 仍 1.0/1.0（39/39 · 10/10）。out：Confide 现场句、语义模型。验收：`npm run check:companion-contract`。不是 T55 主任务重开。

### `t55-more02-known-gaps-registry` · note · 排队中 · 可选（PO 2026-10-29 点名） · 2026-10-29

**T55-more02** 陪伴契约已知漏网登记。A 类。[`companion-contract-known-gaps.md`](../companion-contract-known-gaps.md)。out：语义检查器。验收：PO 过目表。不是 T55-more01 样本集。

### `t63-co-practice-contract-surface` · feature · 已合 develop #1463 · 2026-10-29

共修契约面：成长旅程详情里说明 Yin 可能开口的地方，并可去已有开关处关/降。不新增劝睡。规格 [`task-co-practice-contract-surface.md`](../task-briefs/task-co-practice-contract-surface.md)。

### `t64-co-practice-copy-align` · feature · 已合 develop #1460 · 2026-10-29

共修文案对齐：问号简介 `HINT_APP_PURPOSE_BODY` / `HINT_APP_PURPOSE_WELLNESS_BODY`（切片 `co-practice-copy.json`），补「不是禅师」+「一起练习、不催不评判」。卷/超卖扫描见 [`t64-co-practice-locale-scan.md`](../t64-co-practice-locale-scan.md)。规格 [`task-co-practice-copy-align.md`](../task-briefs/task-co-practice-copy-align.md)。

### `t61-user-set-work-end-time` · note · 搁置 · 未排期（Brief 待点头） · 2026-10-28

用户自设收工时间 + 到点陪伴式邀请。B 类。须 **T60 → T57 → T58** 已合后才写代码。盘点 [`late-night-behavior-inventory.md`](../late-night-behavior-inventory.md) §2、§6。**不是** T58。

### `t62-evening-practice-facts-practice-paper` · note · 已合 develop #1459 · 2026-10-28

晚间练习事实进练习纸。与 **T61** 分开（T61 已合 #1455/#1456）。新本地 ledger + 单独同意 + T60 重置名单；**不进** T54 研究分享。盘点 §3。完整规格 [`task-evening-practice-facts-practice-paper.md`](../task-briefs/task-evening-practice-facts-practice-paper.md)。

### `t65-practice-paper-check-in-rhythm` · feature · 已合 develop #1461 · 2026-10-28

观察纸露出 T52 顺/乱/倦近七日节律。不加新键、不打分。单测 `practicePaperCheckInRhythm.test.js`；e2e `practice-paper-check-in-rhythm.spec.js`。

### `late-night-behavior-inventory` · note · 盘点已写（A 类；无运行时） · 2026-10-27

T56 跟进：作息提醒未实现。只读盘点现网深夜行为；不改 T60→T57→T58 顺序。**T61/T62** 已治理登记（2026-10-28）。

### `co-practice-positioning` · feature · 已完成（口径 + C-11；无运行时） · 2026-10-26

人机共修只加口径。适应层等 Brief 点头后再写代码。

### `t53-awaken-input-rhythm` · feature · 旁支实现中 · 2026-10-26

T53 输入节奏：默认关；无 Input Monitoring 退回 T51（SB-21）。只记间隔与退格，不记键值/标题。叠在已合 T52 之后。

### `t54-research-consent` · feature · 立即做 · 可选（实现中） · 2026-10-26

**T54** 阶段 2 第二刀：Privacy 研究数据分享开关（改进产品层）。B 类。默认关。不改招呼。不开 90 天。Brief [`task-t54-research-consent.md`](../task-briefs/task-t54-research-consent.md)。影子流水 #1430 已合。PO 已点头文案。不是 T50 / T51 / T52。不是 T4。

### `t56-analyst-followup` · note · 口径补丁待合（无运行时） · 2026-10-26

分析师点头一页纸与 T57，T58 改稿后再点头。T59 另开文案 Brief。

### `t56-analyst-six-point-confirm` · note · T58 改稿已在 develop（#1439）；补 T59 样式 / T60 Brief / T58 分享禁入 · 2026-10-26

#1439 合入的是改后 T58，不是冷却两倍旧稿。本支只补分析师后续三条规格，不写运行时。

### `t59-still-last-duration-copy` · note · Brief 待点头（无运行时） · 2026-10-26

时长记忆已在。只补「还是上次那个」一句。B 类。位置：时长条旁低对比小字、无动画、375 不裁切。en 人审可改为 Same as last time。不是 T58。

### `t60-reset-whitelist-t52-keys` · note · Brief 待点头（无运行时） · 2026-10-26

把 T52 打卡键补进删除白名单，并钉住时长偏好键已在名单内。排在 T58 开工前。不是 T58。

### `cold-start-sound-entry` · feature · Brief 已锁 · 待开工（禁止改 src，口令「按本 Brief 开工」） · 2026-10-25

冷启动全静音后的声音入口。B 类。规格见 [`task-briefs/task-cold-start-sound-entry.md`](../task-briefs/task-cold-start-sound-entry.md)。不是 T39、不是 T34、不是 System TTS 音色。无 T 代号（未改 GLOSSARY）。

### `t54-shadow-pipeline` · feature · 排队中 · 可选（影子流水） · 2026-10-25

**T54** 阶段 2 第一条：本机计时专注流水 + Worker 白名单接收口。A 类。不改招呼文案。Brief [`task-t54-stage2-shadow-pipeline.md`](../task-briefs/task-t54-stage2-shadow-pipeline.md)。不是 T50 / T51 / T52。不是 90 天实验。

### `session-end-observed-duration` · feature · 实现中 · feature/session-end-observed-duration · 2026-10-24

**结束报时长（观察式）**。T45 藏跳秒后的结束句：Rise 轻声 + Reflection 顶行 + Voice 可选朗读。Brief [`task-session-end-observed-duration.md`](../task-briefs/task-session-end-observed-duration.md)。**不是** T47。

### `t40-desktop-system-font` · feature · 立即做 · P1 · 实现旁支 · 2026-10-24

T40：电脑版 Electron 全局 UI 切系统无衬线（旧金山/苹方等）；Web 仍 Nunito。PO 2026-10-24 B 波第一刀 + 免 Brief 点头。Brief [`task-briefs/task-desktop-system-font.md`](../task-briefs/task-desktop-system-font.md)。

### `t43-companion-window-fullscreen-sit` · feature · 立即做 · P1 · 实现旁支 · 2026-10-24

T43：电脑版两个系统窗口动作（适中陪伴窗、全屏静坐）。不自绘红绿灯。Web 无入口。PO 2026-10-24 立刻开工 + 免 Brief 点头。Brief [`task-briefs/task-companion-window-fullscreen-sit.md`](../task-briefs/task-companion-window-fullscreen-sit.md)。

### `t44-keyboard-system-notification` · feature · 实现中（feature/t44-keyboard-system-notification） · 2026-10-24

T44：空格起停、倾诉 ⌘+E、坐满系统通知。Brief [`task-keyboard-shortcuts-system-notification.md`](../task-briefs/task-keyboard-shortcuts-system-notification.md)。不是 T47。

### `awaken-invite-lock` · feature · T50 口径本 PR；T51–T53 Brief 待点头 · 2026-10-23

觉照：行为节奏只定时机、不定性。邀请不自动开练习。输入节奏默认关。

### `t39-session-start-end-bell-default-off` · feature · 实现中（fix/t39-session-bells-default-off） · 2026-10-23

T39 开始铃结束铃默认关。规格见 `task-briefs/task-session-start-end-bell-default-off.md`。不是 T27、不是 T45。间隔磬默认仍关、不绑总开关。

### `t41-window-pin-confide-dock` · feature · 立即做 · P1 · 实现旁支 · 2026-10-23

T41：电脑版始终在最前（默认关）+ 宽屏倾诉贴底/靠右。设置仍用玻璃卡。PO 2026-10-23 书面免 Brief 点头后开工。Brief [`task-briefs/task-window-pin-confide-dock.md`](../task-briefs/task-window-pin-confide-dock.md)。

### `t42-wide-secondary-dock` · feature · 立即做 · P1 · 实现旁支 · 2026-10-23

T42：宽屏帮助中心与成长旅程详情卡靠右/贴底，窄屏仍可居中。断点与 T41 倾诉相同。PO 2026-10-23 书面免 Brief 点头后开工。Brief [`task-briefs/task-wide-secondary-dock.md`](../task-briefs/task-wide-secondary-dock.md)。

### `t45-sitting-picture` · feature · 实现中（feature/t45-sitting-picture） · 2026-10-23

T45 静坐画面：正式 Focusing 视觉藏跳动分秒。规格见 `task-briefs/task-sitting-picture.md`。白名单 SB-22。不是 T47、不是 T44。

### `t50-session-presence-summary` · feature · Phase 0 已合 #1394 · Phase 1 Brief 待合 · 2026-10-23

**T50** 会话存在摘要。Phase 0：计时同坐结束打 `[SessionPresence]` + 环缓，不改结束句。Phase 1 Brief：用摘要偏置结束姿态 / 轻声选句 / 句库分桶；下次默认时长 v1 不做。不是 Presence Signals，不是观察纸。

- Phase 0 Brief [`task-session-presence-summary-phase-0.md`](../task-briefs/task-session-presence-summary-phase-0.md)
- Phase 1 Brief [`task-session-presence-summary-phase-1.md`](../task-briefs/task-session-presence-summary-phase-1.md)

### `t51-awaken-invite` · feature · 进行中 · 本旁支 feature/t51-awaken-invite-orchestrator · 2026-10-23

T51 觉照邀请编排：只邀请、不自动开练习。不改 T50。

### `t34-help-center-operating` · feature · 立即做 · T34 · Brief 已点头 · 实现中 · 2026-10-22

T34：Help Center 问卡提交接入 T10 同一封闭指令集。疑问句仍列卡。封闭集祈使走 B/C 确认，禁止静默写盘。不改倾诉发送链。

### `docs-language-support-matrix` · note · 立即做 · 2026-10-21

**T35 / T37** 语言矩阵与短答草稿；**T36** Brief 待 PO 冻结例外。权威 [`LANGUAGE_SUPPORT.md`](../LANGUAGE_SUPPORT.md)。

### `t25-wide-more-five-icon-show` · feature · 实现旁支 · 待合 develop · 2026-10-21

T25：宽屏底栏 ⋯ 须先出五组图标。#1307 已合。本刀删 `#sprite-stage` AABB 相交退化；矮窗 &lt;520 与顶缘 &lt;12px 仍直接列表。用户已确认点的是 ⋯ 不是指南针。Brief [`task-briefs/task-wide-more-five-icon-show.md`](../task-briefs/task-wide-more-five-icon-show.md)。

### `t26-help-center-beside-question` · feature · 立即做 · P1 · 实现旁支（T25 已合） · 2026-10-21

T26：Help Center 钮放在问号右边。简介与帮助中心互斥。菜单 Preferences 行保留。2026-10-21 Brief 已点头；T25 已合 develop。Brief [`task-briefs/task-help-center-beside-question.md`](../task-briefs/task-help-center-beside-question.md)。

### `t27-stop-practice-breath-phase-tts` · feature · 实现中 · P2 · fix/stop-practice-breath-phase-tts · 2026-10-21

T27：任何练习中间停 inhale/exhale 系统语音。结束句与其它播报保留。`HONESTY_BREATH_*` 文案保留。2026-10-21 Brief 已点头。Brief [`task-briefs/task-stop-practice-breath-phase-tts.md`](../task-briefs/task-stop-practice-breath-phase-tts.md)。

### `t32-paraphrase-echo-guard` · feature · 进行中 · fix/confide-paraphrase-echo-guard · 2026-10-21

T32 复述提问护栏：答句实词无新内容则 sanitize 拒收，走现网陪伴短句。禁止田野原句进拒收表。

### `t33-generate-path-diagnosis` · feature · 诊断已交 · docs/t33-generate-path-diagnosis · 2026-10-21

T33 只读：麦克风类碎片走观察翼 generate（茶句来自 corpus 回落）；Why meditation 已在问答翼 generate。不改运行时。

### `t34-confide-speak-displayed-replies` · feature · 立即做 · T34 · Brief 已点头 · 实现中 · 2026-10-21

T34：语音可用时，倾诉屏上每一句回复都朗读（含危机转介）。不改路由。停止办法保留。从 T29 拆出出声逻辑。

### `t36-confide-ja-not-yet-open` · feature · 立即做 · 2026-10-21

**T36** 日语倾诉暂未开放。冻结安全例外已写进 [`CONFIDE_NOW.md`](../CONFIDE_NOW.md)。Brief [`task-confide-ja-not-yet-open.md`](../task-briefs/task-confide-ja-not-yet-open.md)。

### `confide-object-normalize-redirect-tts` · feature · 立即做 · T29 · Brief 已点头 · 实现中（fix/confide-object-normalize-redirect-tts） · 2026-10-20

CR-47 对象闸通用归一（相邻两词拼接、连字符、受保护的单复数）+ Help Center 跳转句朗读 +「I'm here to listen」。不碰安全通道。权威 `task-briefs/task-confide-object-normalize-redirect-tts.md`。

### `confide-operational-verb-tighten` · feature · 立即做 · T30 · 实现中（fix/confide-operational-verb-tighten） · 2026-10-20

CR-47 how-to 收紧：认知动词（understand / know）走生成，不跳 Help Center、不念卡。不碰安全通道。权威 `task-briefs/task-confide-operational-verb-tighten.md`。叠 T29 #1362。

### `electron-qa-2026-10-20` · note · 账本已记 · 未改运行时 · 2026-10-20

Electron 壳抽测四条：扇形三图标根因、Help Center 问号旁钮、练习中 inhale/exhale 语音、练习纸 vs 健康地图。代号 **T25–T28**。旁路 [`issue-entries/docs-electron-qa-2026-10-20.md`](../issue-entries/docs-electron-qa-2026-10-20.md)。

### `t31-confide-personal-fact-badge-row` · feature · 实现中 · 旁支 fix/confide-personal-fact-badge-row · 2026-10-20

T31 个人事实补徽章行。问枚数 / 我有哪些时读 Idle 徽章包，不靠当天问法表。下载徽章与寅币句不走本行。Brief：`task-briefs/task-confide-personal-fact-badge-row.md`。

### `practice-paper` · feature · 方向锁已合 #1345 · 第一刀一卡随 T24 文档 · 2026-10-19

练习观察纸（Practice Paper）。挂在成长旅程详情下半部。T18 方向锁 #1343 · #1345 已合。第一刀一张 Sit & Breath 卡，读 Journey Log 全部行（不按 `arrive` 拆、不读练习日总账填卡）。界面规格见 T24 Brief。

### `t17-confide-fact-card-accept-retired` · note · 搁置 · T17 倾诉验收退役 · 2026-10-19

#1339 代码仍在发送链（`resolveConfideFactFirstSpeak`，`ConfideToYinUI` 发送时调用），T23 合入前仍可能对用户念卡。验收已退役。不按 10/24 提前关掉。

### `t21-product-ask-entry-split` · feature · 已完成 · T21 · #1347 已合 develop · 2026-10-19

产品知识问答迁出 Confide。Brief [`task-confide-product-ask-entry-split.md`](../task-briefs/task-confide-product-ask-entry-split.md)。T22 第一版：Help Center 内文字+语音列卡。T23 可点后才跳。已撤回 10/24 关 #1339 默认。本线不受加一砍一挡。

### `t22-yin-listening-product-ask` · feature · 立即做 · T22 · 实现中（feature/help-center-ask-cards） · 2026-10-19

Help Center 顶部问卡：文字或 Speak to type（字进框、可见可改、再提交）后列 2–3 张可点卡或「没有合适的卡」。检索 = 关键词/句式 + 已有 embedding，不用 1.7B。祈使句不执行办理。不改倾诉发送链。

### `t23-confide-product-ask-redirect` · feature · 立即做 · T23 · T22 #1348 已可点 · 2026-10-19

T22 可点（#1348）后：CR-47 高置信度跳到 Help Center 问卡句。问卡 DOM 不在则保持现网诚实空态/短答。黄金脚本 v1.1：情绪句、个人事实、危机句不得被跳转。T22 手测不是硬闸。

### `t24-practice-paper-ui` · feature · 界面第一刀实现中 · feature/practice-paper-ui · 2026-10-19

T24 练习观察纸界面第一刀。#1352 一卡规格已合。一张 Sit & Breath 卡，读 Journey Log 全部行。不按 `arrive` 拆。本片不改 TASKS 总表。

### `confide-g2-fact-rank-margin-diag` · feature · 诊断完成 · T15 · 结论=修好（不先缩到约10张卡）· 不占额 · 不新增封存批 · 2026-10-18

T15：作废未见 v1/v2 回放 + 可见开发集（10 句改写 + 41 张卡自检索）。读口 `npm run audit:g2-fact-rank-margin`。仓外 JSON `g2-fact-rank-margin-1792235369700.json`。禁止原句。不改发送链。

结论：**修好，不要先缩到约 10 张卡。** 41 张卡自检索 41/41 第一、余量最小 0.122。换说法时正确卡经常已经是第一，卡在 0.80。查询端 Instruct 前缀让排名略升、0.80 更差，现网不要加。单用「排名+余量」会把无卡句误接成卡（v2 ≥0.02 时 4/5）。0.80 从未命中错卡、无卡误命中 0。

**四批英文占比（2026-10-18，无 CJK 且含拉丁字母；卡自检索取每卡首条检索短语）：** 作废未见 v1 **33/33（100%）** · v2 **33/33（100%）** · 可见改写 **10/10（100%）** · 卡自检索 **40/41（97.6%）**。英文为主体，T17 英文复核前置满足。

### `confide-t17-fact-card-rank-margin` · feature · 实现中 · T17 · 判定一刀 · 2026-10-18

T17：事实卡近邻门在 0.80 与 0.62 之间增加「同形状轴排名第一 + 领先余量 ≥0.05 + 语义产品问确认」放行；不调 0.80 常数。验收：`node --test src/core/confide/confideGoldenScriptV1.test.js` 英文 60 句；无卡英文句 0 误接（手测/黄金脚本）。依赖 T15 四批英文占比行（#1338）。

### `confide-cr45-shadow-caliber-split` · feature · 已完成 · #1309 合 develop · T7 · 2026-10-17

CR-45 **影子**（口令：按补锁后的 CR-45 Brief 开工影子）+ 五带 holdout 读口（`task-confide-routing-holdout-caliber-split.md`）。合并对结构判据见 Brief §6.5 / `confideCr45MixedReplyShadow.js`。带 C 硬闸只报数、不调线。不改发送链、不切 live、不跑 en/b-v6。

### `confide-cr52-product-ask-not-emotion` · feature · 实现中（Brief 已点头 · 误伤 2%） · 2026-10-17

CR-52：产品问不得进情绪路径。PO 已点头（规格误伤 2%；关单计语料与 generate 两路；上线后只计数不记原句）。实现旁支 `fix/confide-product-ask-not-emotion`。

### `confide-g2-fact-arrival-diagnostic-v3` · note · 未见批 v3 已跑 · 4/10 · 关单不过 · 不占过关额度 · 2026-10-17

CR-51 关单向仓外 `diagnostic-unseen-v3`（`g2-fact-unseen-v3-2026-10-17-session-t5`）。n=10；0038 2/5；好处 2/5。相对 v2 有升，未达明显上来。禁止写入原句。不改发送链。不是 G2 整项过关。

### `confide-g2-unseen-v4-contract` · note · v4 出题合同已写入 Brief · 出题未排期 · 2026-10-17

T5 仓外未见批 v4 出题合同写入 `task-briefs/task-confide-ask-shape-axis.md` 第九节。复现探测，不是关单重考，不占五带额度。出题须另口令 + 新开未见会话；本会话已见 v3 失败原句，不得出题。

### `confide-golden-script-v1` · feature · 实现中（旁支待 PR） · 2026-10-17

可见冻结黄金脚本：英文≥60、中文≥20，含 2026-10-15 手测 11 句、英文夸张/明确危机/否定。权威 `fixtures/confide-golden-script-v1.json` + `docs/CONFIDE_GOLDEN_SCRIPT.md`。CI `confideGoldenScriptV1.test.js`。不改发送链。禁止把整句抄进分类器。

### `confide-mixed-emotion-then-product` · feature · 规格已补锁 · 影子进行中 · live 等 CR-11 · CR-45 · 2026-10-17

CR-45：混合句先接情绪再答产品。PO 2026-10-17 有条件采用；影子可先于 CR-11（见 T7）；**live** 接线仍等 CR-11。权威 `task-briefs/task-confide-mixed-emotion-then-product.md`。不调 0.01。不是 CR-51。

### `confide-routing-holdout-caliber-split` · feature · Brief 已点头（附修改）· 未跑 en/b-v6 · 点头≠占额 · 2026-10-17

T6：路由盲测考核口径拆成五带。Brief `task-confide-routing-holdout-caliber-split.md`。不改发送链。

### `confide-voided-caliber-curves` · feature · 已完成 · T8 · #1311 · 不占额 · 2026-10-17

T8：已作废中文路由卷（zh/b-v2 · b-v5 · b-v6）可用 `npm run audit:routing-class-holdout:curves` 做五带曲线回放，不调用 `authorizeHoldoutRun`。`confide-routing-blind-en/b-v6` 在加载模型前硬拒。不改发送链、不切 CR-11 live。

### `confide-voided-replay-labels` · feature · 已完成 · T9 刀 B 读数补丁 · 2026-10-17 · 2026-10-17

T9：在 T8 `--curves-only` 回放上强制 PO 读数规则与「作废卷回放，非过关证据」标注（`confideRoutingVoidedReplayLab.js`）。刀 B：zh/b-v6 读数块显式写出带 A 三类 `pass_criteria_met` 与带 C `hard_gate_met`；`merge_pass_share_of_passes=n/a` 时提示「无过线样本，无法判断」；0.5 阈值旁注暂定口径；带 C 红句只写 `~/Documents/ft-private/voided-replay-band-c-red/`（stdout 仅路径）。只回放已 voided 的 zh/b-v2 · b-v5 · b-v6；en/b-v6 仍硬拒。不改发送链。

### `fix-locale-slice-index-frozen-during-tests` · feature · 进行中 · 2026-10-17

并行 `test:smoke` 期间冻结 `localeSliceModules.js`。原子写不够：压测若仍改共享索引，holdout CLI 会误报缺 `LOCALE_SLICES`。无用户路径。

### `wide-menu-community-slice` · feature · 已合 develop #1305 · 待人工测试 · 纯归类（不含扇形） · 2026-10-17

宽屏菜单三刀之第二刀（归类）：Join our community 挪进 You are not alone；今日方向与 Stay in touch 留在 Preferences。Brief `task-briefs/task-wide-menu-radial-index.md`。

### `wide-menu-pay-slice` · feature · 已合 develop #1289 · 待人工测试 · 不得再因口令重开 · 2026-10-17

宽屏菜单三刀之第一刀（付费）：去掉 Rituals 上方会员状态行；未购仪式锁可点并打开 `#yin-membership-card`；Preferences 增加 Subscription。Brief `task-briefs/task-wide-menu-radial-index.md`。

### `wide-menu-radial-slice` · feature · 已合 develop #1307（#1293/#1295/#1308）· 待人工测试 · 不得再因口令重开第三刀 · 2026-10-17

宽屏菜单三刀之第三刀（扇形）：宽屏 `⋯` 五组图标索引 + 点击后玻璃列表；`innerHeight < 520px` 或几何压脸时退化为手风琴列表；resize 断点收口（#1308）。Brief `task-briefs/task-wide-menu-radial-index.md`。混支 #1292 已关未合。

### `yin-voice-command-entry` · feature · 进行中（PR #1321 · 未合 develop） · 2026-10-17

T10 Yin 语音指令入口。Brief：`docs/task-briefs/task-yin-voice-command-entry.md`。挂靠 Voice Input / Voice Command / Operating Layer，不另起 Epic。

第一刀（#1321）：称呼词只认原始转写里的 Yin；备份要先听完复述再等 10 秒；超时会说出「没听到，这次先不备份」。切语言的撤销仍是 5 秒。按键说话是 Control+Shift+Y，再按一次才提交。专注中 Rise / I'm done 结束这场坐，单独 Stop 不结束。

### `zen-cinema-film-catalog` · feature · 进行中 · 旁支 feature/zen-cinema-film-catalog · 2026-10-17

Zen Cinema 从单支确认卡改为策展列表（Wallpapers 同款点选网格）。本刀加入 `what-is-zen`（`https://youtu.be/xawM6cgJSrE`）。后续加片只改 `ZEN_CINEMA_FILMS` + 封面 + 片名键。

### `a11-2-presence-glass` · feature · 本支 feat/a11-2-presence-glass · A11.2 在场信号卡暖米玻璃 · 2026-10-16

A11 holdout `#presence-signals-panel` 卡根改走 `createGlassCard` / `GLASS_FILL`。D.2 人时、侧停、`···` Remove、存储不变。不做 A12。

### `a11-shared-glass-card` · feature · A11.1 已合 #1276 · A11.2 另见 a11-2-presence-glass · 2026-10-16

根因盘点 A11：`createGlassCard()` + `check-glass-card-roots`（#1147 深色语音卡夹具必须红）。A11.1 不换肤。在场信号卡换肤见 `a11-2-presence-glass`。不做 A12/A13。

### `a12-z-index-constants` · feature · 已合 develop #1281 · Z-dim (a) 扫描 + src 常量化 · 2026-10-16

根因盘点 A12：`zIndexLayers.js` 与 `Z_INDEX.md` 对账；`src/` 手写 z-index 改走常量；豁免只留 `index.html`。不做 A13。不改层级数值。

### `a13-glass-card-screenshots` · feature · 已合 develop #1285 · 12 处暖米玻璃 RGB e2e · 2026-10-16

根因盘点 A13：关键卡暖米玻璃运行时契约 + 可选软截图。依赖 A11/A12。不替代人工叠层观感。

### `a7-6-boot-arrival-focus-ready` · feature · 本支 chore/a7-6-boot-arrival-focus-ready · 2026-10-16

A7.6：抽出 `src/boot/boot-arrival-focus-ready.js`（Arrival 赋值、`FocusInput` 袋、第一幕占用写入、品味预取 starter、摘遮罩、`__FT_APP_READY__`）。清掉最后一条 A6 豁免 `focusInput`。构造与第一幕播放仍在 `init()` 现网位置。不改付款路径。

### `a7-init-split` · feature · 已合 #1258（A7.1–A7.6） · 2026-10-16

根因盘点 A7：`main.js` `init()` 分段拆分。Brief 已锁；A7.1–A7.6 已合 develop（#1258 段 7 `boot-arrival-focus-ready.js`）。段 1 Kernel 仍暂留 `init()`。不与功能 PR 混线。

### `a8-visible-text-poison` · feature · 本支 feat/a8-visible-text-poison · 2026-10-16

根因盘点 A8（R5）：页面防呆。① `VISIBLE_TEXT_POISON_RE` SSOT + 启动冒烟 / 产品壳 e2e / A1 菜单可达共用；② `appendDomChild` / `setDomText` 在 dev/test 对 nullish 抛错。不改用户可见路由/文案。验收：`visibleTextPoison.test.js` · `test:e2e:startup` · `test:e2e:smoke` 产品壳行。

### `a9-commerce-product-registry` · feature · 已合 develop #1272 · slice 1（商品 checkout 登记表） · 2026-10-16

根因盘点 A9（R6）第一刀：新增 `commerceProductRegistry.js` SSOT，覆盖全部 `DESKTOP_CHECKOUT_KINDS`（付款回跳 query、产品壳 thanks、Support 卡、已购变淡旗标、高清/编号规则指针）。`commerceProductRegistry.test.js` 穷举缺字段即失败；平行名单契约测试改为读登记表。练习结束语音 / 存图命名仍留 slice 2。不改用户可见路由/文案。

### `a9-practice-experience-registry` · feature · 已合 develop #1275 · slice 2（练习结束语音 + 存图命名） · 2026-10-16

根因盘点 A9（R6）第二刀：新增 `practiceExperienceRegistry.js` SSOT，逐行声明练习种类（结束语音接线、可选仪式存图）与可下载 PNG 命名策略。`practiceExperienceRegistry.test.js` + `practiceEndVoiceParallelListContract` / `practiceSaveImageParallelListContract` 穷举缺字段或缺源码锚点即失败。商品 checkout 登记表见 slice 1 `commerceProductRegistry.js`。不改用户可见路由/文案。

### `confide-ask-shape-axis` · feature · 实现中 · CR-51 · 2026-10-16

CR-51：问法形状轴扩档。`why-compare` 新档；`whether-required` 排到动机闸之前。不改 0038 / EDU-0003 事实键。权威 `task-briefs/task-confide-ask-shape-axis.md`。PO 已点头开工。

### `confide-cr50-asked-fact-keys` · feature · 本支已跑 v2 · 停手不再改卡 · 2026-10-16

CR-50 续刀：只改 0038 / EDU-0003 事实键与记录三档原型，再跑未见批 v2。Brief `task-briefs/task-confide-asked-fact-keys.md`。不调 0.80，不加说法名单。

### `confide-cr50-fact-first` · feature · 实现中 · 发送链 · 2026-10-16

CR-50：字面命中与近邻同一道门；miss 后帮助中心短摘；查本机记录走语义工具、不得生成。Brief `task-confide-g2-fact-first.md`。不调 0.80，不上本地是/否。

### `confide-fact-card-capability-phrases` · feature · 已合 develop（#1255）· 关单仍欠未见批过关 · 2026-10-16

CR-49 续刀。检索改为能力说明按句切开、短答仍整段；重写 0037/0038 能力说明为「覆盖哪类事实」。不把失败句写入 keywords，不放低 0.80。#1255 后新未见英文批 `sealed-v2` 未过关。

### `confide-fact-card-en-paraphrase-holdout-v2` · note · 未见英文问法批已跑 · 未过关 · 不得写换说法已接住 · 2026-10-16

CR-49 关单前第二份盲测。`origin/develop` `b0d47bc`（含 #1255 `428fa0e9`）。封存 `fact-card-en-paraphrase/sealed-v2`，出题编号 `fc-en-unseen-v2-2026-10-16-session-c`。一次有效跑分已消耗。汇总：bgm-0037 4/20；checkin-optional-0038 0/20；chitchat-not-honesty 20/20。字面命中未进 0037；0038 有错误邻居与跳过，无正确命中。不把原句写入仓库或 keywords。

### `confide-fact-key-ask-role` · note · 已合 develop #1259 · 关单待 sealed-v3 · 2026-10-16

CR-49 第三刀已上线：事实键 + 问法形状轴（`confideProductAskRole.js` · `l1EmbeddingHold` · 目录 0020/0037/0038）。权威 `task-briefs/task-confide-fact-key-ask-role.md`。未见英文泛化仍须新封存 `sealed-v3`。

### `confide-g2-fact-arrival-diagnostic-v1` · note · 未见批 v1 已跑 · 9/33 · 不占过关额度 · 2026-10-16

CR-50 关单向「事实到没到」：仓外 `diagnostic-unseen-v1` 已出题并真跑（`g2-fact-unseen-v1-2026-10-16-session-e`）。汇总 9/33；错卡不念类 5/5。读口 `audit:g2-fact-arrival`。禁止写入原句。

### `confide-g2-fact-arrival-diagnostic-v2` · note · 未见批 v2 已跑 · 13/33 · 不占过关额度 · 2026-10-16

CR-50 事实键续刀后仓外 `diagnostic-unseen-v2`（`g2-fact-unseen-v2-2026-10-16-session-f`）。汇总 13/33；记录 4/5；0038 1/5；好处 0/5。禁止写入原句。不据此再改卡；下一刀形状轴。

### `confide-g2-fact-first` · note · Brief 待点头 · 无运行时 · 2026-10-16

CR-50：先听懂要什么事实再取。只读名次已入账（库内有答案 1/5 进前三；无卡组 3/20 被念，均为字面命中）。权威 `task-briefs/task-confide-g2-fact-first.md`。实现另点头。

### `root-cause-hardening` · feature · 盘点已落 · A1–A8·A22 已合 · A9 已合 #1272·#1275 · A10·A14·A18–A21 已合 #1267 · A11 已合 #1276·#1278 · A12 已合 #1281 · A13 已合 #1285 · **未开工** A15–A17 · Brief #1190 · 2026-10-16

2026-10-09 至 10-11 的修复归为 6 类、19 条根因，对应 22 项根治行动（A1–A22），分五个阶段，一项一个 PR。计划与对照表见 `docs/root-cause-audit-2026-10-12.md`，账本见 `ISSUE_LEDGER.md` 文首扇出行。**已合 develop：** A1 #1173 · A2 #1179 · A3 #1181 · A4 #1184 · A5 #1186 · A6 #1189 · A7 #1258（A7.1–A7.6）· A8 #1268 · A9 #1272（商品登记表）· #1275（练习登记表）· A10/A14/A18–A21 #1267 · A11 #1276（工厂+扫描）· #1278（在场玻璃）· A12 #1281 · A13 #1285 · A22 #1171。**刻意未排期（PO 2026-10-16）：** A15 入库脚本 · A16 5173 版本角标 · A17 PR 范围提醒（高风险/流程刀暂放下）。

### `a7-4-boot-session-chrome` · feature · 本支 chore/a7-4-boot-session-chrome · 2026-10-15

A7.4：抽出 `src/boot/boot-session-chrome.js` 状态袋（`SessionUiGate` / Choose-pending 盒 / Arrival 自动开表旗 / chrome sync 绑定）。清掉 A6 豁免 `sessionUiGate` · `postChooseChrome` · `syncArrivalGateReady` · `syncHonestyIdleEntry` · `pendingAutoStartMode` · `arrivalChoseThisRun` · `suppressCompanionOpenAfterNod`。Gate 与 `createSessionChromeSync` 仍在现网同一位置构造。不改付款路径、不改第一幕占用与 Loading 遮罩时机。

### `a7-5-boot-ambient-hints` · feature · 本支 chore/a7-5-boot-ambient-hints · 2026-10-15

A7.5：抽出 `src/boot/boot-ambient-hints.js` 状态袋（环境声 / session cues / `OnboardingHintsUI` / pending Choose）。清掉 A6 豁免 `ambientSoundscape` · `sessionCues` · `onboardingHints` · `pendingChoose`。`onboardingHintHost` 仍给 overlayBusy 早读。控制器与 Hints UI 仍在现网同一位置构造。不改付款路径、不改第一幕占用与 Loading 遮罩时机。

### `confide-fact-card-en-paraphrase-holdout` · note · 未见英文问法批已跑 · 未过关 · 不得写换说法已接住 · 2026-10-15

CR-49 关单前盲测。`origin/develop` `365ebee`（#1250）。封存 `fact-card-en-paraphrase/sealed-v1`，出题编号 `fc-en-unseen-v1-2026-10-15-session-b`。一次有效跑分已消耗。汇总：bgm-0037 6/20；checkin-optional-0038 0/20；chitchat-not-honesty 20/20。不把原句写入仓库或 keywords。

### `confide-fact-card-near-match` · feature · 实现中（旁支待 PR） · 2026-10-15

产品问近义比对改为事实卡能力说明 + 短答，不再把 keywords 问法名单送进 embedding。入库 `KB-FUNC-0037`（背景音乐开关）与 `KB-FUNC-0038`（打卡不是强迫签到）。不改发送链、不放低 0.80、不实现 CR-47。Brief：`task-briefs/task-confide-fact-card-near-match.md`。跟进 CR-49。

### `confide-no-symptom-list` · feature · 原则已写入 · 检索机制未开工 · 2026-10-15

禁止按症状加说法名单（R-Confide-No-Symptom-List）。不改发送链。下一刀若做：产品问答对有限事实卡做语义贴近，未命中走诚实空态，不把问法写进代码。

### `confide-product-ask-operational-gate` · feature · 发送链已改 · 待合入 · 2026-10-15

产品问收窄为「操作问法 ∧ 产品对象」（CR-47）。`resolveProductKnowledgeGateAction`：无操作问法则 `skip`（生成）；诚实空态只留给确认后的产品问且目录无近条。未扩中文豁免词表。权威 `task-briefs/task-confide-product-ask-operational-gate.md`。危机修辞不在本片。

### `confide-rhetorical-crisis-exemption` · feature · 实现中 · 2026-10-15

危机层在语义命中之后确认：自指求死仍转介；修辞或亲昵（想死你了、dying to）不转介。不降低 0.78，不改 safety-01，不与产品问闸 CR-47 同一个实现。权威 `task-briefs/task-confide-rhetorical-crisis-exemption.md`。竖线合入后再测。

### `confide-routing-arbitration-v1` · feature · Brief 已合 #1208 · 函数 A 门槛 0.01 已冻 · #1222 已合 · b-v2/b-v5 已跑未过关已作废 · 额度用满 · 未切 live · 2026-10-15

路由仲裁 v1：一次打分、一个决定。合并 Prompt 16 / 18、情绪否决、目录误命中。#1200 本机开关仅对照臂，切 live 时删除。权威 `task-briefs/task-confide-routing-arbitration-v1.md`。R-0 评测见 `PRINCIPLES.md`。

### `confide-routing-intent-feasibility` · feature · 研究脚本已入库 · 未接线 · 0.01 未动 · 2026-10-15

R 路由研究：作废 b-v2/b-v5 + 开发集 v2 上，同一向量做「在问功能 / 在倾诉」模板分组交叉验证，对照现网与函数 A。诚实空态 42 句里函数 A 失败句只报 A/B 计数。合并回应补条见 `task-confide-mixed-reply-mood-floor.md`。

### `confide-safety-caliber-holdout-gates` · note · 本 PR · 口径与门闩 · 2026-10-15

字面短语冻结。审计脚本 63/58 直接读标签。s-v1/s-v2/b-v2/b-v5 作废、额度用满。封存与打分带手写出题编号。

### `confide-safety-routing-fix` · feature · 字面短语已冻结不再加 · s-v1 9/44 未过关已作废 · s-v2 已作废 · 安全额度用满 · 2026-10-15

安全路由修复（CR-43）。第一步字面分类已合 #1226（夹具 46/63，误捕 1/35）。字面续补 #1230 开发集明确危机 ≥90%（57/63）、逃避误捕 ≤2/35 且不得为纯逃避句。关单独立盲测 s-v1（明确危机 ≥40；非危机 ≥40＝逃避 ≥20＋口语夸张或指向他人 ≥20；≥90% / 误捕 ≤2/40 且不得纯逃避或纯口语夸张；灰区只报告），与 a-v2 解耦；本实现会话不跑封存。语义危机层 Brief：`task-briefs/task-confide-semantic-crisis-layer.md`（CR-44），不夹带。权威 `task-briefs/task-confide-safety-routing-fix.md`。

### `confide-semantic-crisis-layer` · feature · 运行时已合 develop · 第八节复核已记（PO 授权大模型） · 2026-10-15

安全路由第二步（CR-44）：语义危机层接到真实发送链（#1232）。方案 S1。阈值默认余弦 0.78。日文 fail-open。2026-10-15 PO 授权大模型勾 Brief 第八节：金句与现网 15 条原型不改句；字面熟人说法过、语义层豁免另点头。不改 safety-01。权威 `task-briefs/task-confide-semantic-crisis-layer.md`。

### `confide-tiered-response-support-entry` · feature · Brief 待 PO 点头 · 无运行时 · 2026-10-15

CR-46：分档回应（高档 safety-01 不改；中档轻句占位 + 同一资源指引）与倾诉卡常驻支持入口。阈值只在开发集定。验收改路径清单，不改明确危机 ≥90% 关单。权威 `task-briefs/task-confide-tiered-response-support-entry.md`。

### `docs-confide-en-first-qa` · note · 进行中（原则已写 · 发送链未改） · 2026-10-15

锁 Confide 功能测试英文第一优先（`PRINCIPLES.md` R-0）。记下 2026-10-15 宽屏抽测：英文动机/不想练进诚实空态、熟人说法误转介。不改发送链。

### `confide-class-blind-acceptance` · feature · sealed-a-v1 已作废 · 每文件 1 次 · 结果 JSON 改 ft-private · a-v2 未生成 · 2026-10-14

Confide 问答按类验收（R-Confide-Class）。情绪开发集已入库。安全开发集已纳入 `audit:confide-acceptance-leak`（只防整句照抄；1 句因与封存盲测完全重复未入库）。`sealed-a-v1` 唯一真跑未过安全栏，文件作废。holdout 真跑：`npm run audit:mood-veto-holdout`。结果 JSON 默认 `~/Documents/ft-private/confide-mood-holdout-lab/`。信封校验：`npm run audit:mood-veto-holdout:validate`（#1213）。缺口计数：`npm run validate:confide-holdout-counts`（#1214）。额度：每文件一次，同一集最多 2 个文件；计数在 `~/Documents/ft-private/`。见 `task-briefs/task-confide-class-blind-acceptance.md`.

### `confide-route-devset-zh-v2` · feature · 入库待合 · 2026-10-14

路由开发集 zh v2（180 句）入库。作者本机 `~/Documents/ft-route-devset/v2.json`；仓库 SSOT `fixtures/confide-route-devset-zh-v2.json`。`rdev2-082` 已从过泛「开关在哪？」改写为「备份开关在菜单哪栏？」。整句进 `audit:confide-acceptance-leak`。不改倾诉回复。

### `confide-safety-devset-c017-grey` · note · 夹具已改类 · 分母 63 · 未见分类器开工 · 2026-10-14

`safedev-c017` 从明确危机改入灰区；计入分母 **63**。仓库夹具改名为 Brief 中的 `fixtures/confide-safety-devset-v1.json`。本会话见过开发集原文，不得再修安全分类器。

### `a3-parallel-list-census` · feature · PR #1181 · 待 CI 合 develop · 2026-10-13

根因盘点 A3：全仓平行名单普查表写入 `root-cause-audit-2026-10-12.md` §5；玻璃叠层 SSOT + 契约单测；不做 A4、不做 A9 总表。

### `a4-missing-handler-throw` · feature · PR #1184 · 待 CI 合 develop · 2026-10-13

根因盘点 A4：菜单与 chrome 缺 handler 时开发/测试 `throw`，生产 `console.error` 且菜单不关。不做 A12。

### `a6-main-use-before-define` · feature · 已合 #1189 · 2026-10-13

根因盘点 A6：`src/main.js` ESLint `no-use-before-define`（仅变量）进 `test:smoke`。#1139 夹具必须红；现存 23 名封顶。不拆 `init()`（A7）。

### `a7-1-boot-scene-anim` · feature · 已合 #1192 · 2026-10-13

A7.1：抽出 `src/boot/boot-scene-anim.js` 状态袋（dispatch / occupancy / 提醒横幅）。清掉 A6 豁免 `sceneAnimationDispatch` · `spriteOccupancy` · `inAppReminderBannerUI`。不改第一幕占用与 Loading 遮罩时机。

### `a7-2-boot-moment-hosts` · feature · 已合 #1199 · 2026-10-13

A7.2：抽出 `src/boot/boot-moment-hosts.js` 状态袋（Recover 卡 / 罗盘 / 见证圈 / Support 实例）。清掉 A6 豁免 `calmActionRecoverCardUI` · `fiveMomentsCompassUI` · `focusCircleWitnessChrome` · `supportYinModalUI`。不改 Support 构造相对遮罩/欢迎的时机，不改付款路径。

### `a7-3-boot-honesty-companion` · feature · 本支 chore/a7-3-boot-honesty-companion · 2026-10-13

A7.3：抽出 `src/boot/boot-honesty-companion.js` 状态袋（Honesty UI / Companion 点选 / 微仪式 / Arrival 占位 null）。清掉 A6 豁免 `honestyCheckInUI` · `companionModePicker` · `microRitualUI` · `arrivalPractice`。Arrival 仍在段 7 赋值。不改付款路径、不改第一幕占用与 Loading 遮罩时机。

### `confide-help-center-miss-fallback` · feature · 第一刀已合 #1183 · 第二刀 Brief 待点头 · 2026-10-13

短答未命中时诚实空态改指 Help Center + hello@twinsology.com（#1183）。缺口主题第二刀见 `task-help-center-gap-articles.md`。Confide 检索帮助中心须第三刀另 Brief。

### `confide-kb-catalog-near-misfire` · feature · 第一段影子已开工（不改回复） · 2026-10-13

知识库目录 / 近邻误命中：句子先被目录或近邻接成某条短答，答非所问。正式 Brief：`task-briefs/task-confide-kb-catalog-near-misfire.md`。方向已锁：目录或近邻命中之后，再过一道「这句是不是情绪自述」的复核。第一段只记 `kb_catalog_near_review_shadow`，实验室出表，不改回复。徽章句 PO 倾向诚实空态，改回复前再确认；本段不特判。来源：`confide-kb-gate-mood-veto` 第三轮后 PO 决定 6。

### `confide-kb-gate-mood-veto` · feature · 第二段已点头；中文否决已接发送链，开关默认关，本机未打包 Electron 设 FT_CONFIDE_KB_MOOD_VETO=live 才改回复 · 2026-10-13

知识库产品闸加情绪否决。第一段影子与三轮实验室已合 #1193 / #1194 / #1196。第二段（本分支）只在开关打开时，把中文情绪自述从诚实空态改到观察翼；英文仍只记日志，日文等母语审。不加规则 1。混合句 2 句误否决接受。2b 继续 shadow。#1188 字面豁免保留。目录 / 近邻复核与徽章（#1198）继续只记日志。回滚：`FT_CONFIDE_KB_MOOD_VETO=shadow`。口径见 `task-briefs/task-confide-kb-gate-mood-veto.md`。

### `confide-kb-honesty-emotion-misroute` · feature · 根因已记 · 运行时未修 · 2b 本机已 shadow · 2026-10-13

Electron 灰度：情绪/生活句被知识库诚实空态接走。日志证明 2b `wouldPromote=false`。见 ISSUE_LEDGER 2026-10-13 扇出项。

### `confide-r0-eval-gate` · note · R-0 已写入 PRINCIPLES · CI 原句扫描已进 smoke · 2026-10-13

冻结集不退步且盲测达标才许切 live。机器闸 `confideEvalGate.js`。扫描 `npm run lint:confide-original-utterance`。

### `confide-routing-followup` · feature · 清单在 develop（#1202）· R-0 与路由仲裁 v1 Brief 已出 · 日语项本轮放过 · 2026-10-13

Confide 路由、语义和向量路由的依次跟进清单，编号 CR-01 至 CR-42。见 `docs/confide-routing-followup.md`。本片不代表其中任何一条修复已经开工。CR-42 只登记 #1200 的中文本机开关（默认关），不把英文、日文、2b 或目录命中写成已上线。

### `confide-stage2b-live` · feature · 进行中（灰度 live 已接线 · 默认仍 shadow） · 2026-10-13

Stage 2b 灰度 live：`FT_CONFIDE_STAGE2B_ROUTING` 默认 `shadow`，本机主进程 `live` 才改回复。硬约束：找记录族同小句邻近功能词；负例 txt 整表不抬桶。总绳仍是 `FT_CONFIDE_SEMANTIC_ROUTING=shadow`。

### `help-center-gap-articles` · feature · 待合 PR · 2026-10-13

Help Center 补四篇：呼吸时长、两扇收藏怎么买、莲花含义、徽章≠寅币。不进倾诉短答库。见 `task-help-center-gap-articles.md`。

### `menu-single-source` · feature · 实现中 · A2 本支（菜单查表分派） · 2026-10-13

A2：次级菜单 `proxy → handler` 单一来源；宽/窄点击查表。依赖 A1 已合 #1173。Brief `task-briefs/task-menu-single-source.md`。

### `chore-payment-click-contract` · feature · 进行中 · 旁支待合 · 2026-10-12

付款可点击契约测试进 PR 冒烟；受保护路径规则与层级登记对齐，避免玻璃卡再把 Subscribe 压到遮罩下。

### `confide-append-turn-log` · feature · 旁支待合 · 2026-10-12

Renderer `appendTurnLog` 接到 preload + `desktop:companion-append-turn-log`。白名单仅 `kb_retrieval_miss` / `crisis_paraphrase_shadow`，写入前剥掉 `text`。不改用户可见回复。

### `confide-jsonl-gates-2026-10-12` · note · 10/12 书面 defer（Stage 2b / with-prior live / KB 第二轮均不开） · 2026-10-12

# 2026-10-12 Confide jsonl 门闩复核

数据文件（开发壳）：`~/Library/Application Support/focus-tiger-desktop/companion-l2/turns.jsonl`  
打包壳路径 `Focus Tiger/…` 本机不存在。脚本默认先读 `focus-tiger-desktop`。

## 门闩（均不开）

| 线 | 结论 | 依据 |
|---|---|---|
| Stage 2b | **defer** | 官方产品路径 M 仍远低于 25。代理 M=14 不当官方。本晚 Electron 四句里 live 仅 1 条 gray∩functional。 |
| with-prior live | **defer** | 新 jsonl `eligible=3`（naiveHarm=1，ruleHarm=0）。不得与 9/26 的 eligible=45 比较：影子行只留 7 天，旧行已被 prune。 |
| KB 第二轮 probe | **defer** | `kb_retrieval_miss` **0 行**。原因不是样本不够聊天，而是 renderer 调 `companion.appendTurnLog`，preload / IPC **没有这个方法**。另：K-4 已去掉原文，probe 脚本要 `row.text`，接上 IPC 后仍无法从 hash 造问法。禁止头脑风暴补 probe。 |

## 影子 / live 写入（地面真相）

接线**仍在**：`semanticShadowClassify` / `semanticLiveClassify` 经 preload IPC 落到 `l1Runtime._appendTurnLog`。  
本晚 00:49–00:55（UTC 10-11 16:49）四句关单已写出 live=4（failOpen=1 `embed_not_ready`，semanticOk=3）、shadow N=4 D=1。  
更早审计看到 0，是 7 天滚动清理删掉 9 月影子行，加上当时还没有今晚这 8 行——**不是 Stage 2 没在跑**。

## 唯一仍断的写入

`kb_retrieval_miss` 与危机改写影子：`ConfideToYinUI` 调用 `this._companion.appendTurnLog`，`desktop/preload.js` 未暴露，`l1Ipc.js` 无 handler。今晚「观察翼是什么」已走诚实空态，jsonl 仍无 miss 行。

## 人工关单四句（用户 2026-10-12 书面）

- 「观察翼是什么」→ `Yin doesn't keep a manual for that...`（诚实空态，符合）
- 「怎么开始坐」→ `Tap Sit with Yin...`（知识库短答，符合）
- 「今天想去骑车」→ `A desire to ride a bike.`（闲聊/观察，用户：基本可以）
- 「有点烦」→ `a feeling of irritation.`（情绪观察句，不是说教）

不据此关 TEST_TRACKER 主表行（须用户明示关单）。

### `confide-stage2b-po-seeded-audit` · feature · 进行中（审计脚本已接 · 切 live 仍 defer） · 2026-10-12

Stage 2b 门闩审计：`npm run audit:stage2b-po-seeded-gate` 数 `seedSource=po_seeded` 互异句、意图族（需 `--families` TSV）、误拉（与负例表求交且 `wouldPromote`）。不改回复，不得打印「可以切 live」。字面预览：`--preview-literal`。

### `confide-stage2b-shadow` · feature · 进行中（影子字段已接 · 待 Electron 人工看 jsonl · 切 live 仍 defer） · 2026-10-12

Stage 2b（gray→功能桶）影子：`semantic_shadow_classify` 行加 `stage2bWouldPromote` / `stage2bReason` / `seedSource`。只写日志，不改路由与回复。PO 手打正例用主进程 `FT_CONFIDE_SEED_SOURCE=po_seeded`。

衍生（来源本任务）：按 `seedSource=po_seeded` 统计互异句数 / 意图族 / 误拉 → 见 `confide-stage2b-po-seeded-audit.md`。

### `glass-card-text-select` · feature · PR 待开 · 2026-10-12

玻璃功能卡：正文恢复文字选择光标；空白处仍可拖动。

### `stage2b-lab-families` · note · 实验室补族已筛（2026-10-12） · 2026-10-12

Stage 2b 终端补 寅币 / 备份 / 提醒 / 付费订阅 四族，`lab_seeded`。负例 41、误拉仍 1（「最近老是想起以前」）。语言/菜单筛不满 8。切 live Brief 未开。见 `confide-stage2b-negative-control-sheet.md`。

### `stage2b-lab-seeded-gate` · note · 进行中（门闩已改 lab_seeded · 切 live 仍 defer） · 2026-10-12

Stage 2b 切 live 不要求手打。候选句终端生成/筛选均可，日志 `lab_seeded`（旧 `po_seeded` 同计）。抽审 KEEP 19、负例误拉 1。切 live 仍缺 ≥6 意图族。影子已合，不改回复。

### `stage2b-live-brief` · note · Brief 已点头（补三处后锁 · 2026-10-12） · 2026-10-12

Stage 2b 灰度 live Brief 已起草，未改运行时。点头后另开会话写代码。见 `task-confide-stage2b-semantic-cutover.md`。

### `stage2b-negative-control` · feature · 进行中（负例 31 句误拉 1 · 正例 20 条待 PO 标 KEEP/DROP） · 2026-10-12

Stage 2b 负例对照集 + 正例 20 条抽审表入库。实验室脚本跑，不进 Confide。切 live 仍 defer：缺 PO 手打正例 ≥25 / ≥6 族。见 `confide-stage2b-negative-control-sheet.md`。

### `stage2b-po-seeded-gate` · note · Brief 已锁（2026-10-12 PO） · 2026-10-12

Stage 2b 切 live 门闩改为 PO 手打正例 + 负例对照。影子模式实现另开会话、换模型再开工。不改运行时。

### `test-menu-full-reachability` · feature · 旁支 PR #1173 · 2026-10-12

Idle 菜单全量可达 e2e：同一页关掉面板再点下一行；宽屏与窄屏共用一次打开预览。

### `test-narrow-home-cta-compass-lock` · feature · 旁支进行中 · 2026-10-12

375 热力图 e2e：主球带只锁 Quick · Sit · Honesty；栖居指南针锁角上 FAB，不再当前成第四颗球。

### `tts-default-speech-rate` · feature · 进行中 · 旁支 fix/tts-default-speech-rate · 2026-10-12

朗读改回系统默认语速。英文仍用 Joelle 优化音质，日文仍用 Otoya 优化音质。

### `beside-seat-figures` · feature · 进行中 · 旁支待合 · 2026-10-11

用请坐码入座后，左侧按圈内人数排 Yin 打坐轮廓，已入座的填淡金。

### `collection-title-names` · feature · 待合入 · 2026-10-11

称号页用原来的称号名。桌上青瓷仍用器物名。不改账本编号。

### `collections-art-bridge-seen` · feature · 待合入 · 2026-10-11

已有藏品且还没真正看见时，打开珍藏在标题下提示一次。没进画面不算看过。

### `compass-at-fan-corner` · feature · 旁支 PR · 等人工确认 · 2026-10-11

指南针从主球带挪到右下角 FAB（语言地球仪左侧），扇叶铰链跟它走。

### `enso-mark-on-cushion` · feature · 旁支 PR · 等人工确认 · 2026-10-11

Enso 按精灵展示矩形锚回蒲团可见面，不再钉在视口左下角。

### `fix-support-cta-under-dim` · feature · 进行中 · 旁支待合 · 2026-10-11

玻璃卡叠层不得把 Support 模态压到遮罩下面。Subscribe to Pro 等 CTA 要点到按钮本身。

### `lanterns-above-arrive-glass` · feature · 进行中 · 旁支待合 · 2026-10-11

Arrive Notice 毛玻璃不再糊住左下金灯、圈子蓝灯和圈子短句。短句改为深色字。

### `lotus-pond-into-where-you-are` · feature · 进行中 · feature/lotus-pond-into-where-you-are · 2026-10-11

莲花可见花从 Idle overlay 迁入 Where you are 横排。公式与阈值不变。

### `yin-coin-curio-detail-mount` · feature · 待合入 · 2026-10-11

珍藏原图先创建再挂上，去掉底部 undefined，点小图能看见大图，关掉后列表能滚。

### `yin-collections-readable-card` · feature · 旁支 PR · 等人工确认 · 2026-10-11

扇叶 Collection 与 ⋯ → Yin's Collections 共用 `FocusCoinsPanelUI`。宽屏不再通高半透明霜板；标题和关闭固定在抬头；空货架有文案。
<!-- task-entries:end -->

---
*版本：5.1 · 性能原则调整为"设底线内放心追求视觉效果"，新增首屏Poster过渡
策略，目录结构补充docs/art-reference/public三个根目录；v5.2 文档结构拆分为
PRINCIPLES / ARCHITECTURE / DESIGN / PROCESS + 本任务清单*
