# 长期积累 / 节日 / 特殊参数链接 画面测试记录归档 · 2026-12-15

- 整理：Coordie-协调员&总管 · 导出日期 2026-12-20（上海时间）
- 原始材料（仅在共享 Linux 电脑，未入仓）：`/workspace/long-horizon-qa-2026-12-15/`
  - `README.md`、`findings.json`（30 条机器记录）
  - `长期积累与特殊链接测试记录.html`、`补拍与莲花上限.html`、`REPORT.html`（含内嵌截图的报告）
  - `recapture-t100/FINDINGS.md`（晚上补拍记录）
  - 脚本：`capture.mjs`（由 `capture.part1/2/3.mjs` 拼成）、`recapture-inner-seasonal.mjs`、`recapture-t100/*.mjs`
- 建议入仓路径：`focus-tiger/docs/qa/long-horizon-2026-12-15-summary.md`
- **截图说明**：原始 PNG 与两个截图压缩包（`测试截图.zip`、`补拍截图.zip`）体积较大，按归档约定不入 git，仍留在共享电脑 `/workspace/long-horizon-qa-2026-12-15/screenshots/` 与 `recapture-t100/screenshots/`。本文只记录截图文件名。
- 性质：开发页（Vite + Playwright/Chromium）自动截图 + 人工看图核对。**未声称用户已点验**，也不能代替正式 Electron 壳里的人工验收。

---

## 1. 测试范围与环境

| 项 | 内容 |
|---|---|
| 日期 | 2026-12-15（上海时间）；晚上补拍同一天 |
| 被测版本 | GitHub `develop` `388ae2a7`（`388ae2a77464369463621fa47d677ac80c1bb968`，2026-12-15 13:38 合入 #2077） |
| 环境 | 共享电脑开发页 `http://127.0.0.1:5173`，Playwright + 无头 Chromium |
| 视口 / 语言 | 宽屏 1280×800，英文（`locale=en`），产品壳 `/?product=1` |
| 是否改代码 | 否。未改产品代码，未 commit / push / 开 PR |
| 状态播种 | QA 参数（`qaLotusBlooms`、`qaSeedStreak`、`sessionMinutes`）、本地存储写入（`focus-tiger.lotus-pond.v1` 的 `scoreEligibleLifetimeMinutes`）、`mockDate` / `seasonal` / `entitlementMock`、浏览器注入 `process.env.FT_INNER_MIRROR_LEAVE=1` |

### 覆盖的七类画面
1. 成长旅程五阶段（begin / notice / practice / steady / integrated）
2. 莲花池 0 / 1 / 6 / 12 朵
3. 连续 7 天的光（streak-7）
4. 芥子印（未解锁 / 已解锁与菜单入口）
5. 内在镜子周回看（默认 / 还不够 / 有主题句）
6. 节日主题（未付费圣诞窗口、Christmas、Halloween、Thanksgiving US、New Year Eve、New Year Day、Valentine 强制预览）
7. 其它特殊参数链接抽样（只确认页面能打开）

---

## 2. 结论摘要

### 2.1 第一轮自动记录（README 摘要，按 DOM / 存储判定）
| 项 | 结论 |
|---|---|
| 成长旅程五阶段 | 符合（steady / integrated 无单独 URL，靠本地存储写入） |
| 莲花池 0/1/6/12 | 符合 |
| 连续 7 天光 | 符合（milestone-glow 已记 streak-7） |
| 芥子印未解锁/已解锁 | 符合（入口：⋯ → Inspiration） |
| 周回看默认 | 符合（隐藏） |
| 周回看还不够 / 主题句 | 符合（需注入 FT_INNER_MIRROR_LEAVE=1） |
| 节日未付费 | 符合（无 wash） |
| 节日已付费 + mockDate | 符合 |
| Valentine 强制预览 | 符合（非正式放出） |
| 其它参数抽样 | 符合（页面可开） |

### 2.2 人工看图后的修正（第一轮 HTML 报告）
- 成长旅程五阶段、莲花池：画面能对上。
- 周回看：默认看不到；临时打开开关后能看到「还不够」和主题句。
- 连续 7 天：记录已写入，但第一轮截图里看不到金辉（完成提示和请茶卡盖住中间）。
- 芥子印：卡片能打开，但菜单截图停在练习列表，入口没拍清楚。
- 节日：链接能打开，但截图里看不清节日铺色，短句特写是空白。

