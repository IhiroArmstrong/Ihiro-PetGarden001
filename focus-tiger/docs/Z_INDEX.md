# Z_INDEX.md — 产品层叠登记（登记用，非重构）

> **目的**：新加 `position: fixed` / 浮层前，先扫一眼本表，避免与既有层级打架。  
> **范围**：`focus-tiger/` 产品运行时代码（`index.html` + `src/` + 实际挂进主壳的 ui-kit 组件）。  
> **不含**：仅 e2e 测试夹具、`ui-kit/demo.html` 演示页（见文末附录）。  
> **维护**：新增/改动产品 `z-index` 时顺手改本表一行，并在 [`src/ui/zIndexLayers.js`](../src/ui/zIndexLayers.js) 加同名常量，以及 [`src/ui/z-index-tokens.css`](../src/ui/z-index-tokens.css) 的 `--z-*`；**不要**借登记名义批量改数值。静态壳 `index.html` 只写 `var(--z-…)`，不再手写数字。新增 dim 遮罩时对照下文 **Idle 常驻 chrome**，不得只按「卡片 z − 1」覆盖背景。body 挂载的可点叠层还须进 `OVERLAY_UI_SURFACE`（O-04）；**常量化 + 全仓静态扫描**见 [`DOC_CODE_CONTRACT.md`](./DOC_CODE_CONTRACT.md) **Z-dim**。  
> **扫描日**：2026-07-29（对照当前 `develop` 工作树）。**dim 消费者节**：2026-09-09。

叠层上下文提醒：多数业务浮层挂在 `#ui-overlay`（`--z-ui-overlay` / 10）内部；其子节点的 `z-index` 只在该 stacking context 内比较。`NarrowIdleShell` / Ambient / Hints 等是 **同级 `position: fixed` 挂在 `body`/`#app`**，会与 `#ui-overlay` 整层比较。`IdleChromeFacade`（Task 3）**不设** z-index——层级仍登记在下方 Narrow / Wide 适配器行。

---

## 按数值升序（产品）

