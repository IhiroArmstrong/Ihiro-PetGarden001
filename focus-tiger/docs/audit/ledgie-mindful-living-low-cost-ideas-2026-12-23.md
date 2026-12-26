# 低成本体现「Mindful Living & Inner Growth」方向：只读盘点与建议

- 日期：2026-12-23（Asia/Shanghai）
- 基线：`origin/develop` @ `ac8afe6c8219da739fc85ee576f0b9857875db26`（2026-12-23 16:12 +0800，`feat(confide): T124 Step 1 non-Local-AI relevance eval, safety & dosage boundaries (#2570)`）
- 方式：只读 `git show origin/develop:...`，未改仓库、未切分支、未碰 Mac。本文只依据代码和文案原文；没有跑界面截图，所以「用户实际看到」是按渲染代码推断的。
- 背景：Armstrong 2026-12-23 17:18 提出，产品长期定位是「帮助用户逐渐把觉察、平静和智慧带入生活」，Integrated 表达的是一种生活方式，而不是累计分钟数。

## 一、结论先说

1. 产品已经有不少「生活变化」信号：Arrival 当下状态、练后 Reflection 三问、每日觉察、Inner Mirror 周复盘和用户自己标记的「改变」、练后状态打卡（顺/乱/倦）、Daily wisdom、Calm Action 生活场景短句、自定义仪式（晨间到场 / 情绪复位 / 工作过渡）。
2. 但首页和 Growth Journey 里**最显眼的进度表达已经从五阶段换成了「一起坐了多久」**：底栏四刻度是 First steps / Settling in / Regular pace / Long companion（初坐 / 渐熟 / 常伴 / 久伴），说明文字直接写「soft notes of time sitting together」「First steps 35m · Settling in 6h · Regular pace 12h · Long companion 36h」。
3. 生活方式语言其实**已经写好了，但大多没露出来**：
   - 五阶段解释 `GROWTH_JOURNEY_STAGE_EXPLAIN_*`（含「Integrated in Daily Life…」）在 `focus-tiger/src` 里没有任何 JS 引用，只在 Help Center 文章里出现。
   - 用户自选 Your Focus 后，首页只显示阶段名和英文副标题（如「Integrated / Living the Practice」），那句生活方式描述（「Let awareness and inner growth settle naturally into daily life.」）只在打开选择列表时才看得到。
4. 所以最便宜、最明显的做法是：**把已经写好的生活方式文案露到用户选完 Your Focus 之后常驻可见的位置，再把已经记下的「改变」和生活觉察挪到 Growth Journey 详情里露出来**。不需要改阶段算法，不需要上云，也不需要大模型。

## 二、已经体现这个方向的功能（简表）