### 2.3 晚上补拍结论（`recapture-t100/FINDINGS.md`、`补拍与莲花上限.html`）
- **连续 7 天的光：已拍到，不是缺陷。** 金光在练习计时 01:00、画面仍为 Focusing 时出现（阿寅身后金色光圈、双手发亮），之后反思卡和请茶卡盖住中间。第一轮漏拍是截图时机问题。
- **芥子印菜单入口：已拍到，不是缺陷。** 入口在更多选项的 **QUIET GIFTS**（Inspiration）分组；未解锁（`qaSeedStreak=5`）时没有，解锁（`qaSeedStreak=21`）后有 `Mustard Seed · Sumeru`，点开是纪念印卡片。第一轮截图停在 Practice 分组。
- **节日：功能接线在 DOM 层成立，但肉眼几乎看不出。** 已订阅页面会记节日并挂很淡的铺色；未订阅圣诞日期没有节日记录。补拍首页仍几乎看不出差别；短句约 4 秒后消失，特写为空白。阿寅捧星不是节日专属，是动画不同瞬间。
- **莲花上限：发现产品不一致。** 左栏已是可换行三行、每行 5 朵，满池仍停在 12 朵（`LOTUS_POND_RING_CAPACITY = 12`），第三行只有 2 朵。
- **金光时左栏叠字：偶发。** 第一张金光图左栏 `Someone is sitting quietly.` 与旁边说明叠在一起，同一时刻另一张没有。

### 2.4 补拍后建议纳入 5173 批量测试记录的三项
> 当时暂称「第 36–38 项」；后来 36–38 被邮箱登录问题占用，这三项在 2026-12-16 汇总里改编号为 **39 / 40 / 41**。

| 编号 | 问题 | 判断 |
|---|---|---|
| 39（原 36） | 莲花已改成左栏三行、每行 5 朵，可见上限仍是旧的一圈 12 朵，第三行只剩 2 朵。若沿用后段每 45 分钟一朵，第 13、14、15 朵应在 485、530、575 分钟出现。 | 产品和现在的排列不一致，建议把上限改成 15。 |
| 40（原 37） | 节日链接会挂上节日铺色，但首页看起来和平时几乎一样；短句约 4 秒后消失，保存的短句特写是空白。 | 体验偏淡；不能单凭截图断定短句完全没出现。 |
| 41（原 38） | 连续 7 天金光出现时，一张图里左栏 `Someone is sitting quietly.` 与旁边说明叠在一起；同一时刻另一张没有重叠。 | 体验问题，只在一张图里看到；与已记录第 27 项左栏叠放相近，但不是同一句。 |

---

## 3. findings.json 全部 30 条记录

状态列是脚本按 DOM / 存储自动判定的结果；人工看图的修正见第 2 节。

### 3.1 成长旅程五阶段
阶段按可计分终身分钟：begin 0、notice 35、practice 360、steady 720、integrated 2160。`qaLotusBlooms` 最多约 440 分钟，到不了 steady / integrated，后两档写入本地存储。

| id | 标题 | 准备 | 实际看到（左栏文案 / 累计 / 莲花数） | 截图 | 状态 |
|---|---|---|---|---|---|
| growth-begin | 成长旅程 · begin | `/?product=1&locale=en&flowerWelcome=0`（无可计分分钟） | "Come practice once today" / 0 minutes altogether / 0 朵（隐藏） | growth-begin.png, growth-begin-left.png | 符合 |
| growth-notice | 成长旅程 · notice | 无单独 URL；写入 scoreEligibleLifetimeMinutes=35 | "Come back and practice once more" / 35 minutes altogether / 1 朵 | growth-notice.png, growth-notice-left.png | 符合 |
| growth-practice | 成长旅程 · practice | 无单独 URL；写入 360 | "Take your time" / 6 h 0 min altogether / 10 朵 | growth-practice.png, growth-practice-left.png | 符合 |
| growth-steady | 成长旅程 · steady | 无单独 URL；写入 720（超过 qaLotusBlooms 上限） | "Come and practice as usual" / 12 h 0 min altogether / 12 朵 | growth-steady.png, growth-steady-left.png | 符合 |
| growth-integrated | 成长旅程 · integrated | 无单独 URL；写入 2160 | "You're here" / 36 h 0 min altogether / 12 朵 | growth-integrated.png, growth-integrated-left.png | 符合 |

人工报告补充：五张图底部依次写着 Begin、Notice、Practice、Steady、Integrated，并带 "You are here"。

### 3.2 莲花池
当时宽屏首页上，莲花出现在左栏 WHERE YOU ARE 里，不在阿寅身旁。

