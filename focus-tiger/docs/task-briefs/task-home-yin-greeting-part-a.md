# Task Brief · 首页 Yin 问候 · Part A（精简顶栏句 · 首包）

> **状态（2026-12-19）**：**PO 已定口径**（本会话 docs PR 入库）。  
> **类**：**B**（用户可见首页顶栏文案与出现时机）。**首包只做 Part A**；实现刀须本 Brief + [`task-cold-start-goal-d1-d4-refresh.md`](./task-cold-start-goal-d1-d4-refresh.md)（取向选择卡）合入后再开工。  
> **分支（文档）**：`docs/home-yin-greeting-part-a-and-d5-orientation` · **实现建议分支**：`feature/home-yin-greeting-part-a`（刀 1 代码）。  
> **基建已合**：PR [#2241](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2241)（`returnAfterGapWelcome` + 横幅通道）· PR [#2291](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2291)（阻断层关闭后 resync · 去重修复）。

---

## 0. 大白话

首包只在首页顶栏（`#in-app-reminder-banner` 通道）用**一两句固定话**陪用户，不另做悬浮气泡。根据「是不是第一次来、今天练没练、是否断练归来」选层，**EN + JA** 各备句库。不碰首页锁图、不碰右侧五张玻璃卡；中央 **Begin Practice 改成三选一** 是 **Part B**，明确放到第二发布。

---

## 1. 首包范围

| 块 | 首包（Part A） | 第二发布 |
|---|---|---|
| 顶栏问候句（横幅） | **做** · 四层状态机 + EN/JA 句库 | 可扩 zh、窄屏抛光 |
| 首页锁图 / 右栏五卡 | **不改** | — |
| 中央 Begin Practice → 三选一 | **不做** | **Part B** |
| 冷启动取向选择卡问句与 D5 | **不在本 Brief 实现**；口径见 [`task-cold-start-goal-d1-d4-refresh.md`](./task-cold-start-goal-d1-d4-refresh.md) | — |
| 视口 | Mac 宽屏 **`1280×800`** | **375 / 390** 窄屏 |
| 语言 | **EN + JA** | zh |
| 迁移 | **Samatia 尚未首次发布**：无老用户兼容设计 | — |

---

## 2. 架构收口（禁止平行气泡）

**禁止**新建平行悬浮气泡 DOM / 新 z-index 消费者。直接**扩充**下列已落地通道：

| 职责 | 路径 |
|---|---|
| 断练 ≥3 天资格与 visit 去重 | [`focus-tiger/src/core/returnAfterGapWelcome.js`](../../src/core/returnAfterGapWelcome.js) |
| 页会话展示 / 忙时 suppress | [`focus-tiger/src/core/InAppReminderBannerController.js`](../../src/core/InAppReminderBannerController.js) |
| 文案切片（首包扩 key，不塞总字典） | [`focus-tiger/src/locales/slices/return-after-gap-welcome.json`](../../src/locales/slices/return-after-gap-welcome.json) + `localeSliceModules.js` |
| 渲染锚点 | 现网 `#in-app-reminder-banner`（与 #2291 同源接线） |

实现刀：在 `evaluateReturnAfterGapWelcome` / 同级 **home greeting 候选**里合并四层优先级，**仍经** `InAppReminderBannerController` 决策，不 Bypass 忙时与 dismiss 语义。

---

## 3. 四层句库（EN + JA · 固定句 · 首包）

每层对应 **messageKey**（刀 2 命名可微调，须同 PR 更文档与单测）。**互斥**：同一首页评估周期只展示**最高优先级**一层的一条。

| 优先级 | 场景 id | 判定（人话） | 与 `return_after_gap` 关系 |
|---|---|---|---|
| 1 | `first_visit` | 本机**无任何练习记录**（与 D5 门槛数据源一致） | 不展示断练句 |
| 2 | `return_after_gap` | 距上次练习 **≥3 个日历日**（沿用 growth journey gap 语义） | **沿用**现网 `RETURN_AFTER_GAP_WELCOME` 句库与 `return-after-gap-welcome-shown.v1` **每日/每次回访最多一次**规则；与 #2241/#2291 行为对齐 |
| 3 | `returning_today_unpracticed` | 有历史练习，**今日尚未完成**练习 | 新 key · 温和邀请，无连胜 |
| 4 | `practiced_today` | **今日已练过**再次打开 Idle 首页 | 新 key · 短确认/陪伴，不催第二次 |

**语言**：首包切片只加 **en / ja** 条目；zh 键可占位第二发布。**禁止**首包改 `en.json` / `ja.json` 总字典。

**断练层**：扩展现有切片而非新文件命名平行体系；`return_after_gap` 与另外三层 **互斥**（gap 命中时不得被 `returning_today_unpracticed` 覆盖）。

---

## 4. 触发与保护（硬闸 · #2291 延伸）

所有**阻断弹层**关闭后再 `resync` 横幅候选（与 #2291 同序），包括但不限于：

- 冷启动今日方向 / Why Samatia 取向卡  
- Practice Study 邀请  
- 邮件留存 / `email-journey` 类 sit-complete 提示  

**必须遵守**：

| 规则 | 说明 |
|---|---|
| 不抢焦点 | 横幅不盖在仍打开的阻断层上；**不得**在遮挡时提前 `markReturnAfterGapWelcomeShown` |
| 每日去重 | `return_after_gap` 继续用 `focus-tiger.return-after-gap-welcome-shown.v1`；其它层用刀 2 明示 storage key，**禁止**写错键导致同日重复或永不出 |
| Focusing 静默 | `FOCUSING` / Arrival / Celebrate / 微仪式 busy → **suppress**（`InAppReminderBannerController` 现网策略），不排队打断 |
| 用户关横幅 | 本页会话 `dismissedThisPageSession` 不变；完整刷新再评 |

---

## 5. 明确不做（Part A）

- Part B：中央 Begin Practice 三选一 UI。  
- 新悬浮 Yin 气泡、新 overlay 登记行。  
- 改首页锁图、右栏五卡布局或 z-index 枢纽。  
- 窄屏 **375/390** 首包验收。  
- **zh** 首包文案。  
- 云同步画像；仍为本机练习日记 + storage 门闩。

---

## 6. 验收（实现刀 · 首包）

- [ ] **1280×800** · EN / JA：四层各至少一条手测或 e2e 路径（可用 harness 种子练习日期）。  
- [ ] `first_visit` 无练习记录时出现对应句，不出现断练句。  
- [ ] 断练 ≥3 天：`RETURN_AFTER_GAP_WELCOME` 句 + 去重；Practice Study / 冷启动卡关闭后才露出。  
- [ ] 今日已练 / 今日未练两句不混用；与 gap 互斥。  
- [ ] Focusing 中不出现；关专注后 suppress 策略不误弹双条。  
- [ ] `git diff` 无未经 Brief 的首页锁图、右栏五卡、Begin Practice Part B。  
- [ ] 窄屏 / zh：**标未做**，不得写已通过。

---

## 7. 分刀建议

| 刀 | 类 | 内容 |
|---|---|---|
| **docs（本会话）** | A | 本 Brief + 取向卡 Brief 修订 |
| **刀 1 代码** | B | Part A：四层 + EN/JA 切片 + 单测 + 1280 e2e 定向 |
| **刀 2 代码** | B | Part B：Begin Practice 三选一（第二发布） |

---

## 8. 开工口令

「开工首页 Yin 问候 Part A」——须本 Brief 与取向卡 Brief **均已合 develop**；不得跳过 B 类闸做 Part B。

---

*版本：1.0 · 2026-12-19 · 精简 Part A · 复用 #2241/#2291 通道*