| 功能 | 位置 | 可见文案原文（en / zh） | 体现了什么 |
|---|---|---|---|
| Your Focus 自选五阶段 | `ui/homeLayoutV2YourFocusPicker.js`，文案 `locales/slices/growth-journey-your-focus.json` | Integrated：「Living the Practice」/ 列表里「Let awareness and inner growth settle naturally into daily life.」（zh「让觉察和内在成长自然融入生活。」）；Steady：「Finding Inner Steadiness」/「Find inner steadiness, little by little, in the midst of change.」；Notice：「Awakening Awareness」/「See your feelings, thoughts, and inner state.」；提示「Where would you like to begin? Change anytime.」 | 用生活方式语言描述阶段；用户自己选 |
| 五阶段解释（已写好） | `locales/slices/growth-journey-stage-explanations.json` | 「Integrated in Daily Life: Carry clarity, flow, and calm joy beyond dedicated sessions into work, movement, rest, and everyday routines.」（zh「融入日常生活：不再把练习局限于打坐或计时器，而是在工作、运动、饮食与起居之间…」）；总述「…a gentle map from starting out to carrying calm into everyday life.」 | 生活方式定位；**目前 src 无 JS 引用**，只在 Help Center `HELP_CENTER_ARTICLE_KB_EDU_0005_BODY` 出现 |
| Arrival 当下状态 | `locales/en.json` | 「What is present right now?」选项 Calm / Okay / Busy Mind / Low Energy / Stressed / Not Sure | 情绪觉察 |
| 练后 Reflection 三问 | `ui/ReflectionFlowState.js`、`locales/en.json` | 「What did you notice today?」「What emotion visited you?」「What would you like to return to next?」 | 觉察、情绪 |
| 练后状态打卡 | `locales/slices/awaken-check-in.json` | 「Right now, which feels closer?」Ease / Restless / Tired（顺 / 乱 / 倦） | 内在状态 |
| 每日觉察 | `locales/slices/daily-noticing.json` | 「A moment to notice」；「What emotion is most present today?」「What do you need to give yourself today?」 | 情绪觉察、自我照顾 |
| Inner Mirror 周复盘 | `locales/slices/inner-mirror.json`、`core/innerMirror/innerMirrorWeeklyReview.js` | 「Look at this week」；「In these 7 days, {count} of the lines you left mention “{name}.”」；标签含 friction（起了摩擦）、being criticized（被批评）、not saying it（说不出口）、rushing、wanting a pause | 日常反应、人际关系摩擦 |
| Inner Mirror「改变」 | `core/innerMirror/innerMirrorStore.js` `addInnerMirrorChangeMoment` | 「Name a change in your own words」/「Mark this as a change」（zh「用你自己的话记下一次改变」/「这是一次改变」） | 用户自己认定的生活变化 |
| Practice Paper 七日观察 | `locales/slices/practice-paper.json`、`ui/GrowthJourneyDetailUI.js` | 「How sitting felt lately」（zh「这几天练习结束时，你点过的」）；「This is for self-observation, not a test or diagnosis. For seeing, not for beating yesterday.」 | 把状态打卡按 7 天回看 |
| 成长目标 | `locales/slices/growth-state.json` | 「What you want to practice」（zh「你想练的方向」） | 用户自己的方向 |
| Daily wisdom / Calm Action | `content/daily-wisdom/daily-wisdom.en.js`、`content/calm-action-wisdom/*.en.js` | 「You are not the emotion.」「Watch the thought; do not chase it.」；「A good day does not have to be a perfect day.」「Not everything urgent deserves your energy.」 | 智慧、日常反应 |
| 自定义仪式生活场景 | `locales/slices/custom-rituals-library.json` | 「Morning arrive」「Emotional reset」「Work transition」（晨间到场 / 情绪复位 / 工作过渡） | 把练习带进一天的各个场景 |
| 回来而非连胜 | `locales/en.json`、`locales/slices/why-samatia-deck.json` | 「You returned」；「{date} — A first return after a pause.」；「No streak to break」「Missed days are not failure here.」 | 不以打卡压力衡量 |

## 三、各界面用户实际看到什么

| 界面 | 看到的是阶段/生活语言，还是分钟/次数/天数 | 关键文案与路径 |
|---|---|---|
| 首页 Today 卡 | **分钟 + 天数** | 「{minutes} min」「{count} practice days」（`locales/slices/home-layout-v2-phase2.json`；`ui/homeLayoutV2Phase2.js`） |
| 首页 Where you are 卡 | 固定一句「Come practice once today」（`HOME_V2_WHERE_COPY`，zh 也是英文）；下方挂 Your Focus（阶段名 + 英文副标题）和详情内容 | `ui/homeLayoutV2DesignFreezeSkeleton.js`、`ui/homeLayoutV2LeftLive.js` |
| 首页底栏旅程条 | **共修时长刻度**：First steps / Settling in / Regular pace / Long companion，进度点按分钟走 | `ui/homeLayoutV2JourneyStrip.js`、`core/growthJourneyHomeLine.js` `companionRhythmTrackPosition` |
| 底栏「A quiet note」说明 | 明确说是时长 | 「The four marks on this bar are soft notes of time sitting together on this device…」「First steps 35m · Settling in 6h · Regular pace 12h · Long companion 36h」（`growth-journey-your-focus.json`，`ui/homeLayoutV2JourneyMenu.js`） |
| 右侧入口 Practice log | **分钟与天数** | 「Practice log」/「Your minutes and days」（zh「你的分钟与天数」） |
| Growth Journey 详情（Where you are） | **分钟线** | 「This is not a level. It only marks how long you have sat on this device.」（zh「这不是等级，只标这台机器上坐过多少。」）、「You are on the line of minutes you have sat on this device.」、「{minutes} minutes altogether」/「{hours} h {minutes} min altogether」；节律点「paused」「You returned」；Your Focus 只在非 v2 内嵌时挂载（`ui/GrowthJourneyDetailUI.js:534-545`） | 
| 练习结束 | 完成语偏陪伴，但有分钟句 | 「This sitting is complete」「Yin is here when you return.」；「About {minutes} {minuteUnit} this sitting.」（`session-end-observed-duration.json`） |
| 练后 Reflection | 生活/觉察语言 | 三问见上；回声如「Noted without weighing. Yin keeps you company.」；Daily wisdom 挂在页脚 |
| Journey Log | **每行都是分钟** | 「{date} — {n} min · arrived & reflected」等四类；另有记忆行「You came back.」「{date} — Seven days of returning.」；Daily noticing notes 列在下方 |
| 每日卡片（Journey Log 保存图片） | **分钟** | 卡上「{n} min」；兜底句之一「Minutes sat. Nothing extra.」（zh「坐过的分钟，不多也不少。」）（`core/journeyDailyCard.js`） |
| Daily noticing | 觉察语言 | 「A moment to notice」+ 四个问句；菜单提示「A few fixed questions—no streaks」 |
| Inner Mirror / 周复盘 | 生活变化语言 | 见上表；用户标记的改变会列在周复盘面板里（`ui/ConfideToYinUI.js:1843`） |
| 莲花池 | **分钟痕迹** | 通知「A lotus opened in your garden—quietly, from minutes you've already sat.」；Help「Lotus blooms are quiet traces of time you have sat.」 |
| daily wisdom | 智慧语言 | 与分钟无关 |