| id | 标题 | 链接 | 实际看到 | 截图 | 状态 |
|---|---|---|---|---|---|
| lotus-0 | 莲花池 · 空池 | `?product=1&locale=en&flowerWelcome=0&qaLotusBlooms=0` | 无莲花；累计 24 minutes altogether；阶段仍 Begin | lotus-0.png | 符合 |
| lotus-1 | 莲花池 · 第一朵 | `…&qaLotusBlooms=1` | 1 朵；49 minutes altogether；Notice | lotus-1.png | 符合 |
| lotus-6 | 莲花池 · 中间（6 朵） | `…&qaLotusBlooms=6` | 6 朵；3 h 34 min altogether；仍 Notice | lotus-6.png | 符合 |
| lotus-12 | 莲花池 · 满池 12 朵 | `…&qaLotusBlooms=12` | 12 朵；7 h 20 min altogether；Practice | lotus-12.png | 符合 |

补拍补充：满池 12 朵时三行是 5、5、2；上限来自 `LOTUS_POND_RING_CAPACITY = 12`，`qaLotusBlooms` 也被卡在 12。

### 3.3 连续 7 天的光
| id | 标题 | 链接 / 准备 | 实际看到 | 截图 | 状态 |
|---|---|---|---|---|---|
| streak7-before | 连续 7 天光 · 播种后、今天练习前 | `?product=1&locale=en&flowerWelcome=0&sessionMinutes=1&qaSeedStreak=6` | 左栏 6 practice days；今天 0 min | streak7-before-sit.png | 符合 |
| streak7-after | 连续 7 天光 · 完成今天 1 分钟练习后 | 同一链接，再完成一场 1 分钟练习 | 存储写入 `{"records":[{"id":"streak-7","origin":"consecutive-practice-days",…}]}`；练习日 2026-12-09 至 12-14 各 25 分钟 + 12-15 1 分钟；左栏 7 practice days。第一轮截图被完成提示 "The sitting lasted about 1 minute." 和请茶卡挡住，看不到金辉 | streak7-after-sit.png | 符合（记录层面） |

补拍：金光在 Focusing 01:00 时拍到（`recapture-t100/screenshots/streak7-glow-during-milestoneGlow.png`、`…-t2.png`），storage 记录 streak-7。

### 3.4 芥子印
门槛 score ≥ 21。入口：宽屏 ⋯ → Inspiration（屏上分组名 QUIET GIFTS）→ Mustard Seed · Sumeru（解锁后才有菜单行）。

| id | 标题 | 链接 / 准备 | 实际看到 | 截图 | 状态 |
|---|---|---|---|---|---|
| mustard-locked | 芥子印 · 未解锁（score 不足） | `?product=1&locale=en&flowerWelcome=0&qaSeedStreak=5` | `hasRow: 0`；第一轮截图停在练习列表 | mustard-locked-menu.png | 符合 |
| mustard-unlocked | 芥子印 · 已解锁画面 | `?product=1&locale=en&flowerWelcome=0&sessionMinutes=1&qaSeedStreak=21` | `hasRow: 1, cardVisible: true, openedVia: "menu"`；卡片标题 Mustard Seed · Mount Sumeru，有 Save image 和 Continue | mustard-unlocked-card.png, mustard-unlocked-menu.png | 符合 |

补拍菜单截图：`recapture-t100/screenshots/mustard-locked-v2-menu.png`、`mustard-unlocked-v2-menu.png`、`mustard-unlocked-v2-card.png`。

### 3.5 内在镜子 · 周回看
当时源码 `INNER_MIRROR_LEAVE_MOUNTED=false`。开发页可在浏览器注入 `process.env.FT_INNER_MIRROR_LEAVE=1`（不改源码）后打开 Thought Drop。

| id | 标题 | 准备 | 实际看到 | 截图 | 状态 |
|---|---|---|---|---|---|
| inner-mirror-default | 周回看 · 默认开发页 | `?product=1&locale=en&flowerWelcome=0&confide=1`；未注入 | `wrapHidden: true, weeklyVisible: false`；截图停在 Thought Drop「Before you start」确认页 | inner-mirror-default-off.png | 符合 |
| inner-mirror-not-enough | 周回看 · 还不够 | 注入 FT_INNER_MIRROR_LEAVE=1 + 2 条留下；点 Look at this week | "Not enough yet"；同时能看到 Leave this line | inner-mirror-weekly-not-enough.png | 符合（备注：正式包默认开关关闭；已点掉同意页后重拍） |
| inner-mirror-themes | 周回看 · 有主题句 | FT_INNER_MIRROR_LEAVE=1 + 3 条 rush 主题留下 | "In these 7 days, 3 of the lines you left mention “rushing.”"；固定问句 "Of these, is there one you would say differently now?" | inner-mirror-weekly-themes.png | 符合 |