| z-index | 文件 | 用途 |
|---|---|---|
| **-1** | `src/ui/WideIdleMoreMenu.js` | 宽屏 Idle 次要入口 + Sit/⚡ 文案 pill park 屏外（Honesty dock / 微仪式 / dock hint / Sound FAB / Reminder toggle / `#btn-focus` / `#quick-start-focus`）时压到底层，避免误抢点击 |
| **0** | `src/effects/LightProgression.js` | Arrival 暖光 backdrop（`#light-progression-backdrop`），最底层氛围 |
| **0** | `src/ui/SeasonalThemeChromeUI.js` | `#seasonal-theme-wash` 节日轻氛围（pointer-events:none；在角色/UI 下） |
| **0** | `src/styles/zen-space-backdrop.css` | 禅修空间背景 `#ft-zen-space-backdrop`（`--z-wash`；挂 `#app` 首个子节点，pointer-events:none；在中间舞台 z1 与 `#sprite-overlay` z3 之下；静置全隐时薄纱淡出） |
| **1** | `src/ui/homeLayoutV2DesignFreezeSkeleton.js` | v2 中间外圈 `#ft-home-v2-center-stage`（`Z.LOCAL`；挂在 `#app` 内、`#sprite-overlay` 前。Idle 的 `filter` 会把 `#app` 收成一层，纸片若挂 `body` 会盖住阿寅。更深底色画在 `.ft-home-v2-center-stage__face`（`#sprite-stage` 透明，Arrival dolly 只放大阿寅）；`homeLayoutV2` 默认关） |
| **1** | `index.html` | `#poster` 启动海报图 |
| **1** | `src/ui/ReminderPreferenceUI.js` | Reminder 时钟控件根（`.reminder-pref`），相对热力图簇内叠层 |
| **1** | `src/ui/WorkEndPreferenceUI.js` | Work-end 时钟控件根（`.work-end-pref`），热力图簇内叠在 reminder 旁 |
| **1** | `src/ui/DeskStartPreferenceUI.js` | Desk-start 时钟控件根（`.desk-start-pref`），热力图簇内叠在 work-end 旁 |
| **1** | `src/ui/IdleCompanionPipUI.js` | Idle Document PiP 入口（`.idle-companion-pip`），相对热力图簇内叠层；仅 Chromium 挂载 |
| **2** | `index.html` | `#scene-canvas` 3D/WebGL 场景画布 |
| **2** | `index.html` | FocusHUD 连胜环（`.ft-hud__streak`）相对 HUD 卡 |
| **12** | `src/ui/QuietTogetherLanternsChrome.js` | Quiet Together 灯火（`#quiet-together-lanterns`，挂 `body`，`pointer-events: none`；宽屏锚在热力图簇上方；Idle/Arrive；Focusing 隐藏）。**高于** `#ui-overlay`(10)，Arrive Notice 毛玻璃不再糊住金灯；仍低于圈子灯(13)、?(22)、Support(24) |
| **13** | `src/ui/FocusCirclePresenceChrome.js` | Focus Circle 圈内 sitting（`#focus-circle-presence`，银蓝灯 + 深色短句胶囊；挂 `body`；叠在全球灯火上方；Idle/Arrive；Focusing 隐藏；**含 was-here-today 轻文案轨 · 刀 2d**）。高于 Arrive 毛玻璃，短句不再用浅色字 |
| **13** | `src/ui/FocusCircleBesideSeatsChrome.js` | 圈子陪坐轮廓（`#focus-circle-beside-seats`，挂 `body`，`pointer-events: none`；左侧一行；用请坐码入座的填淡金；Focusing 隐藏）。与圈子灯同带，高于 Arrive 毛玻璃 |
| **14** | `src/ui/FocusCircleWitnessChrome.js` | Focus Circle Gentle Witness 匿名痕迹（`#focus-circle-witness`；叠在 presence 上方；pointer-events none；回应钮可点；Focusing 隐藏）。与灯火同带抬高，避免痕迹卡被 Notice 压住后又被灯火盖住 |
| **2** | `ui-kit/components/streak-meter.js` | `<streak-meter>` host 相对邻居 |
| **3** | `index.html` | FocusHUD 悬停详情卡（`.ft-hud__detail`） |
| **3** | `src/character/SpriteSequencePlayer.js` | 2D 情绪序列层（`#sprite-overlay`）：在 canvas 之上、`#ui-overlay` 之下。**子层**：`#sprite-stage`（阿寅）。可见莲花在 `#growth-journey-detail` 内 `#growth-journey-lotus-row`，不新开全局 z，Idle overlay 不再种植 |
| **3** | `ui-kit/components/streak-meter.js` | 连胜环下方 label 提示 |
| **4** | `src/effects/LightProgression.js` | 光影 FX 根（`#light-progression-fx`）全屏特效层 |
| **2** | `src/effects/presence-field/presenceFieldSession.js` | 智能场晕瓣挂在 `#light-progression-rim` 子节点（与金晕同带、角色后方；`pointer-events: none`；Focusing 才有；默认关） |
| **4** | `src/effects/IncenseGreeting.js` | 一炷香问候粒子/特效全屏层 |
| **10** | `index.html` | `#ui-overlay` 主 UI 叠层根（多数面板/按钮挂这里） |
| **11** | `src/ui/TipKindnessBadgesChrome.js` | Idle 阿寅旁练习/善意徽章条（`#yin-tip-kindness-badges`；**mid-right** beside Yin，勿压右上 Support/mute；Focusing 隐藏） |
| **19** | `src/ui/BadgeAwardMomentUI.js` | 颁发飞入轻 dim（`.badge-award-moment__dim`；z 低于菜单与 Support FAB；约 2.5s；点按 / Esc 跳过） |
| **23** | `src/ui/BadgeAwardMomentUI.js` | 颁发飞入徽章（`.badge-award-moment__fly`；低于 Support FAB 24 与菜单 25；扫光只在徽章形状内） |
| **4** | `src/ui/SanctuaryEnsoMarkChrome.js` | Sanctuary Enso 页面左下角印记（`#yin-sanctuary-enso-mark`）；代码为 z4（与 FX 同带，**不是** kindness 11）。宽屏真左下角、375 抬到三球之上；`pointer-events: none`；Focusing 淡化。A12 对账只改正表，未改运行时数字 |
| **12** | `src/ui/MindflowNebulaChromeUI.js` | 心念流粒子画布（；pointer-events none；Focusing 隐藏） |
| **12** | `src/ui/WeeklyPracticeHeatmap.js` | 周练习热力图簇（含 Reminder 时钟、成长旅程短轨迹；短轨迹不新开一层） |
| **12** | `src/ui/HomeThreeZoneUI.js` · `src/ui/homeLayoutV2.js` | 宽屏 Idle 右栏记忆轻入口（`#ft-home-zone-memories`）；v2 区容器 `#ft-home-v2-left/center/right` 同带（默认关）；⋯ 打开时隐藏；低于 Support FAB 24 / ⋯ 遮罩 25 |
| **12** | `src/ui/homeLayoutV2Phase2.js` | v2 底成长条 `#ft-home-v2-journey`（H-03 横条；与左栏旅程同模型；`homeLayoutV2` 默认关；与热力图簇同带） |
| **12** | `src/ui/homeLayoutV2DesignFreezeSkeleton.js` | v2 设计冻结骨架占位（左三卡槽、右五格、底条 ghost；`homeLayoutV2` 默认关） |
| **12** · **16** · **19** · **32** | `src/ui/homeLayoutV2ResponsiveZIndexFix.js` | v2 响应式/层叠补丁（375 sprite 复位、phone 藏右栏、R-41 灯笼改中栏、Begin Practice 单行、#14 face 框不跟 dolly 放大、#15 dock 恢复 translateX(-50%)、Privacy/Reflection 压过底栏；不新增数字层） |
| **14** | `src/ui/homeLayoutV2TopBar.js` | v2 设计冻结顶栏 `#ft-home-v2-skeleton-topbar`（`Z.CLUSTER+2`；收放顶栏工具；低于 Support FAB 24） |
| **14** | `src/ui/homeLayoutV2JourneyStageTips.js` | v2 底成长条阶段悬停/点按讲义浮层（`Z.CLUSTER+2`；高于 `#ft-home-v2-journey` 12；低于 Support FAB 24） |
| **12** | `src/ui/ActiveRecoverAnchorUI.js` | Focusing Tiger Anchor（轻触阿寅 / 幽灵提示）；冷却期微光+提示 hidden、**invisible hit 仍在**（FB-01）；`#ui-overlay` 内；须低于 dock Rise(16) 与 toast(18/40) |
| **12** | `src/ui/IdleYinTapAnchorUI.js` | Idle 轻点阿寅额头 `#idle-yin-tap-anchor`（invisible hit，`top:30%` 盖额头；无微光）；与 Active Recover **互斥**（Idle vs Focusing）；须低于 dock Sit(16) |
| **12** | `src/ui/TransitionMomentTriggerUI.js` | Idle Transition 微入口 `#transition-moment-trigger`（热力图簇邻接；Focusing 隐藏；低于 dock Sit(16)） |
| **14** | `src/ui/HonestyCheckInUI.js` | Idle「再补登」文字入口（在 Honesty 面板之下） |
| **14** | `src/ui/OpenEndedNudgeUI.js` | 开放式专注温和提示（`#open-ended-nudge`；左上 HUD 下；非模态；不盖底部觉察卡） |
| **14** | `src/ui/MicroRitualUI.js` | 微仪式 Idle 文字入口（对称 Honesty） |
| **15** | `src/ui/MindflowNebulaPreferenceUI.js` | 心念流偏好玻璃卡（） |
| **15** | `src/ui/PresenceFieldPreferenceUI.js` | 智能场偏好玻璃卡（`#presence-field-preference`；默认关） |
| **15** | `src/ui/HealthShortcutLogPreferenceUI.js` | Health 快捷指令偏好（`#health-shortcut-log-preference`；默认关） |
| **15** | `src/effects/presence-field/presenceFieldSession.js` | 智能场内部 debug 滑杆（仅 `?presenceFieldDebug=1`；低于 Support FAB） |
| **15** | `src/ui/HonestyCheckInUI.js` | Honesty Check-in 主面板 |
| **15** | `src/ui/ArrivalPracticeUI.js` | Arrival Practice 底部叠层 |
| **15** | `src/ui/MicroRitualUI.js` | 微仪式主面板 |
| **15** | `src/ui/TigerReflectionMoment.js` | Reflection 结束后的老虎短句叠层 |
| **16** | `src/ui/CompanionModePicker.js` | `#session-start-dock`（Sit / Companion 三选一等）；须高于 Honesty/微仪式入口，防点穿 |
| **16** | `src/ui/ImmersivePresenceUI.js` | Focusing 全屏陪伴入口条（`#immersive-presence`）；与 dock 同带，Focusing 时 dock 已藏 |
| **16** | `src/ui/InAppReminderBannerUI.js` | Reminder 横幅默认（宽屏 / 非窄壳路径）；挂在 `#ui-overlay` 内 |
| **16** | `src/ui/LanguagePreferenceUI.js` | 宽屏 Idle 右下语言地球钮（`.language-pref__fab`）；窄屏 CSS 隐藏 |
| **17** | `src/ui/FlowerBlowWelcomeBubbleUI.js` | 变花鼓励气泡（`#flower-blow-welcome-bubble`）；白玉毛玻璃 + 尖角；窄屏 `top` 须让开 ActionBar（`homeClearanceTopCss`）；须可点消 |
| **17** | `src/ui/MomentWhisperUI.js` | `#moment-whisper` Five Moments 轻量认出句（阿寅旁；3–4s 淡出；非 Banner） |
| **17** | `src/ui/TransitionMomentUI.js` | `#transition-moment-whisper` Calm Action Transition 轻提示（阿寅旁；合十 + CAW-T；~8s 淡出；非模态、不挡摸头） |
| **17** | `src/ui/FocusAwarenessCardUI.js` | `#focus-awareness-card` Focusing **底部**间隔拍觉察短句（可重复；可单独关；**不**写 Whisper seen） |
| **17** | `src/ui/AwakenInviteUI.js` | `#awaken-invite` T51 觉照邀请轻提示（Focusing；非模态；10s 自消；**不**盖 Support FAB） |
| **17** | `src/ui/AwakenCheckInUI.js` | `#awaken-check-in` T52 觉照微打卡（Focusing 顶栏 / Reflection 底栏；10s 自消；本地标签） |
| **17** | `src/ui/GroundExerciseChoiceUI.js` | `#ground-exercise-choice-backdrop` Idle「更多」→ 接地练习选择层遮罩（与 Five Moments 同族 dim） |
| **17** | `src/ui/RecoverResetPracticeUI.js` | `#recover-reset-practice` 接地练习半高卡（Feel the Ground / Look Around；Idle 菜单入口） |
| **17** | `src/ui/SeasonalThemeChromeUI.js` | `#seasonal-theme-whisper` 节日观察式短句（一日一次；可点消；非 Banner） |
| **17** | `src/ui/ContextualTeaTipBubbleUI.js` | `#contextual-tea-tip-bubble` 场景化请茶轻气泡（达标/里程碑；可忽略；非 modal 墙） |
| **18** | `src/ui/HonestyBridgeCtaUI.js` | Honesty 桥接 Yes/No CTA |
| **18** | `src/ui/LanguagePreferenceUI.js` | `#language-preference` 语言面板（FAB / ⋯ / 抽屉打开） |
| **18** | `src/ui/ZenCinemaCardUI.js` | `#zen-cinema-card` Zen Cinema 确认卡（⋯ / 抽屉；将打开 YouTube） |
| **18** | `src/ui/GroundExerciseChoiceUI.js` | `#ground-exercise-choice` Idle「更多」→ 接地练习两按钮选择卡 |
| **17** | `src/ui/GuidedMeditationUI.js` | `#guided-meditation-backdrop` 引导冥想遮罩（`overlayBackdrop` · `BLANK_CLOSES`；复用 `Z.OVERLAY_DIM`） |
| **18** | `src/ui/GuidedMeditationUI.js` | `#guided-meditation` 引导冥想列表与播放卡（复用 `Z.GLASS_CARD`；不进 Support 付款路径） |
| **18** | `src/ui/FiveMomentsCompassUI.js` | `#five-moments-compass` Five Moments 指南卡（⋯ / 抽屉 / 首卡 /「?」次要链） |
| **32** | `src/ui/JourneyLogUI.js` | `#journey-log` Journey Log 轻面板（⋯ / 抽屉；本地留痕；非 HealthKit）。**须高于** `#journey-log-backdrop` **31** 与宽屏 ⋯ sheet **26/27**。玻璃叠层 `GLASS_CARD_STAGE_Z` 只许 inline **32**，禁止压成 18/19（否则卡会糊在自己的毛玻璃遮罩后面） |
| **18** | `src/ui/GrowthJourneyDetailUI.js` | `#growth-journey-detail` 成长旅程详情（点首页短轨迹；下半屏只读纸；Esc / 点外关掉） |
| **17** | `src/ui/GrowthJourneyDetailUI.js` | `#growth-journey-detail-backdrop` 详情遮罩（`overlayBackdrop` · 打开时 Support / 静音 / 倾听耳走 idle-chrome dim） |
| **18** | `src/ui/YinArtCollectionPanelUI.js` | `#yin-art-panel` Yin's Art Collection（与珍藏抽屉分开；购买未开通时不记拥有） |
| **18** | `src/ui/FocusCoinsPanelUI.js` | `#yin-coin-panel` Yin's Collections 轻面板（⋯ / 抽屉；≥480 靠右停、中线留给阿寅/挥手；<480 短底栏不盖头；Journey 同族玻璃；不可现金；清供 8；币标仅 UI chrome）。结缘缺口 toast 走中置 z40，避免被本面板盖住 |
| **17** | `src/ui/FiveMomentsCompassUI.js` | `#five-moments-compass-backdrop` Five Moments Compass 遮罩（`overlayBackdrop` · `BLANK_CLOSES`） |
| **17** | `src/ui/FocusCoinsPanelUI.js` | `#yin-coin-panel-backdrop` Yin's Collections 遮罩（`overlayBackdrop` · `BLANK_CLOSES`） |
| **16** | `src/ui/LandscapeSuggestUI.js` | `#ft-landscape-suggest` 窄屏竖屏横屏建议条（非模态；dismiss 后不再出；不挡 Sit） |
| **17** | `src/ui/ZenCinemaCardUI.js` | `#zen-cinema-backdrop` Zen Cinema 遮罩（`overlayBackdrop` · `BLANK_CLOSES`） |
| **17** | `src/ui/DeskStartInviteUI.js` | `#desk-start-invite` T70 开桌时间温和邀请条（非模态；专注/反思中让位） |
| **17** | `src/ui/DailyZenQuoteCardUI.js` | `#daily-zen-quote-backdrop` 今日静语卡遮罩（`overlayBackdrop` · `BLANK_CLOSES`） |
| **17** | `src/ui/ContemplativeInquiryUI.js` | `#contemplative-inquiry-backdrop` T79 带着问题坐一会儿遮罩（`overlayBackdrop` · `BLANK_CLOSES`；玻璃卡层 18，不得 inline 压过 Support 25/26） |
| **17** | `src/ui/DailyNoticingUI.js` | `#daily-noticing-backdrop` T105 每日觉察遮罩（`overlayBackdrop` · `BLANK_CLOSES`；玻璃卡层 18） |
| **17** | `src/ui/HelpCenterUI.js` | `#help-center-backdrop` 帮助中心遮罩（`overlayBackdrop` · `BLANK_CLOSES`）。**homeLayout v2** 仍用本层数字，不抬 `#sprite-overlay`(3)；v2 下遮罩视觉透明，以免盖住中线阿寅（见 `homeLayoutV2.js`） |
| **18** | `src/ui/DailyZenQuoteCardUI.js` | `#daily-zen-quote-card` 今日静语卡（⋯ / 抽屉；保存 PNG） |
| **18** | `src/ui/ContemplativeInquiryUI.js` | `#contemplative-inquiry-card` T79 带着问题坐一会儿（Inspiration；`Z.GLASS_CARD`；不进 Support 付款路径） |
| **18** | `src/ui/DailyNoticingUI.js` | `#daily-noticing-card` T105 每日觉察（Practice；固定问句；`Z.GLASS_CARD`） |
| **18** | `src/ui/HelpCenterUI.js` | `#help-center` 帮助中心（⋯ / 抽屉 Preferences；? 简介卡次级链；可浏览主题目录） |
| **17** | `src/ui/MustardSeedSealCardUI.js` | `#mustard-seed-seal-backdrop` 芥子须弥纪念印遮罩 |
| **18** | `src/ui/MustardSeedSealCardUI.js` | `#mustard-seed-seal-card` 芥子须弥纪念印（完成仪式后按未揭示 case 出卡；其后 ⋯ / 抽屉轮换；保存 PNG） |
| **17** | `src/ui/CoPracticeGiftArtCardUI.js` | `#co-practice-gift-art-backdrop` 共修纪念画遮罩（`overlayBackdrop`；低于 Support 25/26） |
| **18** | `src/ui/CoPracticeGiftArtCardUI.js` | `#co-practice-gift-art-card` 共修纪念画（芥子/纪念印之后；开关开；不挡 ⋯） |
| **17** | `src/ui/DigitalWallpapersCardUI.js` | `#digital-wallpapers-backdrop` 阿寅静帧壁纸卡遮罩（`overlayBackdrop` · `BLANK_CLOSES`） |
| **18** | `src/ui/DigitalWallpapersCardUI.js` | `#digital-wallpapers-card` 阿寅静帧壁纸卡（⋯ / 抽屉；保存 PNG） |
| **17** | `src/ui/ArtCollectionPanelUI.js` | `#art-collection-backdrop` Yin's Art Collection 遮罩（`overlayBackdrop` · `BLANK_CLOSES`） |
| **18** | `src/ui/ArtCollectionPanelUI.js` | `#art-collection-panel` Yin's Art Collection（⋯ / 抽屉灵感组；与珍藏分开；购买只提示付款未开通） |
| **17** | `src/ui/NewsletterCaptureUI.js` | `#newsletter-capture-backdrop` Stay in touch 遮罩（`overlayBackdrop` · `SB19_HOLD` · 视觉-only） |
| **17** | `src/ui/ConfideToYinUI.js` | `#confide-to-yin-backdrop` 向阿寅倾诉遮罩（`overlayBackdrop` · `SB19_HOLD` · 视觉-only） |
| **17** | `src/ui/TipJarUI.js` | `#yin-tip-jar-backdrop` Buy Yin a Tea 遮罩（`overlayBackdrop` · `SB19_HOLD` · 视觉-only） |
| **26** | `src/ui/SanctuaryUnlockUI.js` | `#yin-sanctuary-backdrop` Sanctuary Lifetime 遮罩（`overlayBackdrop` · `SB19_HOLD` · 视觉-only；卡 z27） |
| **27** | `src/ui/SanctuaryUnlockUI.js` | `#yin-sanctuary-card` Sanctuary Lifetime 解锁卡（须高于 Support 模态 25/26，避免 Unlock Lifetime 点到淡出遮罩） |
| **17** | `src/ui/MembershipUnlockUI.js` | `#yin-membership-backdrop` Membership 模态遮罩 |
| **18** | `src/ui/MembershipUnlockUI.js` | `#yin-membership-card` Yin Membership 订阅卡（⋯ / 抽屉 / Support；与 Sanctuary 互斥打开） |
| **26** | `src/ui/OnboardingHintsUI.js` | `#onboarding-app-purpose-backdrop` Privacy sheet 遮罩（G03；Purpose 卡本身无罩） |
| **27** | `src/ui/OnboardingHintsUI.js` | `#onboarding-app-purpose` ? 产品简介卡（贴 ? 玻璃卡 · 非模态） |
| **28** | `src/ui/OnboardingHintsUI.js` | `#onboarding-wellness-detail` 免责全文二级卡 |
| **18** | `src/ui/TipJarUI.js` | `#yin-tip-jar-card` Buy Yin a Tea 卡（⋯ / 抽屉） |
| **18** | `src/ui/NewsletterCaptureUI.js` | `#newsletter-capture-card` Stay in touch 可选邮件留资卡（⋯ / 抽屉；不存邮箱；无 entitlement） |
| **18** | `src/ui/ConfideToYinUI.js` | `#confide-to-yin-card` 向阿寅倾诉卡（⋯ / 抽屉；**Web 检索不生成**；默认挂载关；QA `?confide=1`）。**Electron L1**：非低配宽屏同一卡内 `#confide-to-yin-desktop-status` 下载层（仍 z 18，不另开层）。首次使用同意层 `[data-testid=confide-consent-modal]` **在卡内**，不新开全局 z，低于 Support 25/26 |
| **18** | `src/ui/AlwaysOnTopPreferenceUI.js` | `#always-on-top-preference-panel` 始终在最前开关（Electron ⋯ / 抽屉 Preferences；暖米玻璃卡，非系统 Sheet） |
| **18** | `src/ui/InputRhythmPreferenceUI.js` | `#input-rhythm-preference-panel` 专注节奏开关（Electron ⋯ / 抽屉 Preferences；暖米玻璃卡；不挡 Support FAB；复用设置卡，不新增 OVERLAY 行） |
| **18** | `src/ui/WindowLayoutPreferenceUI.js` | `#window-layout-preference-panel` 适中陪伴窗 / 全屏静坐（Electron ⋯ / 抽屉 Preferences；暖米玻璃卡，非系统 Sheet；不自绘红绿灯） |
| **18** | `src/ui/GlobalSitHotkeyPreferenceUI.js` | `#global-sit-hotkey-preference-panel` 全局开坐快捷键（Electron ⋯ / 抽屉 Preferences；暖米玻璃卡；不新增 OVERLAY 行；不挡 Support FAB） |
| **18** | `src/ui/TrayTodaySatPreferenceUI.js` | `#tray-today-sat-preference-panel` 菜单栏今日已坐开关（Electron ⋯ / 抽屉 Preferences；暖米玻璃卡；不新增 OVERLAY 行；不挡 Support FAB） |
| **18** | `src/ui/MindfulAcknowledgeToast.js` | 「也算数」类 toast · 底部 placement |
| **20** | `src/core/EmotionController.js` | DEV 情绪调试按钮列（右上） |
| **20** | `src/ui/WideIdleMoreMenu.js` | （历史）宽屏 More 曾为 dock 内 popover z20；现行右侧 sheet 见 **25 / 26**（挂 `body`） |
| **21** | `src/main.js` | DEV 实验室按钮（重置本地状态 / 清 hints / 等） |
| **22** | `src/main.js` | DEV 实验室一次性 toast（`#dev-lab-toast`） |
| **22** | `src/ui/AmbientSoundscapeUI.js` | Ambient 根壳（`.ambient-soundscape`，`pointer-events: none`） |
| **22** | `src/ui/OnboardingHintsUI.js` | 左下 `?` 帮助钮（`.onboarding-hint-help`） |
| **22** | `src/ui/OnboardingHintsUI.js` | 左下 Help Center 快捷（`.onboarding-hint-help-center` / `#onboarding-hint-help-center`；与 `?` 同簇。帮助中心开时簇抬到 22，以免 z17 遮罩挡住） |
| **22** | `src/ui/SoftUpdatePromptUI.js` | 仅有新版本时出现的轻量更新芯片（`#ft-soft-update-prompt`；左下、几何在 `?` **上方**；点一下刷新；忙时隐藏；与 `?` 同带勿抢 23 右下 Sound chrome） |
| **23** | `src/ui/AmbientSoundscapeUI.js` | Soundscape 右下 focus chrome（曲目面板 + Sound FAB 容器） |
| **18** | `src/ui/InAppNotificationCenterUI.js` | H-94 收件箱面板 `#in-app-notification-center-panel` |
| **24** | `src/ui/InAppNotificationEntryChrome.js` | H-94 顶栏「消息」入口 |
| **24** | `src/ui/AmbientSoundscapeUI.js` | 右上 mute / 音符钮（`.ambient-soundscape__mute`） |
| **24** | `src/ui/SupportYinModalUI.js` | 右上 Support Yin FAB（`#yin-support-fab`；在 mute 左侧） |
| **24** | `src/ui/ConfideEarChromeUI.js` | 宽屏 Idle 左上倾听耳 `#confide-ear-chrome`（与菜单同一开闸；窄屏 CSS 隐藏，改走 ActionBar `#ft-narrow-confide-btn`） |
| **24** | `src/ui/NarrowIdleShell.js` | 窄屏 Focusing：强制把 mute 提到可点层（覆盖 park） |
| **25** | `src/ui/SupportYinModalUI.js` | `#yin-support-backdrop` Support 模态遮罩（在 `#ui-overlay` z10 内）。**禁止** `glassCardDeck.bringGlassCardToFront` 把 `#yin-support-modal` 写成 inline 18/19（会落到本层之下，Subscribe 点到关卡） |
| **25** | `src/ui/WideIdleMoreMenu.js` | `#ft-wide-more-backdrop` 宽屏 ⋯ 浅遮罩（挂 `body`，盖过整个 `#ui-overlay`） |
| **26** | `src/ui/SupportYinModalUI.js` | `#yin-support-modal` Support 三卡模态（Sanctuary + Membership + Tea；`#ui-overlay` 内） |
| **26** | `src/ui/WideIdleMoreMenu.js` | `#ft-wide-more-menu` 宽屏 ⋯ 右侧 sheet（挂 `body`；打开时在 Support FAB 之上） |
| **26** | `src/ui/WideIdleMoreMenu.js` | `#ft-wide-more-radial` 宽屏 ⋯ 侧边名单（H1；挂 `body`；与 sheet 同层，不同时显示） |
| **27** | `src/ui/OnboardingHintsUI.js` | 用途说明卡（`.onboarding-app-purpose`） |
| **28** | `src/ui/OnboardingHintsUI.js` | Hints 目录芯片（`.ft-hint-catalog-chip`，如「More tips」） |
| **29** | `src/ui/OnboardingHintsUI.js` | 应用内隐私说明（`#onboarding-privacy-sheet`；高于简介卡） |
| **29** | `src/ui/OnboardingHintsUI.js` | Wellness QA 卡（`#onboarding-wellness-first`；仅 `?wellnessFirst=1`；与 Privacy Sheet 同带） |
| **30** | `src/ui/NarrowIdleShell.js` | NarrowIdleShell 固定壳（ActionBar / 抽屉 / 主屏三球）；须高于 Ambient(22) 才能点 ♪ / ?。**R2L-02**：`#confide-to-yin-card.is-visible` 时 `#ft-narrow-home-ctas` `pointer-events: none`（不抬倾诉卡 z，避免压 Support 25/26） |
| **32** | `src/ui/NarrowIdleShell.js` | 窄屏 stage：Companion dock / Reminder 热力图簇 / Soundscape chrome 抬到壳之上 |
| **32** | `src/ui/WideIdleMoreMenu.js` | 宽屏 stage Sound：Soundscape chrome 抬到菜单之上 |
| **32** | `src/ui/WideIdleMoreMenu.js` | 宽屏 stage Reminder：热力图簇 staging（面板本身见下行 **35**） |
| **35** | `src/ui/ReminderPreferenceUI.js` | `#reminder-preference-panel` viewport-fixed 挂 `body`（须高于 onboarding tip z34；避开热力图簇 `backdrop-filter` 包含块） |
| **35** | `src/ui/WorkEndPreferenceUI.js` | `#work-end-preference-panel` viewport-fixed 挂 `body`（T61 收工时间；同 reminder 面板层级） |
| **35** | `src/ui/DeskStartPreferenceUI.js` | `#desk-start-preference-panel` viewport-fixed 挂 `body`（T70 开桌时间；同 reminder/work-end 面板层级） |
| **35** | `src/ui/LoginItemPreferenceUI.js` | `#login-item-preference-panel` 登录时启动开关（T138-K2；Electron ⋯ / 抽屉 Preferences；暖米玻璃卡，viewport-fixed 挂 `body`；`Z.REMINDER_PANEL`，须高于宽屏 Preferences sheet **27** 与窄屏壳 **30**，同 Sit / Three Breaths 快捷键卡层级） |
| **1** | `src/ui/WorkEndPreferenceUI.js` | Work-end 时钟控件根（`.work-end-pref`），热力图簇内叠在 reminder 旁 |
| **35** | `src/ui/WideIdleMoreMenu.js` | 宽屏 stage Reminder：`#reminder-preference-panel` 再 pin 一层 |
| **33** | `src/ui/NarrowIdleShell.js` | 窄屏 stage Reminder：偏好面板再抬一层（相对 staged 簇 **32**） |
| **34** | `src/ui/ft-onboarding-hint-bubble.js` | Onboarding 提示气泡（Lit）；须高于窄壳主 CTA(~30) |
| **34** | `src/ui/InAppReminderBannerUI.js` | 窄屏 Idle/park：Reminder 横幅抬到 ActionBar 之下可见（防被壳顶栏盖住） |
| **34** | `src/ui/FocusCircleWitnessLeaveUI.js` | Rise 留痕底条 `#focus-circle-witness-leave`（挂 `body`；玻璃底；Tier26） |
| **35** | `src/ui/FocusCircleWitnessLeaveUI.js` | 留痕/回应短语 picker（自底条向上展开 · `#focus-circle-witness-picker` / `#focus-circle-witness-respond-shell`；Tier27；挂 `body`） |
| **36** | `src/ui/ColdStartOpeningStageUI.js` | `#cold-start-opening-stage` 首次冷启动无框开场表演舞台（`Z.NAV_FAN` / `var(--z-nav-fan)`；全屏透明舞台 + 右下角极淡 Skip，高于常驻 Idle chrome，低于 toast） |
| **40** | `src/ui/MindfulAcknowledgeToast.js` | 「也算数」类 toast · 中置/窄屏抬高层（Honesty 桥接等同带） |
| **40** | `src/ui/freeUserPaidFeatureNotice.js` | 免费用户付费功能温和提示（Support Yin 链接；与中置 toast 同层） |
| **100** | `index.html` | `#loading-mask` 启动加载遮罩（最高产品层，加载完移除） |