## 四、已收集的「生活变化」信号：展示了还是藏着

| 信号 | 存在哪里 | 用户在哪能看到 | 状态 |
|---|---|---|---|
| Arrival 当下状态、Reflection 三问原文 | `focus-tiger.presence-signals.v1`（`core/presenceSignalsGate.js`，原文保留 90 天） | 菜单「Presence moments」（「Small moments from Arrival, Reflection, and Ritual on this device.」） | 已展示，但入口藏在菜单里，Journey Log 只记 reflect 与否，不带原文 |
| 每日觉察笔记 | growth journal，`source === 'diary'`（`core/growthJournal/growthJournalStore.js` `listLocalDiaryEntries`） | Journey Log「Daily noticing notes」 | 已展示 |
| Inner Mirror 主题计数与「改变」 | `core/innerMirror/innerMirrorStore.js` `changeMoments` | 只在 Confide 面板的「Look at this week」里 | 已展示，但只在 Confide 内，Growth Journey 看不到 |
| 练后状态 Ease / Restless / Tired | awaken check-in 存储 | Practice Paper「How sitting felt lately」7 格 | 已展示 |
| 成长目标 | growth state | Growth Journey 详情「What you want to practice」 | 已展示 |
| Your Focus 选择 | `focus-tiger.growth-journey-focus-stage.v1` | 首页 Where 卡 Your Focus；选中后只显示标题 + 副标题 | 生活方式描述（blurb）选完就收起 |
| 五阶段生活方式解释 | locale 切片 | 只在 Help Center | **界面上没有露出** |

## 五、Your Focus 现状（问题 3）

- 可选位置：首页 Where you are 卡内（`ui/homeLayoutV2LeftLive.js:255, 304` 挂载），以及非 v2 内嵌的 Growth Journey 详情（`ui/GrowthJourneyDetailUI.js:538`）。
- 选完后：摘要只显示「Integrated」+「Living the Practice」（`homeLayoutV2YourFocusPicker.js` `summaryHtml`）；blurb 只出现在展开的选项列表里。`growthJourneyDetailModel` 算出了 `focusStages`（含 blurb），但没有任何 UI 使用它。
- 选 Integrated 时：旁边仍是共修时长刻度和「{minutes} minutes altogether」，界面不会把 Integrated 和分钟进度条连在一起算，但视觉上生活方式语言很短，分钟信息更显眼。存储里还预留了可选 `reflection` 字段（`growthJourneyStage.js` 备份清洗），目前没有界面使用。

## 六、低成本主意（3–5 个）