### 3.6 节日 / 季节主题
全部 subscriberOnly。需权益（开发页 `entitlementMock=subscription|lifetime|both`）+ 日历窗（`mockDate`）或 `seasonal=` 强制指定。`seasonal=` 可绕过 contentReady，不等于用户正式可见。

| id | 标题 | 链接参数 | DOM 实际看到 | 截图 | 状态（DOM 判定） |
|---|---|---|---|---|---|
| seasonal-unpaid | Christmas 窗口但未付费 | `mockDate=2026-12-20&entitlementMock=none` | `wash: false` | seasonal-christmas-unpaid.png | 符合 |
| seasonal-christmas | Christmas（contentReady） | `entitlementMock=subscription&mockDate=2026-12-20&seasonal=christmas` | wash 显示；短句 "A pause in the cold season is still a pause." | seasonal-christmas.png, seasonal-christmas-wash.png, seasonal-christmas-whisper.png | 符合 |
| seasonal-halloween | Halloween（contentReady） | `entitlementMock=subscription&mockDate=2026-10-30&seasonal=halloween` | wash 显示；"Leaves turn without asking. So can you, quietly." | seasonal-halloween.png | 符合 |
| seasonal-thanksgiving-us | Thanksgiving US | `entitlementMock=subscription&mockDate=2026-11-25&seasonal=thanksgiving-us` | wash 显示；"A table does not need to be full to feel warm." | seasonal-thanksgiving-us.png | 符合 |
| seasonal-nye | New Year Eve | `entitlementMock=subscription&mockDate=2026-12-31&seasonal=new-years-eve` | wash 显示；"A quiet threshold. Step when you are ready." | seasonal-nye.png | 符合 |
| seasonal-nyd | New Year Day | `entitlementMock=subscription&mockDate=2027-01-01&seasonal=new-years-day` | wash 显示；"No countdown required. The next breath is already new." | seasonal-nyd.png | 符合 |
| seasonal-valentines-force | Valentine（强制预览 contentReady=false） | `entitlementMock=subscription&mockDate=2026-02-14&seasonal=valentines-day` | wash 显示；短句为空（未放出内容，无短句池） | seasonal-valentines-force.png | 符合 |

人工看图：以上节日首页截图里看不出清楚的节日铺色。补拍像素对比：节日页与平时页全页平均差约 3–5，顶部带约 4，肉眼很淡。

### 3.7 其它特殊参数抽样（只确认页面能打开）
| id | 链接 | 截图 | 状态 |
|---|---|---|---|
| param-sessionMinutes | `?product=1&sessionMinutes=1&flowerWelcome=0` | param-sessionMinutes.png | 符合 |
| param-nightDim | `?product=1&nightDim=1&flowerWelcome=0` | param-nightDim.png | 符合 |
| param-presenceField | `?product=1&presenceField=1&flowerWelcome=0` | param-presenceField.png | 符合 |
| param-quietTogether | `?product=1&quietTogether=1&flowerWelcome=0` | param-quietTogether.png | 符合 |
| param-forceUpdatePrompt | `?product=1&forceUpdatePrompt=1&flowerWelcome=0` | param-forceUpdatePrompt.png | 符合 |
| param-microRitualMs | `?product=1&microRitualMs=800&flowerWelcome=0` | param-microRitualMs.png | 符合 |
| param-confide | `?product=1&confide=1&flowerWelcome=0`（Thought Drop harness） | param-confide.png | 符合 |

---

## 4. 测试链接与参数索引（开发页专用）

- 练习天数播种：`qaSeedStreak`、`qaSeedMinutes`、`qaKeepMilestones`、`qaResetMilestones`
- 莲花播种：`qaLotusBlooms`
- 缩短一场练习：`sessionMinutes`
- 日期和节日：`mockDate`、`seasonal`、`year`、`month`、`day`
- 开发页打开 Thought Drop：`confide=1`
- 语言：`locale`
- 缩短动画：`microRitualMs`、`ritualBreathMs`、`honestyBreathMs`
- 调试：`nightDim`、`presenceField`、`presenceFieldDebug`、`quietTogether`、`forceUpdatePrompt`、`forceDesktopUpdate`、`debugBesideSeats`、`debugBesideGold`
- 开发页模拟付费权益：`entitlementMock=none|lifetime|subscription|both`
- 支付回跳（不要真实付款，本次只列出）：`tip`、`tea`、`pro`、`pro_session`、`sanctuary`、`sanctuary_session`、`membership`、`membership_session`、`art`、`art_session`、`companion_addon`、`companion_addon_session`
- 其它：`product`、`mode`、`flowerWelcome`、`wellnessFirst`、`t54ResearchUpload`