### 2026-09-30 补登（由 `z-index-registry-check` 扫出的漏登）

> 这十条原本有 `position: fixed` 却不在表内。**只补登记，未改任何数值。**
> 从此 `npm run docs:check` 会挡住漏登：新加 `position: fixed` 而不写行 → CI 红。

| z-index | 文件 | 用途 |
|---|---|---|
| **16** | `src/ui/FocusCirclePanelUI.js` | `.focus-circle-panel` Focus Circle 面板；与 dock 同带 |
| **16** | `src/ui/LocalPracticeDataPanelUI.js` | `.local-practice-data-panel` 本地练习数据面板（导出 / 重置） |
| **16** | `src/ui/CoPracticeContractPanelUI.js` | `.co-practice-contract-panel` 偏好 · 阿寅可能在哪里开口（T63） |
| **16** | `src/ui/PracticeStudyConsentPanelUI.js` | `.practice-study-consent-panel` Practice Study 同意卡（Preferences） |
|  | 18 | Preferences · Practice Study consent glass card |
| **16** | `src/ui/PresenceSignalsPanelUI.js` | `.presence-signals-panel` 在场信号面板（内含 z2 子层） |
| **16** | `src/ui/PracticeMarksPanelUI.js` | `#practice-marks-panel` Records · 练习印记面板（宽 ⋯ / 窄抽屉；idle 徽章包） |
| **16** | `src/ui/CustomRitualsLibraryPanelUI.js` | `#custom-rituals-library-panel` Practice · 我的练习 / My Practices 库与编辑器（`MY_PRACTICES_LIBRARY`；低于播放 HUD 18，不进 Support 付款路径） |
| **18** | `src/core/customRitual/customRitualPlaybackHud.js` | `#custom-ritual-playback` 自定义练习 P1c 坐姿步骤条（`var(--z-glass-card)`；高于 `#session-start-dock` 16，不进 Support 付款路径） |
| **16** | `src/ui/QuietTogetherPanelUI.js` | `.quiet-together-panel` Quiet Together 面板 |
| **18** | `src/ui/ColdStartGoalCardUI.js` | `.cold-start-goal-card` 冷启动目标卡 |
| **25** | `src/ui/ColdStartGoalLegacyBackupTrialUI.js` | `#cold-start-goal-legacy-backup-backdrop` 原版取向卡备份试运行遮罩（`overlayBackdrop` · `BLANK_CLOSES`；盖在帮助中心之上） |
| **26** | `src/ui/ColdStartGoalLegacyBackupTrialUI.js` | `#cold-start-goal-legacy-backup-card` 原版取向卡备份试运行卡（仅 Help Center 搜索入口打开；须高于帮助中心 17/18，关闭后回到帮助中心） |
| **18** | `src/ui/WhySamatiaDeckUI.js` | `.why-samatia-deck-card` 冷启动 Why Samatia 五页小册 |
| **18 / 19** | `src/ui/YinPersonalMemoryUI.js` | `.yin-personal-memory` 阿寅私人记忆面板（18）；从 Thought Drop 点开时置顶为 `GLASS_CARD_FRONT`（19），仍低于 Support 遮罩 25 |
| **18 / 19** | `src/ui/PracticeImprintCardUI.js` | 练习印记卡遮罩（18）+ 卡本体（19） |
| **35 / 36** | `src/ui/HomeSanctuaryNavFanUI.js` | Home/Sanctuary 导航扇遮罩（35）+ 扇本体（36）；**挂 body**，与 `#ui-overlay`（10）整层比较，不与其子层同带 |
| **12050** | `src/ui/SystemTtsPreferenceUI.js` | 系统朗读偏好。**数值异常**，比全表任何一层高两个数量级，来历不明；审计 Z-2 记在案，本次只登记不改，改动须单独评估 |
| 无自有 z | `src/ui/overlayBackdrop.js` | 共享遮罩 CSS 基类（`position: fixed; inset: 0`）；z 由各调用方设定，见上文各 backdrop 行 |

