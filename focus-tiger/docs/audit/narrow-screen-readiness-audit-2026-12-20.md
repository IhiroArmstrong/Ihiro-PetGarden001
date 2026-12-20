# Samatia 窄屏兼容只读盘点报告（develop）

> **扫描基线**：`origin/develop` @ `5bbb4919`（PR #2305 合入后，2026-12-20 11:29 UTC+8）  
> **扫描方式**：只读静态扫描 `focus-tiger/src`、`focus-tiger/ui-kit`、`focus-tiger/index.html`（不含测试、文档、桌面探针页与 `ui-kit/demo.html`），不改代码、不动 CI。  
> **原报告页**：[Canvas 交互版](https://cursor.com/canvas/store-66e39e98-7905-499c-968d-e560a388a3f4/12cd9fdb-d9ec-4360-9554-50a7a2cf2e9f)

## 一、核心结论（大白话）

- 共扫描 **907** 个前端文件，其中 **142** 个包含样式、hover 规则或媒体查询。
- **分档结果**：**P0 = 0**（没有窄屏下会直接撑破或纯靠悬停卡死的硬坏点）、**P1 = 39**（能用但不统一或触控按钮偏小）、**P2 = 103**（低影响或已有窄屏适配）。
- **排期建议**：维持既定安排——第一包（Mac 宽屏首发）前不改旧代码、不上 CI 门禁；等开第二包（窄屏 / iOS）前再启用「只许减少、不许新增」的棘轮检查，并优先从下文列出的 4 组公共部件下手。

## 二、五类指标总览

| 盘点维度 | 扫描结果 | 窄屏影响评估 |
|---|---|---|
| 1. 写死像素宽度 | 纯 px `width`/`min-width` 共 **129** 处（多为图标与小按钮），≥200px 仅 **2** 处且均为 `min-width: 220px`；另有 **104** 处（跨 75 个文件）已使用 `min(px, vw)` | **无硬撑破风险**（220px 小于 375px 手机宽度，且大面板已做视口兜底） |
| 2. 依赖 hover 的交互 | CSS `:hover` 共 **117** 条（55 个文件），仅 **1** 条包在 `@media (hover: hover)` 内；JS 进入类监听 **10** 处（6 个文件） | **无硬卡死风险**（多数仅为视觉高亮；少数显隐交互已有点击/聚焦/触屏退路，专注 HUD 建议第二包真机复核） |
| 3. 小于 44px 的可点击元素 | 人工去噪后确认 **33** 处真实可点控件（跨 20 个文件），多在 28–40px 之间；全仓暂无 `@media (pointer: coarse)` | **第二包优先收口项**（届时用 `@media (pointer: coarse)` 仅在触屏放大，不影响 Mac 桌面） |
| 4. 字号与间距未走设计变量 | 字号写死 **637** 处 vs 变量 **12** 处；间距写死 **1247** 处（padding 493 / margin 531 / gap 292）vs 变量 **0** 处。全仓定义 107 个 CSS 变量（已用 71 个），仅含 `--font-size-sm/md/lg`，暂无通用间距变量 | **第二包按「碰到再改」逐步收口**，不做一次性翻修 |
| 5. 现有媒体查询 | 共 **73** 处（跨 55 个文件），其中 **32** 处为 `max-width: 479px`（29 处手写 + 3 处走 `HOME_CHROME_NARROW_MQ`） | 已有一定窄屏适配基础 |

## 三、第二包最值得先修的公共部件（性价比最高）

因为本次没有 P0，第二包开工时先动以下 4 组公共部件即可覆盖大部分小触控目标与窄屏体验短板：

1. **窄屏主壳 `src/ui/NarrowIdleShell.js`**：全仓 `<44px` 按钮最多（6 处），包括动作条按钮 `40×40`（L1492）、抽屉关闭 `36×36`（L1865）、开关 `38×22`（L1978）、抽屉条目 `min-height: 36`（L2006）、底部抓手 `min-height: 20`（L1748）。
2. **更多菜单与设置页共用壳 `src/ui/WideIdleMoreMenu.js` & `src/core/preferenceSheetEmbed.js`**：菜单关闭按钮 `32×32`（L2069）、开关 `40×24`（L2185）、设置页返回按钮 `32×32`（L166）。
3. **首页顶栏 `src/ui/homeLayoutV2TopBar.js`**：顶栏芯片高度写死 `32px`（`HOME_V2_TOPBAR_CHIP_HEIGHT_PX`，L29）。
4. **全局浮层小关闭按钮**：应用内提醒横幅关闭 `28×28`（`src/ui/InAppReminderBannerUI.js:223`，全仓最小关闭按钮）、消息中心关闭 `32×32`（`src/ui/InAppNotificationCenterUI.js:226`）、Tooltip 卡片关闭 `28×28`（`ui-kit/components/tooltip-card.js:75`）。

## 四、重点文件明细备注

| 文件 | 重点发现（含行号） |
|---|---|
| `ui/NarrowIdleShell` | 小按钮最多：动作条按钮 40×40（L1492）、抽屉关闭 36×36（L1865）、开关 38×22（L1978）、抽屉条目 min-height 36（L2006）、底部抓手 min-height 20（L1748） |
| `ui/OnboardingHintsUI` | 硬编码字号 29 + 间距 47，全仓最多之一；帮助按钮 40×40（L3368）；悬停预览已用 canHoverPreview() 限制为鼠标 |
| `ui/ConfideToYinUI` | 间距硬编码 55 处，全仓最多；没有窄屏 @media |
| `ui/FocusCoinsPanelUI` | 缩略图按钮 40×40（L1282）；已有 max-width 767 / min-width 480 适配；面板宽 min(400px, calc(100vw - 32px))（L1238） |
| `ui/WideIdleMoreMenu` | 关闭 32×32（L2069）、开关 40×24（L2185）、「开始练习」min-height 40（L1714）；hover 规则 9 条，多为高亮 |
| `ui/HelpCenterUI` | 面板宽 min(420px, calc(100vw - 32px))（L858），窄屏不会撑破；hover 只是背景高亮 |
| `index.html` | 专注 HUD 闲置时进度条/详情默认隐藏，hover 或 focus-within 展开（L230、L323）；HUD 本身 tabindex=0（FocusHUD.js:57），点一下可聚焦 |
| `ui/ReminderPreferenceUI` | 开关/确认按钮 40×40（L646、L752），勾选框 16×16（L720） |
| `ui/WorkEndPreferenceUI` | 开关/确认按钮 40×40（L404、L510），勾选框 16×16（L478） |
| `ui/homeLayoutV2TopBar` | 顶栏芯片 32px（HOME_V2_TOPBAR_CHIP_HEIGHT_PX）；已有 max-width 560 等适配 |
| `ui/InAppReminderBannerUI` | 关闭按钮 28×28（L223），本次发现的最小关闭按钮 |
| `ui/InAppNotificationCenterUI` | 关闭按钮 32×32（L226） |
| `core/preferenceSheetEmbed` | 设置页返回按钮 32×32（L166） |
| `ui-kit/components/tooltip-card` | 关闭按钮 28×28（L75） |
| `ui/TransitionMomentTriggerUI` | 触发按钮 36×36（L90）；提示文字 hover/focus-visible 显示（L142） |
| `ui/ft-glass-hover-tip` | 共用悬停提示：触屏用 pointerdown 短暂显示（L77 判断 hover: hover），有触摸退路 |
| `ui/featurePanelHoverHelp` | 面板标题旁「?」：@media (hover: none) 下常显可点（L81） |
| `ui/homeLayoutV2JourneyMenu` | min-width 220px，但同时 max-width: min(320px, calc(100vw - 48px))（L173–174），已兜底 |
| `ui/SupportYinModalUI` | 支持按钮文字 hover 展开，但 aria-expanded='true' 时也展开（L916），点击可用 |
| `ui/AmbientSoundscapeUI` | 曲目播放/删除 28×28（L1697、L1716）；悬停打开曲目列表仅限鼠标（L717） |

## 五、全量 142 个界面文件分档表（按硬编码字号+间距降序）

| 文件 | 分档 | 纯px宽 | :hover | JS hover | <44px控件 | 写死字号 | 变量字号 | 写死间距 | @media |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `ui/OnboardingHintsUI` | P1 | 5 | 8 | 4 | 1 | 29 | 0 | 47 | 1 |
| `ui/ConfideToYinUI` | P1 | 2 | 0 | 0 | 0 | 20 | 0 | 55 | 0 |
| `ui/FocusCoinsPanelUI` | P1 | 6 | 1 | 0 | 1 | 24 | 0 | 45 | 2 |
| `ui/GrowthJourneyDetailUI` | P1 | 2 | 1 | 0 | 0 | 21 | 0 | 41 | 0 |
| `ui/AmbientSoundscapeUI` | P1 | 11 | 4 | 1 | 2 | 19 | 0 | 37 | 2 |
| `ui/NarrowIdleShell` | P1 | 11 | 3 | 2 | 6 | 17 | 0 | 34 | 1 |
| `ui/WideIdleMoreMenu` | P1 | 7 | 9 | 1 | 3 | 19 | 0 | 30 | 3 |
| `ui/HelpCenterUI` | P1 | 0 | 5 | 0 | 0 | 16 | 0 | 29 | 0 |
| `ui/homeLayoutV2DesignFreezeSkeleton` | P1 | 3 | 0 | 0 | 0 | 10 | 0 | 35 | 1 |
| `ui/JourneyLogUI` | P1 | 0 | 0 | 0 | 0 | 15 | 0 | 29 | 0 |
| `ui/FocusCirclePanelUI` | P1 | 0 | 0 | 0 | 0 | 14 | 0 | 27 | 1 |
| `ui/FiveMomentsCompassUI` | P1 | 0 | 0 | 0 | 0 | 13 | 0 | 27 | 0 |
| `ui/MustardSeedSealCardUI` | P1 | 2 | 0 | 0 | 0 | 13 | 0 | 24 | 0 |
| `ui/SupportYinModalUI` | P1 | 2 | 6 | 0 | 0 | 12 | 0 | 21 | 2 |
| `ui/TipJarUI` | P1 | 2 | 0 | 0 | 0 | 11 | 0 | 20 | 0 |
| `ui/ReminderPreferenceUI` | P1 | 4 | 1 | 0 | 4 | 13 | 0 | 17 | 1 |
| `ui/homeLayoutV2TopBar` | P1 | 6 | 0 | 0 | 0 | 8 | 0 | 22 | 2 |
| `ui/CompanionModePicker` | P1 | 1 | 5 | 0 | 0 | 11 | 0 | 18 | 2 |
| `ui/WhySamatiaDeckUI` | P1 | 1 | 3 | 0 | 0 | 11 | 0 | 18 | 1 |
| `ui/YinPersonalMemoryUI` | P1 | 0 | 0 | 0 | 0 | 10 | 0 | 16 | 0 |
| `ui/PracticeStudyConsentPanelUI` | P1 | 0 | 0 | 0 | 0 | 9 | 0 | 16 | 2 |
| `ui/PresenceSignalsPanelUI` | P1 | 2 | 1 | 0 | 1 | 10 | 0 | 15 | 1 |
| `ui/CustomRitualsLibraryPanelUI` | P1 | 0 | 0 | 0 | 0 | 7 | 0 | 17 | 0 |
| `ui/SanctuaryUnlockUI` | P1 | 1 | 0 | 0 | 0 | 6 | 0 | 17 | 0 |
| `ui/GuidedMeditationUI` | P1 | 1 | 0 | 0 | 0 | 8 | 0 | 14 | 1 |
| `index.html` | P1 | 3 | 8 | 0 | 0 | 10 | 0 | 11 | 1 |
| `ui/WorkEndPreferenceUI` | P1 | 4 | 1 | 0 | 3 | 9 | 0 | 12 | 1 |
| `ui/InAppNotificationCenterUI` | P1 | 2 | 0 | 0 | 1 | 8 | 0 | 12 | 1 |
| `ui/DailyNoticingUI` | P1 | 0 | 0 | 0 | 1 | 4 | 0 | 9 | 1 |
| `ui/coPracticeContractMount` | P1 | 2 | 1 | 0 | 1 | 2 | 0 | 11 | 0 |
| `ui/homeLayoutV2` | P1 | 2 | 0 | 0 | 1 | 4 | 0 | 9 | 1 |
| `ui/HomeThreeZoneUI` | P1 | 0 | 1 | 0 | 1 | 4 | 0 | 6 | 2 |
| `ui/homeLayoutV2ResponsiveZIndexFix` | P1 | 1 | 0 | 0 | 1 | 1 | 0 | 8 | 1 |
| `ui/CoPracticeGiftArtCardUI` | P1 | 0 | 0 | 0 | 1 | 2 | 0 | 3 | 0 |
| `ui/InAppReminderBannerUI` | P1 | 1 | 1 | 0 | 1 | 2 | 0 | 2 | 0 |
| `ui-kit/components/tooltip-card` | P1 | 5 | 1 | 0 | 1 | 0 | 2 | 4 | 0 |
| `ui/TransitionMomentTriggerUI` | P1 | 2 | 2 | 0 | 1 | 1 | 0 | 2 | 1 |
| `ui/IdleCompanionPipUI` | P1 | 3 | 1 | 0 | 1 | 0 | 0 | 2 | 0 |
| `core/preferenceSheetEmbed` | P1 | 1 | 1 | 0 | 1 | 1 | 0 | 0 | 0 |
| `ui/FocusCircleWitnessLeaveUI` | P2 | 0 | 1 | 0 | 0 | 7 | 0 | 12 | 0 |
| `ui/MembershipUnlockUI` | P2 | 0 | 1 | 0 | 0 | 6 | 0 | 13 | 0 |
| `ui/TodayDirectionOptionsBannerUI` | P2 | 0 | 2 | 0 | 0 | 5 | 0 | 14 | 1 |
| `ui/ColdStartGoalCardUI` | P2 | 0 | 3 | 0 | 0 | 6 | 0 | 11 | 0 |
| `ui/ContemplativeInquiryUI` | P2 | 2 | 0 | 0 | 0 | 6 | 0 | 11 | 0 |
| `ui/LocalPracticeDataUI` | P2 | 0 | 1 | 0 | 0 | 5 | 0 | 12 | 0 |
| `ui/ArtCollectionPanelUI` | P2 | 0 | 0 | 0 | 0 | 5 | 0 | 11 | 0 |
| `ui/ZenCinemaCardUI` | P2 | 0 | 0 | 0 | 0 | 5 | 0 | 11 | 0 |
| `ui/homeLayoutV2YourFocusPicker` | P2 | 0 | 1 | 0 | 0 | 7 | 0 | 9 | 0 |
| `components/breath-pacer/breath-pacer` | P2 | 0 | 0 | 0 | 0 | 5 | 0 | 10 | 0 |
| `ui/DigitalWallpapersCardUI` | P2 | 0 | 0 | 0 | 0 | 5 | 0 | 10 | 0 |
| `ui/FocusCircleControlsUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 11 | 0 |
| `ui/InputRhythmPreferenceUI` | P2 | 0 | 0 | 0 | 0 | 5 | 0 | 10 | 0 |
| `ui/NewsletterCaptureUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 10 | 0 |
| `ui/VoiceCommandChrome` | P2 | 2 | 0 | 0 | 0 | 4 | 0 | 10 | 0 |
| `ui/YinArtCollectionPanelUI` | P2 | 1 | 0 | 0 | 0 | 3 | 0 | 11 | 0 |
| `ui/AlwaysOnTopPreferenceUI` | P2 | 0 | 1 | 0 | 0 | 5 | 0 | 8 | 0 |
| `ui/DailyZenQuoteCardUI` | P2 | 0 | 0 | 0 | 0 | 5 | 0 | 8 | 0 |
| `ui/EmailJourneyRestorePanelUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 9 | 0 |
| `ui/PresenceFieldPreferenceUI` | P2 | 0 | 1 | 0 | 0 | 5 | 0 | 8 | 1 |
| `ui/SystemTtsPreferenceUI` | P2 | 0 | 1 | 0 | 0 | 5 | 0 | 8 | 0 |
| `ui/homeLayoutV2JourneyMenu` | P2 | 1 | 1 | 0 | 0 | 5 | 0 | 8 | 0 |
| `ui/GlobalSitHotkeyPreferenceUI` | P2 | 0 | 1 | 0 | 0 | 5 | 0 | 7 | 0 |
| `ui/HealthShortcutLogPreferenceUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 8 | 1 |
| `ui/MindflowNebulaPreferenceUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 8 | 1 |
| `ui/WindowLayoutPreferenceUI` | P2 | 0 | 2 | 0 | 0 | 5 | 0 | 7 | 0 |
| `ui/LanguagePreferenceUI` | P2 | 0 | 1 | 0 | 0 | 3 | 0 | 8 | 2 |
| `ui/QuietTogetherPanelUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 7 | 1 |
| `ui/RitualFlowUI` | P2 | 0 | 0 | 0 | 0 | 4 | 0 | 7 | 0 |
| `ui/VoiceInputChrome` | P2 | 2 | 0 | 0 | 0 | 4 | 0 | 7 | 0 |
| `ui/WeeklyPracticeHeatmap` | P2 | 3 | 0 | 0 | 0 | 2 | 0 | 9 | 1 |
| `ui/ContextualTeaTipBubbleUI` | P2 | 0 | 1 | 0 | 0 | 4 | 0 | 6 | 0 |
| `ui/PracticeImprintCardUI` | P2 | 2 | 0 | 0 | 0 | 3 | 0 | 6 | 0 |
| `ui/ArrivalPracticeUI` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 5 | 1 |
| `ui/AwakenCheckInUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 6 | 0 |
| `ui/LocalPracticeDataPanelUI` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 5 | 0 |
| `ui/OpenEndedNudgeUI` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 5 | 0 |
| `ui/PracticeMarksPanelUI` | P2 | 1 | 1 | 0 | 0 | 3 | 0 | 5 | 2 |
| `ui/AdaptiveNextPracticeUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 5 | 0 |
| `ui/GroundExerciseChoiceUI` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 4 | 1 |
| `ui/HomeMemorabiliaSlotUI` | P2 | 1 | 1 | 0 | 0 | 2 | 0 | 5 | 0 |
| `ui/ImmersivePresenceUI` | P2 | 0 | 2 | 0 | 0 | 3 | 0 | 4 | 0 |
| `ui/RecoverResetPracticeUI` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 4 | 0 |
| `ui/AwakenInviteUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 4 | 0 |
| `ui/EmailJourneySitCompletePromptUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 4 | 0 |
| `ui/FocusAwarenessCardUI` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 3 | 0 |
| `ui/FocusCircleWitnessChrome` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 3 | 1 |
| `ui/PracticeStudyFirstSitInviteUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 4 | 2 |
| `ui/SoftUpdatePromptUI` | P2 | 0 | 2 | 0 | 0 | 2 | 0 | 4 | 0 |
| `ui/TigerReflectionMoment` | P2 | 0 | 0 | 0 | 0 | 3 | 0 | 3 | 1 |
| `ui/WorkEndInviteUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 4 | 0 |
| `ui/homeLayoutV2Phase2` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 4 | 0 |
| `core/customRitual/customRitualPlaybackHud` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 0 |
| `ui/FlowerBlowWelcomeBubbleUI` | P2 | 1 | 0 | 0 | 0 | 2 | 0 | 3 | 1 |
| `ui/FocusSitAdjustUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 1 |
| `ui/InAppNotificationEntryChrome` | P2 | 1 | 1 | 0 | 0 | 2 | 0 | 3 | 3 |
| `ui/MicroRitualUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 0 |
| `ui/VoiceCommandUndoToast` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 0 |
| `ui/ft-onboarding-hint-bubble` | P2 | 0 | 2 | 0 | 0 | 2 | 0 | 3 | 0 |
| `ui/reflectionHealthShortcutMount` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 0 |
| `ui/secondaryMenuFavoriteHeart` | P2 | 1 | 1 | 0 | 0 | 1 | 0 | 4 | 0 |
| `ui-kit/components/achievement-modal` | P2 | 1 | 1 | 0 | 0 | 0 | 2 | 5 | 0 |
| `ui-kit/components/daily-quest-card` | P2 | 3 | 0 | 0 | 0 | 0 | 2 | 5 | 0 |
| `ui/CoPracticeContractPanelUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 0 |
| `ui/FocusCirclePresenceChrome` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 1 |
| `ui/IdleYinTapAnchorUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 2 | 1 |
| `ui/LandscapeSuggestUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 0 |
| `ui/QuietTogetherLanternsChrome` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 1 |
| `ui/SeasonalThemeChromeUI` | P2 | 0 | 1 | 0 | 0 | 0 | 0 | 4 | 0 |
| `ui/ActiveRecoverAnchorUI` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 1 | 1 |
| `ui/CoPracticeContinueSlotChrome` | P2 | 0 | 1 | 0 | 0 | 1 | 0 | 2 | 0 |
| `ui/FocusDurationPickerUI` | P2 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 |
| `ui/HonestyBridgeCtaUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 2 | 1 |
| `ui/HonestyCheckInUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 2 | 2 |
| `ui/TipKindnessBadgesChrome` | P2 | 2 | 1 | 0 | 0 | 0 | 0 | 3 | 1 |
| `ui/daily-wisdom` | P2 | 0 | 0 | 0 | 0 | 2 | 0 | 1 | 0 |
| `ui/reflectionCalmActionMount` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 2 | 0 |
| `ui/CalmActionArriveCardUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/CalmActionRecoverCardUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/ConfideEarChromeUI` | P2 | 2 | 3 | 0 | 0 | 1 | 0 | 1 | 3 |
| `ui/EmailJourneyEmptyLibraryChipUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/MindfulAcknowledgeToast` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/MomentWhisperUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/TransitionMomentUI` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/featurePanelHoverHelp` | P2 | 0 | 2 | 0 | 0 | 0 | 0 | 2 | 1 |
| `ui/focusCoinsDurationHint` | P2 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `ui/ft-glass-hover-tip` | P2 | 0 | 9 | 0 | 0 | 1 | 0 | 1 | 1 |
| `ui/homeLayoutV2JourneyStageTips` | P2 | 0 | 0 | 1 | 0 | 1 | 0 | 1 | 0 |
| `ui/idleHomeCtaTip` | P2 | 0 | 1 | 0 | 0 | 1 | 0 | 1 | 1 |
| `ui/reflectionBrandTaglineMount` | P2 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| `ui/reflectionDailyWisdomMount` | P2 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| `ui-kit/components/collection-shelf` | P2 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 0 |
| `ui-kit/components/streak-meter` | P2 | 1 | 2 | 0 | 0 | 0 | 1 | 2 | 0 |
| `ui/FocusCircleBesideSeatsChrome` | P2 | 2 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |
| `ui/HomeSanctuaryNavFanUI` | P2 | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |
| `ui-kit/components/primary-button` | P2 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 |
| `ui-kit/components/progress-bar` | P2 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| `ui-kit/components/secondary-button` | P2 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 |
| `ui-kit/components/tiger-hud` | P2 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 |
| `core/wideSecondaryDockCss` | P2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| `ui/MindflowNebulaChromeUI` | P2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| `ui/SanctuaryEnsoMarkChrome` | P2 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| `ui-kit/components/notification-badge` | P2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 六、统计口径与局限

- **写死像素宽度**：统计 CSS 与 JS 内样式里的纯像素 `width` / `min-width`；图片导出尺寸（如 1080）与 JS 普通数字不计；`min()` / `clamp()` 单独计数。
- **hover**：CSS `:hover` 按样式块计（117 条）；JS 仅统计 `pointerenter` / `mouseenter`。
- **小于 44px**：从 207 处 `<44px` 候选样式中人工剔除图标、圆点、滚动条、装饰线后保留 33 处真实可点控件。
- **分档规则**：P0 = 撑破窄屏或核心操作仅靠悬停且无退路；P1 = 含 `<44px` 可点控件，或写死字号+间距合计 ≥ 20 处；其余为 P2。
- **局限**：本次为静态代码扫描，未在 375/390px 下真机渲染；第二包动手前建议配合真机或浏览器点测复核实际点击热区。
