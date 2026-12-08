# Task Brief · T112 站内通知中心方案（只文档）

> **状态（2026-12-08）**：**方案稿 · 待 PO 点头** · 本文件无运行时。  
> **代号**：**T112**（通知中心产品方案）。  
> **类**：**B 类**（首页新入口 + 用户可见消息面 + 偏好语义）。  
> **槽位**：文档刀；实现须 PO 点头后另开 **T113**（站内 + 入口）等。  
> **产品名**：Samatia（对外仍可能见 Focus Tiger 字样，实现时跟 T87 改名进度）。  
> **不是**：T44 坐满系统通知（#1410）、应用内练习提醒横幅（#463 / 共享资源 `reminder-preference.v1`）、.ics 导出（[`task-ics-reminder-export.md`](./task-ics-reminder-export.md)）、PWA Push（#180 明确不做）、Newsletter **群发**接线（[`NEWSLETTER_CAPTURE.md`](../NEWSLETTER_CAPTURE.md)）、本刀改 `src/` / Worker。

**口令**：`按 T112 通知 Brief 点头` = PO 书面同意后，才可派 **T113** 实现。在此之前 **`按 T112 Brief 开工`** 仅指**本文档刀**（已完成则勿重写）。

---

## 1. 背景与用户原话

Samatia **缺少「通知」这一层**：用户回来不知道最近有什么值得看的产品更新、系统说明，以及自己在练习与成长上的**里程碑式**进展（不是每分钟刷一条）。

用户原话要点（登记见 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) → [`issue-entries/docs-t112-notifications-brief.md`](../issue-entries/docs-t112-notifications-brief.md)）：

1. **缺 notifications**（站内消息面，不是强推 OS/Push）。  
2. **首页要有入口**（对照 [`HOME_INVENTORY.md`](../HOME_INVENTORY.md)：现网**无**通知相关 H-ID）。  
3. 内容须覆盖：**练习进展**（呼吸 / 专注坐 / 正念冥想）、**personal growth / personal evolution**，以及**新产品发布**、**系统消息**等用户真正关心的系统事件。

[`TASKS.md`](../TASKS.md) **任务九**只锁了语气（克制、陪伴式、「它在等你」），**没有**后续设计与实现；本 Brief 把任务九的 Layer 2 **收敛为站内通知中心**，不扩成 PWA Push。

治理：用户可见方案 → **B 类**；协调员须 PO 点头后再派实现（[`COORDINATOR_HANDBOOK.md`](../COORDINATOR_HANDBOOK.md) · [`WORKFLOW.md`](../../WORKFLOW.md) Brief 门禁）。

---

## 2. A/B 判定

| 项 | 判定 |
|---|---|
| 用户可见面 | **是**：新 chrome 入口、列表/详情、已读未读、可选关闭某类 |
| 文档类 | 本刀只写 Brief + 账本 |
| 结论 | **B 类** · 实现 **禁止**在 PO 未点头前开工 |

---

## 3. 相邻旧件（禁止撞车 / 禁止重做）