### 2026-10-16 A12 对账补登（只补登记，未改数值）

| z-index | 文件 | 用途 |
|---|---|---|
| **5** | `src/ui/NarrowIdleShell.js` | 窄屏抽屉打开时 ♪ / ? 相对 sheet(2)+backdrop(1) 的局部叠层 |
| **31** | `src/ui/JourneyLogUI.js` | Journey Log 遮罩（面板 32；高于普通玻璃卡 18） |
| **42** | `src/ui/VoiceCommandUndoToast.js` | 语音开坐撤销条（高于中置 toast 40，避免被「也算数」盖住） |
| **42** | `src/styles/t162-voice-os.css` | `.ft-voice-os-bar` T162-K2 全局 Voice OS 浮动和纸指令条（`var(--z-voice-undo)`；按 ⌘K / 顶栏轻麦唤起，非模态） |
| **36** | `src/ui/coldStartSixtySecondStarter.js` | `.cold-start-sixty-starter-reflection` 60 秒起手式结束后的 Reflection 小卡（挂 `body`，非模态；`Z.NAV_FAN`，低于中置 toast 40） |
| **100** | `src/ui/threeBreathsQuickSession.js` | T132 `#ft-three-breaths-session` 三息清屏透明点击层（挂 body，Z.LOADING；仅会话期间存在，接收轻点退出，结束后移除） |