### 主意 1（最推荐）：选完 Your Focus 后，常驻显示这一阶段的生活方式描述
- 用户会看到：首页 Where 卡 Your Focus 选了 Integrated 后，在「Integrated / Living the Practice」下面多一行「Let awareness and inner growth settle naturally into daily life.」（zh「让觉察和内在成长自然融入生活。」）；其他阶段同理显示各自 blurb。
- 动哪些文件：`ui/homeLayoutV2YourFocusPicker.js`（`summaryHtml` 选中时追加 blurb span + 少量样式）；文案已在 `locales/slices/growth-journey-your-focus.json`，en / zh / ja 都有，不用新写。
- 为什么便宜：只改一个展示函数，复用现成三语文案，不动存储和算法。
- 风险：Where 卡变高一点；要确认 v2 左栏高度和滚动不被挤。注意 zh 的副标题本身是英文「Living the Practice」，可顺带决定是否保留。

### 主意 2：把已写好的五阶段解释接到 Your Focus 选项或说明里
- 用户会看到：展开 Your Focus 列表时，每个阶段除了 blurb 再显示完整解释，例如 Integrated：「Integrated in Daily Life: Carry clarity, flow, and calm joy beyond dedicated sessions into work, movement, rest, and everyday routines.」；或在底栏「A quiet note」里加一项「Five stages」展示总述 + 五段解释。
- 动哪些文件：`ui/homeLayoutV2YourFocusPicker.js` 或 `ui/homeLayoutV2JourneyMenu.js`；文案 `locales/slices/growth-journey-stage-explanations.json`（目前 src 无 JS 引用）。
- 为什么便宜：文案三语齐全，只是接线。
- 风险：和主意 1 内容部分重复，建议二选一或只在展开列表里显示；底栏说明现在讲的是时长刻度，加五阶段要写清「Your Focus 是另一件事」，避免混淆。

### 主意 3：在 Growth Journey 详情里露出用户自己记下的「改变」和最近的觉察笔记
- 用户会看到：详情里目标区附近多一个小块「Changes you marked」（用户在 Inner Mirror 标记的改变，原文照列）和最近 3 条「Daily noticing notes」。没有记录时不显示。
- 动哪些文件：`ui/GrowthJourneyDetailUI.js`（新增只读小块）；读取 `readInnerMirrorState(...).changeMoments`（`core/innerMirror/innerMirrorStore.js`）和 `listLocalDiaryEntries`（`core/growthJournal/growthJournalStore.js`）；新增 1–2 个标题文案（en / zh / ja）。
- 为什么便宜：数据已经在本机，只是换个位置显示；不做任何分析或判断。
- 风险：隐私感受，这些是用户的私人句子，要保持「只在本机」语气，并确认删除日记后这里同步消失；详情页会变长。

### 主意 4：把分钟措辞旁边的说明改得不那么「只标坐过多少」
- 用户会看到：详情里「This is not a level. It only marks how long you have sat on this device.」改成同时点明 Your Focus 是你自己选的方向，例如保留前半句，后半句说明这是一起坐过的时间，旁边的 Your Focus 才是你选择的方向（具体措辞由 Armstrong 定）。右侧「Practice log / Your minutes and days」副标题也可改成更温和的「Quiet traces of your sittings」。
- 动哪些文件：`locales/slices/where-you-are-restore-copy.json`、`locales/slices/home-layout-v2-design-freeze.json`。
- 为什么便宜：纯改文案。
- 风险：这些句子当初是为了澄清「不是等级」，改动要保留这层意思；属于锦上添花，优先级低于主意 1 和 3。

### 主意 5：每日卡片和 Journey Log 行补一点生活语言
- 用户会看到：保存的每日卡片除了「{n} min」和一句智慧语，不再出现兜底句「Minutes sat. Nothing extra.」；Journey Log 行仍保留分钟，但当天写过 Reflection 的行已带「reflected」。
- 动哪些文件：`core/journeyDailyCard.js` 兜底句、对应 locale `ja-mixed-ui-copy.json`。
- 为什么便宜：改一两句。
- 风险：卡片是分享图，改动影响小；收益也较小。

**推荐顺序**：先做主意 1（最小、最直接把 Integrated 说成生活方式），同批可加主意 3（把已有的「改变」和觉察露到成长页）；主意 2 与主意 1 二选一；主意 4、5 可选。

## 七、明确不建议的高成本方向

- 不建议改五阶段或共修刻度的分钟算法、不建议用情绪或文字记录自动判定用户处于哪个阶段：成本高，也容易变成打分或评判（Inner Mirror 本身已禁止「你变得更有耐心」这类判断句）。
- 不建议上云分析或新增大模型来总结「生活变化」；已有记录在本机直接展示就够了。