节日内容放出情况（当时）：contentReady 已放出 christmas、halloween、thanksgiving-us/ca、new-years-eve、new-years-day；未放出但 harness 可看 valentines-day、easter-western、母亲节 / 父亲节、节气等。

## 5. 正式 Electron 壳里哪些不可用
- `qaSeedStreak` / `qaLotusBlooms` / `qaSeedMinutes` / milestones QA 播种：生产包剔除。
- `entitlementMock`：生产包忽略。
- `confide=1` Web harness：Electron 首包 Thought Drop 走壳内挂载，不是这个 Web 开关。
- `seasonal=` 强制预览：开发 harness；正式用户仍受 contentReady、日历和订阅权益限制。
- 内在镜子 Leave / 周回看：当时源码默认未挂载，无环境变量则正式包看不到（此后 2026-12-16 PR #2082 已改为默认开启，见跟进报告）。
- 上面的 localhost 链接要在开发页打开，不是安装包里的地址。

---

## 6. 复现脚本说明（原脚本留在共享电脑，未随本文入仓）

### `capture.mjs`（603 行，Playwright）
- 固定输出目录 `/workspace/long-horizon-qa-2026-12-15`，基址 `http://127.0.0.1:5173`，视口 1280×800，无头 Chromium（`--no-sandbox --disable-dev-shm-usage`）。
- 每个场景用独立浏览器上下文；首次进入时清掉 `focus-tiger.*` 本地存储（以 sessionStorage 标记只清一次），等 `window.__FT_APP_READY__ === true`，再把冷启动目标卡、Five Moments 指南、健康免责声明标记为已看并关闭欢迎气泡。
- 辅助函数：`seedLotusEligible`（写入可计分终身分钟以到达 steady / integrated）、`readStageUi`（读左栏文案、累计、莲花数）、`openWideMenu` / `pickGroup`（打开宽屏更多菜单并选分组）、`completeOneMinuteSit`（点开始、跳过到场、等 1 分钟练习结束，用于 streak-7）。
- 场景函数依次跑：`captureGrowthStages` → `captureLotus` → `captureMustard` → `captureInnerMirror` → `captureSeasonal` → `captureOtherParams` → `captureStreak7`；每条结果经 `note()` 记录状态、链接、准备、截图路径、观察值和预期。
- 支持 `FT_QA_RESUME=1`：保留已有 findings.json 中的 growth-* / lotus-* 记录，只重跑后续场景。结束时写 `findings.json` 并关闭浏览器。
- `capture.part1/2/3.mjs` 是同一脚本的分段草稿。

### `recapture-inner-seasonal.mjs`（204 行）
- 读取已有 `findings.json`，只重拍周回看两项（还不够 / 主题句）：先勾掉 Thought Drop 同意页（`acceptThoughtDrop`），注入 `FT_INNER_MIRROR_LEAVE=1`、写入留下的句子，再点 Look at this week；同时复核节日 Christmas 的铺色与短句。结果回写 `findings.json`。

### `recapture-t100/`（晚上补拍）
- `recapture.mjs`、`streak7-only.mjs`、`retry-mustard-seasonal.mjs`：分别补拍七天金光的进行中画面、芥子印 QUIET GIFTS 分组入口、节日与平时首页的对比；产出 `FINDINGS.md` 与对应 JSON。

### 运行前提
- 需要先在 `/workspace/samatia-develop/focus-tiger` 起开发页（Vite 5173）；脚本的 playwright 依赖指向该目录的 `node_modules/playwright`。
- 这些脚本是 2026-12-15 的取证脚本，依赖当时的 QA 参数和 DOM；之后首页与底栏已改版，直接重跑前需先核对选择器。

---

## 7. 后续跟进
2026-12-20 的跟进盘点与宽屏模拟点击复看见同批归档 `coordie-long-horizon-qa-followup-2026-12-20.md`（建议入仓 `focus-tiger/docs/qa/long-horizon-qa-followup-2026-12-20.md`）。