### ui-kit 变量（未在主产品硬编码数值）

| 符号 | 文件 | 说明 |
|---|---|---|
| `var(--z-modal)` → **1000** | `ui-kit/tokens.css` + `ui-kit/components/achievement-modal.js` | 成就弹层 token；主产品日常壳未接此组件 |

---

## Idle 常驻 chrome（遮罩 dim 消费者）

> **列含义**：这些元素 **z≥22**、Idle 时常驻、会压在 z=17 growth 遮罩之上。新 `overlayBackdrop` / dim 上线时必须逐项写清：联动变暗，或明确「保持全亮（并说明为何）」。禁止只按 backdrop = 卡 z − 1 覆盖背景。  
> **实现锚**：`overlayBackdrop.js` `body.ft-idle-overlay-chrome-dim`（Support / 音符 / 倾听耳）。**不要**把 backdrop 抬到 z-24（会挡住可点性）。Brief 结论句见 `COLLAB.md` 第七节。

| 常驻 chrome | z | 选择器 | 开 growth / 日签等 z17 遮罩时 |
|---|---|---|---|
| Support Yin FAB | 24 | `#yin-support-fab` | **须 dim**（opacity/filter，保持可点） |
| Ambient 音符 / mute | 24 | `.ambient-soundscape__mute` | **须 dim** |
| 倾听耳（宽屏） | 24 | `#confide-ear-chrome` | **须 dim**（与上两项同带） |
| 左下 `?` 帮助 | 22 | `.onboarding-hint-help` | 新遮罩须点名结论：dim 或保持（现 overlayBackdrop 默认列表未含此项） |
| 左下 Help Center 快捷 | 22 | `.onboarding-hint-help-center` | 与 `?` 同等：现 overlayBackdrop 默认列表未含此项。帮助中心开着时把 ? + 本钮 pin 到 `body` z22（簇在 `#ui-overlay` z10 内抬 z 仍会被遮罩挡住） |
| 软更新芯片 | 22 | `#ft-soft-update-prompt` | 同上，默认未列入 idle-chrome dim |
| Soundscape 右下 FAB 容器 | 23 | Ambient focus chrome | 新遮罩须点名；勿与右上 mute 混为一谈 |
| 窄屏 ActionBar Confide | 30 壳内 | `#ft-narrow-confide-btn` | 窄屏路径单独写结论（耳钮 CSS 隐藏） |