| 主题 | 事实 | 与 T112 关系 |
|---|---|---|
| **T44** 系统通知 | [#1410](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1410) 已合 · Brief [`task-keyboard-shortcuts-system-notification.md`](./task-keyboard-shortcuts-system-notification.md) | **仅**自然坐满且 tab/托盘不可见时 OS 通知；**不进**通知中心队列，**不**改文案门类 |
| 练习提醒 **横幅** + 鹦鹉 | [#463](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/463) · [`SHARED_RESOURCES.md`](../SHARED_RESOURCES.md) `InAppReminderBannerUI` | 每日时刻「温和等待」；**不是**通知中心；H-90。用户关掉横幅 ≠ 关掉成长类通知 |
| **.ics** 导出 | [#1684](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pr/1684) · [`task-ics-reminder-export.md`](./task-ics-reminder-export.md) | 日历文件；**不**写入站内收件箱 |
| **PWA Push** | [#180](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/180) | **明确不做** Push 订阅/发送；T112 **不**借 PWA 补 Push |
| **Newsletter** | [`NEWSLETTER_CAPTURE.md`](../NEWSLETTER_CAPTURE.md) | 欢迎信已发；**群发未接线** · KV 名单 · 语气已无 streak FOMO |
| **T93** 邮箱登录 | [#1930](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1930) · 邀请包默认关闸 | 邮件 OTP ≠ 通知中心；外发通道见 §4 |
| **首页 v2** | [#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005) **已合 develop**（`homeLayoutV2` 默认关） | 入口策略见 §7 |
| **Yin Evolution** | [`YIN_EVOLUTION.md`](../YIN_EVOLUTION.md) · Epic [#640](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/640) / [#643](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/643) | P0 **静默入账、可回看**；禁止再弹庆祝墙 |
| **Growth Journey** | [`GROWTH_JOURNEY.md`](../GROWTH_JOURNEY.md) · `growthMetricsRegistry` | 阶段来自 `scoreEligibleLifetimeMinutes`；**不是**通知公式 |
| **桌面软更新** | H-27 `#ft-soft-update-prompt` · [`task-web-soft-update-prompt.md`](./task-web-soft-update-prompt.md) | 芯片与通知中心**职责切开**：芯片 = 立即动作（刷新/重启）；收件箱可重复摘要「为何更新」**仅当**用户当时错过 |

---

## 4. 通道决策草案

### 4.1 主通道：站内通知中心（In-app inbox）

- **形态（实现刀建议，本 Brief 锁原则）**：Idle 可打开的**列表**（按时间倒序），支持单条已读、全部已读、按类静音；**无**红点连签、无「你落后了」计数。  
- **存储**：第一版 **本机**（`localStorage` / 与现有 `focus-tiger.*.v1` 风格一致）；**不要求**账号同步（与 T93 旅程备份**可选**未来扩展，非 T112 范围）。  
- **与叠层**：打开收件箱 = 普通玻璃卡/面板；须登记 `Z_INDEX.md`；**不得**挡 `#yin-support-fab` 与 Support 五卡（[`00-protected-paths.mdc`](../../.cursor/rules/00-protected-paths.mdc)）。

### 4.2 可选外发：邮件（**本方案不实现**）

| 选项 | 利弊 | 建议 |
|---|---|---|
| **A · 复用 Newsletter KV + Resend 事务信** | 已有域名/DKIM、欢迎信语气已批；**无**群发端点；名单 ≠ 全部用户 | **产品发布 / 季度说明**可讨论走「偶发信」，与站内**同文案、同频控**；须单独 Brief（**T114**） |
| **B · 按事件触发交易信**（例：阶段抵达邮件） | 易打扰；与「不焦虑」冲突 | **默认不做**；PO 若坚持，仅 **opt-in** 且远低于站内优先级 |
| **T93 关闸** | 首包/邀请制可无邮箱会话 | 邮件外发**不得**依赖「已 Sign in」；未订阅 Newsletter 者**只有**站内 |

**本刀结论**：邮件写在路线图里即可；**T113 只做站内**。

### 4.3 明确不采用的通道

- 浏览器 **Push** / PWA 订阅（#180）  
- 把 **T44 OS 通知**改成「通知中心同步」  
- 用 **横幅**（H-90）堆叠多条非提醒类消息  

---

## 5. 事件目录草案（核心交付）

**图例**：默认 = 实现时建议的**出厂**开关；频控 = 生成侧规则（非用户功课）。

| 事件 ID | 事件名 | 触发来源（仓内） | 用户为何关心 | 默认 | 频控 | 示例文案语气（en 草案） |
|---|---|---|---|---|---|---|
| **GROWTH-STAGE** | 成长旅程 **阶段名**前进 | `GROWTH_JOURNEY.md` 阶段门槛 · `growthJourneyStage` · 本地最高阶段下限 | PO 点名的 **personal growth**；里程碑感 | **开** | 仅 **阶段变化** 时 1 条；同阶段不重复 | 「You've reached *Steady* on the line you've been walking—not a grade, just a mark on time spent practicing.» |
| **GROWTH-NEXT** | 成长「下一小步」提示（可选） | 详情/首页 `growth-journey-home-line` 逻辑 | 轻提示下一门槛 | **关** | 每阶段最多 1 条可选提示 | 「When you're ready, the next marker is still about sitting—not rushing.» |
| **LOTUS-BLOOM** | 莲花新开一朵 | `lotus-pond.v1` · `GROWTH_METRICS_CHARTER.md` | 可见成长（非 Evolution 弹窗） | **开** | 每朵 **1** 条；同日多朵 **合并** 1 条 | 「A lotus opened in your garden—quietly, from minutes you've already sat.» |
| **JOURNEY-MEMORY** | Journey 记忆句（Come Back 类） | `YIN_EVOLUTION.md` P0 · Journey Log 里程碑/catalog | **personal evolution** 叙事 | **开** | 同一记忆 **一次**；7/21/100 类 **各**最多 1 条/滑动窗口 | 「Yin kept a line from an earlier return—worth reading when you have a minute.» |
| **JOURNEY-LOG-ROW** | 新 Journey 行（Sit/Breath 后 Reflection 写入） | `practice-aggregate-registry.md` Journey log | 练习可追溯 | **关** | 若开：每日最多 1 条 **digest** | 默认不进收件箱（已在 Journey Log UI）；**理由**：频率过高 |
| **PRACTICE-DAY** | 新的「练习日」记入聚合 | `practice-days.v1` / `markToday` | 用户关心「有在练」 | **关** | 至多 **每周 1 条摘要** 若 PO 开 | 「You marked a few practice days this week—no streak, just a note.» **若开须 PO 二次确认** |
| **SIT-COMPLETE** | 单次 Sit 完成 | Session complete 流程 | 太密 | **不进** | — | **拒绝**：每次坐下都推 = 焦虑 + 与 T44 庆祝重复 |
| **BREATH-MICRO** | 一分钟呼吸 / 微仪式完成 | `MicroRitualUI` / 聚合 breath 事件 | PO 点名呼吸进展 | **开** | **每周** 至多 1 条汇总 **或** 首次完成 1 条 | 「You tried a short breath ritual this week—a small kind of practice.» |
| **GUIDED-MED-NEW** | 引导冥想课 **首次完成** | `guided-meditation` 菜单 · 课进度键（实现 PR 核实） | PO 点名正念冥想 | **开** | 每课 **1** 条；同课重复 **不发** | 「You finished a guided sit—for whatever length you chose.» |
| **GUIDED-MED-MILESTONE** | 引导冥想系列进度（如 3/7） | 课进度模块 | 中度关心 | **关** | 系列级 **每档 1 条** | 避免变「打卡课」 |
| **GROUND-EX** | 接地练习首次/稀少完成 | Practice 组 ground-exercise | 练习多样性 | **关** | 每月 ≤1 | 优先级低于 Sit/Breath/Guided |
| **DAILY-NOTICING** | T110 每日觉察完成 | `focus-tiger.daily-noticing.v1` · #1907/#1929 | 内在觉察进展 | **关** | 若开：每日 max 1 | **建议关**：觉察是私密的；用户已在卡内收束 |
| **INNER-MIRROR** | T109 Inner Mirror 留下/里程碑 | T109 首包键 | growth 新产品 | **开**（低优先） | 包级 **1–2** 条 | 「Something you chose to keep in the mirror is still here—not a score.» |
| **SEAL-UNLOCK** | 纪念印/芥子印等解锁 | `memorialSealDirectory` · H-51–H-52 | 收藏里程碑 | **开** | 每印 1 条；**12 印不打 12 条同一天** → 合并 | 「A seal opened—more to see in Quiet gifts when you want.» |
| **MEMORABILIA** | 右栏纪念物新展示 | `HomeMemorabiliaSlotUI` | 轻惊喜 | **关** | — | 首页已有 H-25 预览；**避免双通道** |
| **CO-PRACTICE** | 共修可继续 / 被邀请 | H-29 `co-practice-continue-slot` | 关心「和人一起练」 | **关** | 有槽位才发 | 已有 **主按钮附近** UI；通知 **重复** |
| **PRODUCT-RELEASE** | 新版本说明（含 Web 刷新 / 桌面包） | 软更新 chip 同一探测 · release notes 源（实现定） | PO 点名 **新产品发布** | **开** | 每版本 **1** 条；**14 天内**不重复同版本 | 「A small update landed—notes are here when you're curious. Nothing expires if you wait.» |
| **SYSTEM-MAINT** | 系统消息（计划维护、政策摘要） | PO/运营写入模板；**无**自动爬虫 | 信任与合规 | **开** | 极低频；可标 **重要** 置顶 | 「A short note about how we handle your data / an upcoming quiet hour.» |
| **NEWSLETTER-DIGEST** | 与 Newsletter 同文案的站内副本 | 可选：与 future 群发同源 JSON | 没订阅邮件的人也能看 | **开** | 与邮件 **共享** 月度上限 **1** | 复用 `newsletterCopy` 观察语气 |
| **EMAIL-RESTORE** | 邮箱找回成功 | T93 备份恢复 | 安全相关 | **开** | 每次恢复 **1** | 「This device has your journey back—nothing else changed.» |
| **CHECKOUT-THANKS** | 付款回跳致谢 | E79 冷启动 | 已购确认 | **不进** | — | 已有 **冷启动 E01** 专属面；**不**重复进收件箱 |
| **REMINDER-FIRED** | 提醒时刻到了 | `evaluateInAppReminderBanner` | 已有 H-90 | **不进** | — | **职责切开** |
| **CONFIDE-*** | 倾诉相关 | Confide 面板 | 隐私 | **禁止** | — | **永不**把倾诉内容或「快来聊」推进收件箱 |
| **FOCUS-CIRCLE** | 圈子人数闪 / 加入 | Focus Circle witness | 易 FOMO | **不进** | — | 社交在场 **不适合** 本收件箱 |
| **YIN-COIN** | 寅币变动 | 经济轨 | 游戏化噪声 | **不进** | — | 用户要去看 Records，不要推币 |
| **MISSED-DAY** | 未练习 N 天 | — | **焦虑** | **禁止** | — | 违反任务九与 `PRINCIPLES.md` |
| **STREAK** | 连续打卡 | — | **焦虑** | **禁止** | — | 同上 |

### 5.1 PO 点名覆盖说明

| PO 点名 | 本目录对应 |
|---|---|
| 呼吸练习进展 | **BREATH-MICRO**（汇总/首次） |
| 专注 / Sit | **GROWTH-STAGE**、**JOURNEY-MEMORY**（长程）；**拒绝** SIT-COMPLETE 逐次 |
| 正念冥想 | **GUIDED-MED-NEW** |
| personal growth | **GROWTH-STAGE**、**LOTUS-BLOOM**、**GROWTH-NEXT**（可选） |
| personal evolution | **JOURNEY-MEMORY**（#640/#643 意义层，静默可回看） |
| 新产品发布 | **PRODUCT-RELEASE** |
| 系统消息 | **SYSTEM-MAINT**、**PRODUCT-RELEASE** 子类 |
| 用户最新进展 | 上表 **默认开** 的里程碑类；**关闭** 高频练习流水 |

---

## 6. 频控原则

### 6.1 总原则

1. **宁缺毋滥**：用户打开收件箱应觉得「值得一看」，不是另一套待办。  
2. **全局上限**：建议 **每自然日最多 3 条** 新入站（实现可配置常量）；超出部分 **合并为「今日摘要」1 条** 或顺延次日。  
3. **同类合并**：同 `eventId` + 同 `dedupeKey`（如 `stage:Steady`）在 **7 日**内只保留 1 条。  
4. **静默时段**：继承「忙碌 suppress」精神：Focusing / Reflection / 仪式进行中 **不**弹收件箱 toast；仅 **角标**更新（若做角标，**无**数字惩罚样式，可用小圆点）。  
5. **语气**：观察式、可跳过、**无** deadline（对齐任务九、Newsletter 欢迎信、`reminder.gentle_waiting`）。

### 6.2 反例（绝不推）

- 「你已经 X 天没练」/ streak 断了  
- 「别人都在练」/ Focus Circle 人数  
- 倾诉原文或「阿寅等你说话」  
- 每次 Sit/Breath 结束一条（与庆祝动画 + T44 三重打扰）  
- 付费催促 / Support 五卡促销  
- 未读数字大红点 + 动画抖动  

---

## 7. 首页入口

### 7.1 现网事实（[`HOME_INVENTORY.md`](../HOME_INVENTORY.md)）

- 顶栏已定：H-09 ⋯、H-11 Support、H-12 声音、H-13 语言、H-27 更新（桌面）。**无通知 H-ID。**  
- [`HOME_LAYOUT.md`](../HOME_LAYOUT.md)：顶栏不是第四内容区；**不宜**在左/右/底三区塞收件箱列表。

### 7.2 建议入口（实现刀 **T113**）

| 建议 | 说明 |
|---|---|
| **主推荐** | 新增提案 **H-94 · Notifications**（实现时写入 HOME_INVENTORY 增量）：**宽屏**在 **H-09 左侧** 同一顶栏带（与 ⋯ 并列），带始终可见短字「消息」/ Notifications；点击打开收件箱面板。**不**替换 H-11 Support FAB 位置。 |
| 窄屏 | **抽屉顶行**或底栏 **问号行上方** 增加带字一行（与 H-16–H-19 同族）；须 **不**挡 H-10 抓手与 ⋯ 逃生舱。 |
| 菜单逃生 | ⋯ → Preferences → **Notifications** 子页（静音某类 + 查看历史），与顶栏钮 **同一面板**。 |

### 7.3 与 [#2005](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2005)（首页 v2 Phase 1a）关系

- **事实（2026-12-08）**：#2005 **已合 develop**；`homeLayoutV2` **默认关**（QA：`?homeLayout=v2`）。  
- **推荐策略**：**不等待 v2 默认开启**。T113 在 **现网布局 + v2 开时的共享顶栏** 同时锚定 **同一 H-94 位置**；v2 三列容器（`#ft-home-v2-*`）**不**承载收件箱列表，仅保证顶栏不被挤没。  
- **若**未来 v2 默认开：在 home-layout 后续 Brief 中把 H-94 写入顶栏表（**不改** Support/付款路径）。  

---

## 8. 非目标

- T44 OS 坐满通知、H-90 提醒横幅、.ics、PWA Push  
- 本刀邮件群发 / Resend Audiences  
- 修改 `task-lines-issue-map.md` 或擅自挂 Epic  
- Confide / 危机 / 用户原句入站  
- 替 TO **自动**改 `GLOSSARY.md` 队列（治理 PR 另开）  

---

## 9. 验收（文档刀 T112）

- [x] 本 Brief 章节齐（§1–§10）  
- [x] 相邻旧件已点名  
- [x] 事件目录含 PO 点名 + 取舍理由  
- [x] 账本登记用户原话（「未经用户在固定 QA 树点过」）  
- [ ] **PO 书面点头**（点头前实现刀 **禁止**开工）  
- [ ] docs PR CI 绿（`docs:check` / `task-doc-sync`）  

---

## 10. 建议后续实现刀（仅提纲）

| 代号 | 范围 | 依赖 |
|---|---|---|
| **T113** | 站内收件箱 UI + H-94 入口 + 本机存储 + 事件接线（§5 默认 **开** 项） | PO 点头本 Brief |
| **T114**（可选） | Newsletter 同源偶发邮件 + 站内 **NEWSLETTER-DIGEST** 双写 | PO 点头 + 群发合规 |
| **T115**（可选） | 账户级跨设备同步通知（需 T93 备份扩展） | **未排期** |

实现 PR 必须：冲突扫描（`SCENARIO_TESTS.md` 邻接场景）、交互三问、`test:payment-contract` 若动 z-index/顶栏、**禁止** `main.js` 无节制加长（见 T99）。

---

## 11. Relates to #Epic

**待确认**（本 Brief **不**改 `task-lines-issue-map.md`）。

| 候选 | 说明 |
|---|---|
| [#793](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/793) | 栖居壳层 / 首页 chrome 扩展时核对 |
| [#640](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/640) | Yin Evolution 意义层 · 事件 **JOURNEY-MEMORY** |
| [#643](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/643) | Journey Log · 进展叙事 |

PO / 治理会话确认 Epic 后，在 **T113** PR 描述填写 `Relates to #…`，不在本刀猜表补行。

---

## 附录 · 冲突扫描（文档锁）

对照 `SCENARIO_TESTS.md`：场景 A（Idle）、场景 Z（Journey）、每日庆祝、提醒横幅、付款/Support。

| 轴 | 结论 |
|---|---|
| 强度 | 收件箱 **弱于** 庆祝动画与冷启动 E 系列；**不**抢第一幕 |
| 人设 | 观察式、少催促；与 T44 / Newsletter / 任务九一致 |
| 职责 | 不替代 Journey Log / 横幅 / OS 通知 / 软更新芯片 |

**无未决职责打架**；实现时若新增 toast，须与 `InAppReminderBannerController` busyPolicy 同族登记。