新增 z≥22 的 Idle 常驻按钮时：**先补本表一行**，再决定是否加入 `overlayBackdropBaseCss` 的 dim 选择器。

---

## 常用冲突带（读表速查）

| 带宽 | 谁在抢 | 注意 |
|---|---|---|
| **10–18** | `#ui-overlay` 内：热力图 / Honesty·微仪式 / dock / Reminder 横幅 / 桥接 | dock(16) 必须高于 Honesty 面板(15) |
| **22–24** | Ambient 根 / Reminder 面板 / `?` / mute | NarrowIdleShell(30) 刻意盖过 Ambient，否则 ActionBar 点不到 |
| **30–34** | 窄壳 + stage 面板 + tip 气泡 + 窄屏 Reminder 横幅 | 新加全屏 fixed 壳时，检查 tip(34) 与 Reminder 横幅(34) 是否被压 |
| **40 / 100** | 中置确认 toast / loading | 勿把常驻 chrome 抬到 40+，除非确要盖过确认 |

---

## 附录 · 非产品运行时

| z-index | 文件 | 用途 |
|---|---|---|
| **1 / 10 / 20 / 30 / 40** | `ui-kit/demo.html` | ui-kit 演示页层级示意，不进产品壳 |
| **10000** | `e2e/scenario-a.companion.spec.js` | Playwright 测试用点击挡板，仅测试页 |

---

*版本：1.0 · 2026-07-29 · Prompt 5 登记*

|  | 18 | Preferences Practice Study consent glass card |

| **16** | `src/ui/EmailJourneyRestorePanelUI.js` | `.email-journey-restore-panel` 设置里用邮箱保存/找回（与本地备份同层 DOCK，T93 D3） |
| **17** | `src/ui/EmailJourneySitCompletePromptUI.js` | `.email-journey-sit-complete-prompt` 坐完一次轻提示（T93 D4 · OVERLAY_DIM；让路付款 / T83） |
| **17** | `src/ui/EmailJourneyEmptyLibraryChipUI.js` | `.email-journey-empty-library-chip` 电脑空库次级钮（T93 D4 · 非第一幕弹窗） |
