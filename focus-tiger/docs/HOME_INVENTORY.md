# 首页入口总账（HOME_INVENTORY）

> **状态**：Phase 0 + T0-1b。不改运行时代码。  
> **核对基线**：对照 `origin/develop@07f7d95d`（2026-12-07）。该提交关掉倾诉用户挂载（#1997），改了 `confideUserVisibilityGate.js`、`kbLiveEntryRegistry.js`、`a13SurfaceVisibility.js` 与相关测试。`HomeThreeZoneUI.js`、`WideIdleMoreMenu.js`、`NarrowIdleShell.js`、`idleChromeOrchestration.js`（运行时名单）、`preferencesCenterCatalog.js` 相对该提交无再变。倾诉相关 H-14 / H-19 / H-21 / H-43 以该提交为准，不以落后工作区为准。结论长文见 [`HOME_LAYOUT_OPEN_ITEMS.md`](./HOME_LAYOUT_OPEN_ITEMS.md)。  
> **产品名**：Samatia（Focus Tiger）。示意图上的 Smartia 是笔误。  
> **方向**：每个入口的新归宿见 [`HOME_LAYOUT.md`](./HOME_LAYOUT.md)。本表是不许丢功能的总账。

## 大白话总结

首页上能点的东西已经很多，而且并不还是一圈扇形圆钮。宽屏空闲时，中间已有「开始练习」和一句问候，右边已有四行预览，左边是计时、一周小点和一行成长。示意图要的是把这些摆清楚，不是从零再做一套。有三处名字容易看错：那颗像补登的圆钮点开的是一天里的几个时刻；地球图标是选语言，不是地图；付费是四张卡，不是三张。

## 怎么清的

从首页外壳往下追，不按关键词把全仓都扫一遍。宽屏外壳是 `WideIdleMoreMenu`，窄屏是 `NarrowIdleShell`，右边预览是 `HomeThreeZoneUI`，菜单名单是 `listSecondaryChromeEntries`。已有文档只当线索。文案不在本表里编英文日文句子，只写语言键，避免和现网译文打架。

口头叫法和代码叫法不一致的，两种都写。T0-1b 已把上一轮「待确认」逐项关掉。

## Phase 1b（`homeLayoutV2` 开时）

开关关时本表「现在」列仍是现网。v2 开时：H-05 跟 last-practice 白名单；H-06–H-08 常显短字；H-08 仍是一天时刻；H-12 空闲顶栏「声音」= 菜单 Sound；H-34 在 Practice 组带字行并走处理函数；H-42 另在左栏 Today 有带字行，菜单行仍留。详见 [`HOME_LAYOUT.md`](./HOME_LAYOUT.md) Phase 1b 运行时。

M3（`homeLayoutV2` 开时，顶栏）：每次打开都是收起，不记住。常驻从左到右是 Sign in（已登录变成邮箱首字母头像，仍走账号入口）、音符（菜单 Sound）、齿轮（Preferences 组）、⋯（H-09，仍打开现有菜单）。展开键左边从左到右是 My favorites、Language（H-13，地球加随语言变化的字）、Support Yin（H-11 原胶囊）、Notifications（H-94）。有未读时，收起的展开键上有红点；展开后红点在通知铃铛上。左栏、中间、右栏、底条不在这刀。

## 总表

列说明：可见 = 什么时候看得到。门槛 = 要不要付费或解锁。仲裁 = 会不会被叠层或精灵通道管。数据 = 读哪本账。测试 = 已看到的测试文件，没有专项就写「无专项」。

| ID | 名称（代码 / 口头 / 文案键） | 当前位置 | 点了去哪 | 可见 | 门槛 | 仲裁 | 数据 | 测试 | 建议新位置 | 风险 |
|---|---|---|---|---|---|---|---|---|---|---|
| H-01 | `#focus-hud` `#hud-time` `#hud-state` / 左上计时 / `HUD_ARIA_LABEL` `STATE_IDLE` | 左上 HUD | 无跳转；显示状态和本次时间 | 常驻 DOM；空闲文案是 Idle | 无 | 无（练习中的 HUD，不是冷启动卡） | 本次会话计时，不是累计分钟 | `FocusHUD` 相关单测；`?homeLayout=v2` 左栏 Calm 卡内直接展示原 `#focus-hud` 金环与七点环（缩小），字仍镜像 `#hud-state`/`#hud-time` | 左栏 Calm 卡。累计不许从这里读 | 中：和「今日累计」容易混成两个钟 |
| H-02 | `#weekly-practice-heatmap` / 左上日历、周热力图 / `HEATMAP_ARIA_WEEK` | 左上，热力图簇里 | 本身是图，不是按钮 | 常驻；普查写明不进菜单 | 无 | 无 | 一周练习格子；本轮未再追具体账本函数 | 无专项（普查豁免 `week-heatmap-calendar`）；`?homeLayout=v2` 左栏 Where 卡的一周行用圆角方格镜像原 `#weekly-practice-heatmap` 亮灭与日历顺序 | 左栏 Where 卡的一周小点 | 低 |
| H-03 | `.growth-journey-home-line` `growth-journey-home-line` / 首页一行成长 / 阶段名在按钮文字里 | 左上，热力图上方 | 打开成长详情 `GrowthJourneyDetailUI` | 有展示条件时；隐藏时不可点 | 无 | 无 | 圆点只读 `scoreEligibleLifetimeMinutes` 高水位 | `growthJourneyDetailRhythm.test.js` 等；`?homeLayout=v2` Where 卡句子只读 `growthJourneyHomeLineModel`（12px 单行排布），不显示原成长行上的短轨 | 底部 Your journey 条，和左栏 Where 共用这一条，不另做第二根 | 高：度量口径不能改 |
| H-04 | `#ft-home-idle-greeting` 与 `#ft-narrow-home-idle-greeting` / 短问候 / `pickHomeIdleGreetingKey()` | 主按钮上方 | 无点击 | 宽屏空闲且坐下入口未藏时；窄屏有对应节点 | 无 | 无 | 无账本，只是文案轮换 | `WideIdleMoreMenu.test.js` | 中央，主按钮上方 | 低 |
| H-05 | `#ft-home-begin-practice` 与 `#ft-narrow-home-begin-practice` / Begin Practice / `HOME_BEGIN_PRACTICE` | 问候下方 | **现在** `data-proxy="sit"`，转去点 `#btn-focus` | 与坐下球同一套显示/禁用；到达仪式只留快速开始时会藏 | 无 | 菜单逃生舱不管它；它随首页按钮一起藏 | 无；不读「上次练习」 | `WideIdleMoreMenu.test.js` 锁了 sit 代理 | 中央唯一主按钮 | 高：产品负责人已同意改成「上次的练习」，和现码不一致 |
| H-06 | `#ft-wide-home-quickstart` `#ft-narrow-home-quickstart` / 底部左球、快速开始 / `QUICK_START_ARIA`；图标 `icon-quick-start.png` | 主按钮下一行左 | `onQuickStart` | 空闲可见；选陪伴模式的面板开着时藏 | 无 | 无 | 无 | `WideIdleMoreMenu.test.js` | 主按钮下方一行，必须有始终可见的字，不能只靠悬停 | 中：现在主要靠悬停小字条 |
| H-07 | `#ft-wide-home-sit` `#ft-narrow-home-sit` / Sit with Yin、坐下球 / 文案跟 `#btn-focus`；图标 `icon-sit-with-yin.png` | 主按钮下一行中 | 同样去点 `#btn-focus` | 与 H-05 同步 | 无 | 无 | 无 | 同上 | 主按钮下方一行，标明这是「坐」，避免和主按钮变成两个都叫开始 | 中：和 H-05 重复 |
| H-08 | `#ft-wide-home-honesty` `#ft-narrow-home-honesty` / 口头有人叫 Honesty 补登球，也有人叫 Five Moments 球 / 无障碍名是 `FIVE_MOMENTS_IDLE_ENTRY`；图标文件却是 `icon-honesty-checkin.png` | 主按钮下一行右 | **`onFiveMoments`，不是补登** | 空闲可见；到达只留快速开始时藏 | 无 | 无 | 无 | 同上（代理键名仍叫 honesty） | 主按钮下方一行，字必须写成一天里的时刻，补登走菜单里的另一行 | 高：图标、id、点击目的三套名字 |
| **H-94** | Notifications / 消息 | Idle 顶栏（宽 H-09 左）+ 窄屏抽屉 + Preferences 同一面板。v2 展开组最右：宽屏按钮若已在页面上就用它；这次启动没挂上，顶栏铃铛走菜单里已有的通知入口，打开同一个通知中心。收起时未读红点在展开键上；展开后红点在铃铛上。不改通知功能 | `InAppNotificationEntryChrome.js` · `#ft-in-app-notifications-btn` · `data-testid=yin-in-app-notifications-entry` | T113 |
| H-09 | `#ft-wide-more-btn` / 右上 ⋯ | 右上 | 打开右侧名单再进分组列表 `#ft-wide-more-menu` | 宽屏空闲；叠层时仍要在（逃生舱） | 无 | **不得**靠叠层仲裁决定出不出现 | 无 | 普查锚 `WideIdleMoreMenu._sync`；`#757` 行为已在普查写明 | 顶栏常驻最右。齿轮是另一颗设置钮，不取代 ⋯ | 高：拿掉它首页会没有逃生舱 |
| H-10 | `.ft-narrow-grabber`（无 id，`data-role="grabber"`）/ 窄屏抽屉抓手 | 窄屏底缘 | 打开 `#ft-narrow-options-drawer` | 窄于 480；Reflection 时首页可藏，抓手留下 | 无 | 同 H-09，不得被仲裁吞掉 | 无 | `NarrowIdleShell.test.js` | 窄屏仍留抓手，直到底部四页导航被单独拍板 | 高 |
| H-11 | `#yin-support-fab` / Support Yin；口头「三张付费卡」/ 按钮自带标签节点 | 右上 | 打开 Support 模态。代码里是四张：栖居、会员、请茶、Pro（#2634 起 $29.99 加购第五卡已下架） | 常驻入口；已购态另有淡化规则 | 打开后各卡自己的购买条件 | 玻璃卡层级豁免，不得被压到遮罩下 | 购买状态，不是练习账 | `npm run test:payment-contract` | 顶栏展开组第三位，仍是现网小老虎胶囊，不进 ⋯。v2 收起时先藏起 | 高：受保护付款路径 |
| H-12 | `#ambient-soundscape` 里的 `.ambient-soundscape__fab` / 音符、环境音 | 角落音符 | **角落钮**：空闲点下去只出受阻提示，不打开曲目单。`main.js` 专注开始 `setSessionActive(true)`，结束 `false`。**菜单 Sound / 窄屏 ♪** 走 `activateSoundFromNarrow`，空闲也能打开同一张面板 | 角落常在；宽屏清场会挪它 | 无 | 无 | 无练习账 | `AmbientSoundscapeUI.js`；`handtest-ticket-3-note-panel.spec.js` 测的是菜单/♪ 路径 | 顶栏常驻音符。v2 空闲走菜单 Sound（`proxy sound`），不走角落钮 | 中：角落钮空闲故意打不开，不是漏修 |
| H-13 | `#language-preference-fab` / 口头「右下地球、地图」/ `HINT_LANGUAGE_PREFERENCE`；图标是 `GLOBE_ICON` | 语言浮动钮，默认可藏 | 打开 `#language-preference-panel` 选语言 | `hidden` 起步；该不该提供语言选择另有条件 | 无 | 无 | 无 | `LanguagePreferenceUI.test.js` | 顶栏展开组第二位：同一地球加「Language」字（随语言）。不是地图 | 中：名字会让人以为是地球仪功能 |
| H-14 | `#confide-ear-chrome` / 倾听耳 / 耳是快捷，不是唯一入口 | 宽屏 | 倾诉快捷 | 首包默认不挂（#1997，`CONFIDE_USER_MOUNT_ENABLED` 为关）；`?confide=1` 或日后重新打开才显示 | 无（倾诉本身另有可见闸） | 无 | 无 | `ConfideEarChromeUI.test.js` | 右栏 Yin · Companionship 的快捷，完整页仍走倾诉 | 中 |
| H-15 | `#onboarding-hint-help-center` / 宽屏帮助中心快捷 | 宽屏簇 | 与菜单里帮助中心同一张 | 快捷，不是唯一入口 | 无 | 无 | 无 | `helpCenterBesideQuestion.test.js` | ⋯ 里的帮助中心留下；首页不必再做一颗裸图标 | 低 |
| H-16 | `#ft-narrow-help-btn` `data-proxy="help"` / 窄屏问号 | 窄屏底栏 | 产品简介 / 提示 | 仅窄屏 | 无 | 无 | 无 | `NarrowIdleShell` | 窄屏底栏保留 | 低 |
| H-17 | `#ft-narrow-help-center-btn` / 窄屏帮助中心 | 窄屏底栏 | 帮助中心 | 仅窄屏 | 无 | 无 | 无 | 同上 | 与 H-15 同一归宿 | 低 |
| H-18 | `#ft-narrow-mute-btn` `data-proxy="mute"` / 窄屏静音 | 窄屏底栏 | 静音 | 仅窄屏 | 无 | 无 | 无 | 同上 | 窄屏顶栏或底栏，必须带「声音」字；桌面仍以音符为主 | 低 |
| H-19 | `#ft-narrow-confide-btn` / 窄屏倾诉 | 窄屏底栏 | 倾诉 | 同 H-14：首包默认不挂 | 倾诉可见闸 | 无 | 无 | 同上 | 右栏陪伴；窄屏变成列表第一行 | 低 |
| H-20 | `#ft-home-zone-memories` / 右侧记忆栏 | 宽屏右侧 | 容器本身不跳转 | 同时满足：身体带 `ft-wide-park-secondary`（宽屏且空闲）、宽度至少 480、到达仪式没开 | 无 | 玻璃卡标记；不得盖住精灵 | 无 | `HomeThreeZoneUI.test.js` | 右栏容器。Phase 1 改这一份，不要另起第二套三区 | 中 |
| H-21 | `ft-home-preview-confide` / You are not alone、倾诉预览 / `CONFIDE_MENU_LABEL` | 右栏第一行（倾诉开） | `proxyMenuItem('confide')` | 随 H-20，且首包默认不挂（同 H-14）；闸关不留空按钮；v2 开时由 `_syncPreviewRows` 与 H-55 互斥占「陪伴第一行」 | 倾诉可见闸 | 无 | 无 | `HomeThreeZoneUI.js` `_syncPreviewRows` | 右栏 Yin · Companionship | 低 |
| H-22 | `ft-home-preview-inspiration` / Quiet gifts、静礼预览 / `MENU_GROUP_INSPIRATION` | 右栏 | 打开该菜单组 | 随 H-20 | 组内单行另有解锁 | 无 | 无 | `HomeThreeZoneUI.test.js` | 右栏轻预览，点进完整页 | 低 |
| H-23 | `ft-home-preview-records` / Records / `MENU_GROUP_RECORDS` | 右栏 | 打开该菜单组 | 随 H-20 | 无 | 无 | 无 | 同上 | 右栏 Records | 低 |
| H-24 | `ft-home-preview-practice` / Practice & moments / `MENU_GROUP_PRACTICE` | 右栏 | 打开该菜单组 | 随 H-20 | 无 | 无 | 无 | 同上 | 右栏 Moments。组里低频项仍留在 ⋯ | 低 |
| H-25 | `#ft-home-memorabilia-slot` / 纪念物、小圆物件 / `HomeMemorabiliaSlotUI` | 右栏预览槽，默认可藏 | 进收藏/纪念 | 右栏显示且有东西可展示时 | 有的物件要练习解锁 | 无 | 纪念物自己的解锁状态 | `HomeMemorabiliaSlotUI.test.js` | 右栏一行：最近一件、件数、进收藏 | 中 |
| H-26 | `#idle-yin-tap-anchor` `idle-yin-tap-hit` / 摸头、点阿寅 | 盖在精灵额头和上身的透明热区，不在精灵图层里面 | `onTap` → 耳动/摸头表现；提示门闩 `idleYinTapHintGate` | 武装后才出现 | 无 | 冷启动 E11；忙时和吹花时要让路 | `focus-tiger.idle-yin-tap-hint.v1` | `IdleYinTapAnchorUI.test.js` | 留在阿寅身上。新栏目只能围在旁边；`homeLayoutV2` 开时暖米底色画在 `#sprite-stage` 背景上（精灵图下面），外圈浅框仍是 `#ft-home-v2-center-stage`；问候与 Begin 仍在底色框下 | 高：不许盖住或改到精灵层之上 |
| H-27 | `#ft-soft-update-prompt` / 桌面更新条、Update 芯片 | 左下，问号上方 | 重试或跳过更新 | 仅桌面壳，且到了该提醒时 | 无 | 叠层槽里有 soft-update 这个名字 | 无练习账 | 普查豁免 `desktop-update-bar` | 顶栏或底边一条细状态，不挡主按钮 | 低 |
| H-28 | `#seasonal-theme-wash` / 节日主题铺色 | 全屏铺色 | 无点击 | 节日条件 | 无 | 无 | 无 | `SeasonalThemeChromeUI.js` | 留作背景，不占三区格子 | 低 |
| H-29 | `#co-practice-continue-slot` / 接着练 | 条件按钮 | 点了继续上次共修相关动作 | 有可继续的状态才出现 | 无 | 无 | 共修槽自己的状态 | `coPracticeContinueSlot.test.js` | 主按钮附近的一行小字，没有就不出 | 中：和「上次练习」可能是两件不同的事 |
| H-30 | `#ft-sanctuary-nav-compass-fab` / 栖居指南针 | 代码会去找这颗钮 | 菜单代理 `sanctuary-nav`，仅开关开时才进名单 | 方向锁写明开关保持关。找不到钮时宽屏刷新直接跳过 | 无 | 无 | 无 | `HomeSanctuaryNavFanUI` 测试仍在，不代表首页开着 | 不放首页 | 低：不要把它当成现网入口 |
| H-31 | `#btn-focus` / 真正的坐下按钮 | 停靠在 `#session-start-dock`；宽屏空闲时由 H-05 / H-07 代点 | 现网坐下路径（含该路径本来有的到达） | 空闲时码头升起钮不单独闪一下；专注结束升起时才显示码头 | 无 | 无 | 无 | 场景 A / Sit | 用户不需要再看见第二颗隐藏坐下。主按钮和坐下球都还是点它 | 高：改主按钮行为时这条路径还在 |
| H-32 | `#quick-start-focus` / 码头上的快速开始 | 码头 | 快速开始 | 被 H-06 代理；面板打开时逻辑另算 | 无 | 无 | 无 | 无专项在本轮点名 | 同 H-06 | 低 |
| H-33 | `.session-start-dock__panel` / 陪伴方式三选一、How shall we sit | 从坐下或快速开始长出 | 写入 `focus-tiger.companion-mode.v1`（stay / stepAway / acrossTools），**不是**上次练习种类 | 打开时才出现 | 无 | 会挡住一部分首页钮 | 陪伴方式键，已进备份白名单 | 无专项点名 | 不要复用这个键当「上次练习」。换一种打开 Practice 组 | 高：和主按钮字段容易混 |
| H-34 | `#micro-ritual-idle-entry` / 一分钟呼吸、微仪式；注释里又叫左球 Breath | 码头节点仍在，默认 `hidden` | `onIdleEntryClick` → `microRitualUI.openDurationPicker()`。与 H-06 快速开始不是一条路。菜单没有 breath 行；`WideIdleMoreMenu` 若代理 `breath` 会去点这个隐藏钮然后直接 return | 产品面不再挂出（e2e `micro-ritual.spec.js` 写明）。宽屏清场 CSS 再藏一次 | 无付费锁 | 无 | 无 | `MicroRitualUI.js` · `e2e/micro-ritual.spec.js` | 可进「上次」白名单，但主按钮必须调处理函数，禁止点隐藏钮。「换一种」里要能开始它 | 中：首页上看不见，容易当死入口 |
| H-35 | `#reminder-preference-toggle` / 角落提醒开关 | 角落；宽屏清场时被 CSS 藏 | 提醒 | 清场后首页不露，菜单里还有 | 无 | 无 | 提醒设置 | 无专项点名 | ⋯ → Preferences，不占首页 | 低 |
| H-36 | `#work-end-preference-toggle` / 角落收工开关 | 同 H-35 | 收工提醒 | 同 H-35 | 无 | 无 | 无 | 无专项点名 | ⋯ → Preferences | 低 |
| H-37 | 菜单 `account` / Sign in、用邮箱找回 / `idle-account-email-restore` | ⋯ 或抽屉列表顶 | `#email-journey-restore-panel` | 商店渠道整行隐藏 | 无 | 逃生舱列表的一行，不是首页角 | 邮箱找回，不是练习账 | 普查 §1 第 3 行 | ⋯ 顶行。不进宽屏五图标，也不做新的底栏「账号」 | 中 |
| H-38 | `companion` / 陪伴方式 / `COMPANION_MODE_HINT` | Practice 组 | 陪伴模式 | `companionVisible` 且未关 | 无 | 无 | 无 | 菜单可达契约 | ⋯。不把整份选择铺在首页 | 低 |
| H-39 | `ground-exercise` / 接地练习 / `GROUND_EXERCISE_MENU_LABEL` | Practice 组 | 接地练习 | 常在该组 | 无 | 无 | 无 | 菜单可达契约 | ⋯ | 低 |
| H-40 | `guided-meditation` / 引导冥想 / `GUIDED_MEDITATION_MENU_LABEL` | Practice 组 | 引导冥想 | `isGuidedMeditationAvailable()` | 无 | 无 | 无 | 无专项点名 | ⋯ | 低 |
| H-41 | `five-moments` / Practice & moments 里的一天时刻 / `FIVE_MOMENTS_MENU_LABEL` | Practice 组 | 一天时刻 | 常在该组 | 无 | 无 | 无 | 无专项点名 | 与 H-08 同一目的。首页只留带字的那一颗，菜单行保留 | 中 |
| H-42 | `honesty` / 真正的补登 / `HONESTY_IDLE_ENTRY` | Practice 组 | `onHonesty` → `honestyCheckIn.openDurationChoices({ force: true })` | 常在该组 | 无；不占提醒额度 | 无 | 补登写入练习账，与正常计时一视同仁 | `idleChromeOrchestration.test.js` 锁 honesty ≠ five-moments | **建议**左栏 Today 一行带字入口（见开放项）；⋯ 行仍留。不记进「上次练习」 | 高：从首页金球拿走后发现性下降 |
| H-43 | `confide` / You are not alone / `CONFIDE_MENU_LABEL` | Practice 组，右栏也有预览 | 倾诉 | 首包默认不挂（同 H-14） | 无 | 无 | 倾诉不存原句（既有原则，本表不改） | 菜单行 + H-21 | 右栏预览 + ⋯ 行都留，直到切换后按方向锁删重复入口 | 中 |
| H-44 | `daily-noticing` `idle-daily-noticing` / 觉察一句 | Practice 组 | 觉察一句 | 常在该组 | 无 | 无 | 不存原句 | `testId` 已有 | ⋯ | 低 |
| H-45 | `contemplative-inquiry` `idle-contemplative-inquiry` / 静观提问 | Practice 组 | 静观提问 | `isContemplativeInquiryMenuVisible()` | 无 | 无 | 无 | 无专项点名 | ⋯ | 低 |
| H-46 | `journey-log` / 旅程记录 / `JOURNEY_LOG_MENU_LABEL` | Records 组 | 旅程记录 | 常在该组 | 无 | 无 | Journey Log | 无专项点名 | 右栏 Records 点进去的完整页之一 | 低 |
| H-47 | `presence-signals` / 在场信号 | Records 组 | 在场信号 | 常在该组 | 无 | 无 | 在场信号账 | 无专项点名 | 右栏 Records 的二级页 | 低 |
| H-48 | `yin-coin` `idle-yin-coin` / 寅币 | Records 组 | 寅币 | 闸关则无 | 功能闸，不是单次付费墙 | 无 | 寅币账 | 无专项点名 | ⋯。不放首页主视觉 | 低 |
| H-49 | `daily-quote` / 每日一句 | Inspiration / Quiet gifts 组 | 每日一句 | 常在该组 | 无 | 无 | 无 | 无专项点名 | 右栏静礼预览的二级页 | 低 |
| H-50 | `zen-cinema` / 禅影 | 同上 | 禅影卡 | 常在该组 | 无 | 无 | 无 | 普查写明 #759 补进列表 | 右栏二级页 | 低 |
| H-51 | `mustard-seed-seal` / 芥子须弥印 | 同上 | 打开该印 | 仅 `mustardSeedSealUnlocked` | 达成后解锁 | 无 | 解锁标记 | 无专项点名 | 右栏纪念预览，未解锁不占首页 | 低 |
| H-52 | `contemplative-archive-seal:ca-01` … `ca-12` / 静思典藏十二印 | 同上，来自 `contemplativeArchiveSealMenus` | 各印自己的卡 | 只列出已解锁的 | 逐枚解锁 | 无 | 解锁列表 | 无专项点名 | 右栏「还有 N 枚」点进完整页，首页不铺十二枚 | 低 |
| H-53 | `wallpapers` / 壁纸 | Inspiration 组 | 壁纸 | 常在该组 | 无 | 无 | 无 | 无专项点名 | ⋯ 或静礼完整页 | 低 |
| H-54 | `art-collection` `idle-art-collection` / 画集 | Inspiration 组 | 画集；购买走单独结账，不在本表改 | 常在该组 | 购买在画集里，不在首页 | 无 | 无 | 无专项点名 | ⋯。付款路径保持原卡 | 中 |
| H-55 | `ft-home-preview-quiet-together` / `quiet-together` / 安静地在一起 | You are not alone 组；**v2 开且倾诉关时右栏第一行预览** | `proxyMenuItem('quiet-together')`（与菜单同路径） | 菜单常在。偏好缺省开（没写键 = 参加）。**`homeLayoutV2` 关时不出现预览行** | 无 | 无 | `focus-tiger.quiet-together.v1` | `quietTogetherPreference.js` · `HomeThreeZoneUI.js` | v2 开：倾诉关第一陪伴行；开关关与现网一致（无预览） | 低 |
| H-56 | `ft-home-preview-focus-circle` / `focus-circle` / 同心圆 | 同上；v2 下次行（次要样式） | `proxyMenuItem('focus-circle')` | 菜单常在。`isFocusCircleClientEnabled`；仅 v2 开时预览 | 无付费锁 | 无 | `focus-tiger.focus-circle.v1` | `isFocusCircleClientEnabled` · `HomeThreeZoneUI.js` | 跟在 H-55 后，非倾诉关唯一主角 | 低 |
| H-57 | `community` / 社区 | 同上 | 社区 | 常在该组 | 无 | 无 | 无 | 无专项点名 | ⋯ | 低 |
| H-58 | `co-practice-contract` `idle-co-practice-contract` / 阿寅怎么说话 | Preferences · Experience | 子页 | 常在 | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-59 | `reminder` / 提醒 / `reminder.setting_title` | Preferences | 提醒子页 | `reminderAvailable` | 无 | 无 | 提醒设置 | 无专项点名 | ⋯。角落开关清场后不要再露一颗无字钮 | 低 |
| H-60 | `work-end` `idle-work-end` / 收工 | Preferences | 收工子页 | `workEndAvailable` | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-61 | `input-rhythm` `idle-input-rhythm` / 专注节奏 | Preferences · Practice | 子页 | `inputRhythmAvailable` | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-62 | `today-direction` `idle-today-direction` / 今天的方向 | Preferences · Practice | 动作，不是长页 | 常在 | 无 | 无 | 无 | `testId` 已有 | ⋯。左栏「今天」不要吞掉这个入口 | 中 |
| H-63 | `mindflow-nebula` `idle-mindflow-nebula` / 心流星云 | Preferences · Space | 子页 | `mindflowNebulaAvailable` | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-64 | `presence-field` `idle-presence-field` / 在场 | Preferences · Space | 子页 | 常在 | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-65 | `language` / 语言菜单行 / `LANGUAGE_MENU_LABEL` | Preferences · Devices | 与 H-13 同一选择 | `shouldOfferLanguagePicker()` | 无 | 无 | 无 | 普查：已在菜单 | ⋯ 留作逃生；首页顶栏可留带字的地球 | 低 |
| H-66 | `sound` `idle-sound` / 声音菜单行 | Preferences · Devices | 与 H-12 同一张面板 | 常在 | 无 | 无 | 无 | 普查：逃生舱 | ⋯ 留着。顶栏音符仍是主入口 | 低 |
| H-67 | `always-on-top` `idle-always-on-top` / 窗口置顶 | Preferences · Devices | 开关 | 仅桌面壳且 `alwaysOnTopAvailable` | 无 | 无 | 无 | `testId` 已有 | ⋯。网页没有这项 | 低 |
| H-68 | `window-layout` `idle-window-layout` / 窗口布局 | Preferences | 子页 | 仅桌面壳 | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-69 | `global-sit-hotkey` `idle-global-sit-hotkey` / 全局坐下热键 | Preferences | 子页 | 仅桌面壳 | 无 | 无 | 无 | `testId` 已有 | ⋯。空格快速开始仍走现有坐下，不在本轮改热键 | 中 |
| H-70 | `health-shortcut-log` `idle-health-shortcut-log` / 健康快捷记录 | Preferences | 子页 | 常在该组 | 无 | 无 | 健康快捷账 | `testId` 已有 | ⋯ | 低 |
| H-71 | `newsletter` / 通讯 | Preferences · Account | 登记或已登记不可点 | 已登记则改成不可点行 | 无 | 无 | 无 | 无专项点名 | ⋯ | 低 |
| H-72 | `help-center` `idle-help-center` / 帮助中心 | Preferences | 帮助中心 | 常在 | 无 | 无 | 无 | 与 H-15 同一张 | ⋯ | 低 |
| H-73 | `local-backup` / 本机备份 | Preferences | 备份/恢复 | 常在 | 无 | 无 | 备份包，不是首页数字的来源 | 无专项点名 | ⋯。恢复后左栏数字仍只读聚合入口 | 高：备份不能变成第二本账 |
| H-74 | `practice-study` `idle-practice-study` / 练习研究 | Preferences | 子页 | 常在 | 无 | 无 | 无 | `testId` 已有 | ⋯ | 低 |
| H-75 | `ritual-morning` / 清晨仪式 / `ritual.morning.menu` | 仪式组 | 仪式流程 | 常在名单；未购锁上 | `ritual.morning.access` | 仪式进行中首页主按钮要让路 | 仪式自己的进度 | 无专项点名 | ⋯。不放首页主视觉 | 中 |
| H-76 | `ritual-emotional-reset` / 情绪复位仪式 | 仪式组 | 仪式流程 | 同 H-75 | `ritual.emotional-reset.access` | 同 H-75 | 同 H-75 | 无专项点名 | ⋯ | 中 |
| H-77 | `ritual-work-transition` / 收工过渡仪式 | 仪式组 | 仪式流程 | 同 H-75 | `ritual.work-transition.access` | 同 H-75 | 同 H-75 | 无专项点名 | ⋯ | 中 |
| H-78 | `MENU_GROUP_MY_FAVORITES` / My Favorites | **只在 ⋯ / 抽屉列表里**，有收藏才插入一组 | 点进已收藏的那些菜单行 | 有收藏且当前不是只看这一组时出现 | 无 | 无 | `menuFavoritesStore` | `menuFavoritesStore.test.js` | 有收藏时才在主按钮附近出一条；专注或仪式中隐藏。首页现在没有这条 | 中 |
| H-79 | E01 Checkout 付款回跳致谢 | 冷启动，压过其他开场 | 致谢，不是首页格子 | 付款回跳 URL | 无 | 精灵通道最高之一 | `checkoutReturnKind` | 场景 AD | 冷启动队列，不进三区 | 高：顺序不能因布局改 |
| H-80 | E02 吹花欢迎 | 开场精灵 | 自动播放，不是按钮 | 当日首次一类条件 | 无 | 精灵通道 | `focus-tiger.flower-welcome.v1` | 场景 V | 冷启动队列 | 高 |
| H-81 | E03 清晨苏醒 | 开场精灵 | 自动 | 早晨时段 | 无 | 精灵通道，低于吹花 | 本地时钟 | 场景 wellness | 冷启动队列 | 中 |
| H-82 | E04 深夜披毯 / 睡眠 | 开场精灵 | 自动 | 深夜且允许入睡 | 无 | 精灵通道 | 无练习账 | 场景 AD | 冷启动队列。不是一颗「睡觉」按钮 | 高 |
| H-83 | E05 欢迎池（书/点头） | 开场精灵 | 自动 | 日限 | 无 | 精灵通道 | `scene-anim-daily.welcome` | 场景动画 | 冷启动队列 | 中 |
| H-84 | E06 深夜 DORMANT | 开场精灵 | 自动 | 欢迎已用过且深夜 | 无 | 精灵通道 | 无 | 场景 AD | 冷启动队列 | 中 |
| H-85 | E07 默认闭目坐禅 | 开场兜底 | 自动 Idle | 没有更高开场时 | 无 | 精灵通道 | 无 | smoke | 冷启动队列 | 高：新布局不能换成别的开场 |
| H-86 | E08 吹花白玉气泡 | 开场卡片 | 气泡 | 跟吹花同日互斥 | 无 | 冷启动第一幕 defer 队首 | 同 E02 | 场景 V | 冷启动队列，气泡不要改去挡主按钮 | 高 |
| H-87 | E09 Five Moments Compass 首卡 | 开场卡片 | 指南卡 | 见过则不再 | 无 | defer | `focus-tiger.five-moments-compass-seen.v1` | 首卡场景；审计标过 gap | 冷启动队列。问号简介里不要再链它 | 中 |
| H-88 | E10 Wellness 免责首卡 | 开场或问号 | 免责 | 默认不自动弹 | 无 | defer | `?wellnessFirst=1` | wellness 场景 | 冷启动 / 问号。不进三区 | 低 |
| H-89 | E11 摸头发现提示 | 阿寅身上 | 提示可点区域，见 H-26 | 忙或吹花时不出 | 无 | 冷启动；`overlayBusy` | `focus-tiger.idle-yin-tap-hint.v1` | 摸头场景 | 留在阿寅上 | 高 |
| H-90 | E12 应用内提醒横幅 + 鹦鹉 | `#in-app-reminder-banner` | 只有关闭钮 `#in-app-reminder-banner-dismiss`，没有「确认」钮。鹦鹉在横幅出现时播 | 开场占用结束后再放 | 无 | 冷启动互斥 | 提醒时刻 | `InAppReminderBannerUI.js` · `e2e/in-app-reminder.spec.js` | 冷启动之后的横幅，不改顺序 | 低：2026-09-11 的「确认钮」对的是设置里保存，不是这条横幅。设置反馈见 `a9eb666c` |
| H-91 | E13 自动提示气泡 | 各控件旁 | 提示 | 自动优先级；专注和回看时不抢 | 无 | 提示系统 | `OnboardingHintsStore` | `HINTS_WIRING.md` | 跟着被提示的控件走，不新做一层 | 低 |
| H-92 | E14 Purpose / Privacy | 问号路径 | 目的与隐私卡 | 不是默认冷启动 | 无 | 会挡住别的首卡 | 无 | Privacy e2e | 问号 / 帮助，不进三区 | 低 |
| H-93 | E15 目标问答首卡 / `ColdStartGoalCardUI` | 冷启动 defer | 四选一，写入会话选择 | 首次；见过则不再 | 无 | `FIRST_CARD_DEFER_PRIORITY`：吹花欢迎之后、成长指南针与 wellness 首卡之前 | `COLD_START_GOAL_*` 键 | `ColdStartGoalCardUI.js` | 冷启动队列。`data-testid=cold-start-goal-card`；选项 `cold-start-goal-${id}` | 中 |

挥手：**不是首页入口，不新增 H-ID。** 首页可点 chrome 没有挥手钮。`welcomeBack` 停接线（`SHARED_RESOURCES.md`）。`yin-coin-wave-play` 在珍藏面板底栏，属于 H-48 打开之后的点播，不是 Idle 首页。睡眠和吹花见 H-82、H-80，都是自动开场。

## 差异清单

| 哪里 | 文档或口头 | 代码 |
|---|---|---|
| 倾诉是否在首页 | 旧工作区曾写成「条件满足才显示」 | `origin/develop@07f7d95d` #1997：`CONFIDE_USER_MOUNT_ENABLED` 为关。首包默认不挂耳、菜单行、右栏预览；QA 用 `?confide=1` |
| 扇形菜单 | 普查 §5 仍指向 150° 扇面 Brief；旧说法是围着 ⋯ 的圆标 | 2026-11-17 的首页锁已改成右侧文字名单。按钮 id 仍叫 `ft-wide-more-radial`，避免旧脚本找不到。现在不是扇形 |
| 左球 | `idleChromeOrchestration.js` 注释写 Breath 是首页左球，并且不进菜单 | 宽屏/窄屏左球是快速开始（H-06）。微仪式入口在清场时被藏（H-34） |
| 第三颗球 | 口头「Honesty 补登」或「Five Moments」 | 同一颗钮：id 和图片像补登，无障碍文案和点击都是一天时刻（H-08）。真正的补登是菜单行 H-42 |
| 地球 | 口头「右下地球/地图」 | `#language-preference-fab` 打开语言面板（H-13）。没有地图入口 |
| 付费卡张数 | 口头三张 | Support 模态四张（H-11；#2634 起加购第五卡已下架）。普查 2026-09-15：付费卡不进菜单 |
| 三区 | 示意图像还没做 | `HomeThreeZoneUI` 已在宽屏空闲时把热力图标成左区、右边四行预览。不好看的是层次，不是「还没有三区」 |
| 收藏条 | 计划里写首页快捷条 | 代码里只有菜单内一组（H-78），首页没有条 |
| 上次练习 | 主按钮要用上次预设 | `growthState` 只有上次练习的日期，没有「上次选了哪一种练习」的字段。H-05 固定点坐下 |
| 底部四页 | 示意图 Home / Practice / Journey / Yin | 代码里没有这四个底栏页。窄屏是抓手，宽屏是 ⋯ |
| 左栏四个数字 | 新示意图要 Today / Total / 天数 / Growth | 现网首页是 HUD + 一周小点 + **一行**成长。旧锁写明不要在首页堆天数和累计小时 |
| 普查「五图标」 | §5 标题仍是宽屏五图标 | 现网首页主操作已是问候 + Begin Practice + 三球，另加右栏。五枚径向图标不再是第一眼 |

核对方式：上面每一行都能在本文件「总表」的 ID 对上读过的函数或节点。没有用口头计划填「代码里一定有」。

## 抽查记录（T0-1b-2）

人工对照 `origin/develop@07f7d95d` 源码，确认「点了去哪」和「可见条件」。

| ID | 核对 | 结论 |
|---|---|---|
| H-03 | `WeeklyPracticeHeatmap.js` `_build`：`.growth-journey-home-line` 点击 `_onOpenJourney` | 一致 |
| H-05 | `WideIdleMoreMenu._proxyHome('sit')` 去点 `#btn-focus`；隐藏条件与坐下球同步 | 一致 |
| H-08 | `_proxyHome('honesty')` 调用 `onFiveMoments`，不是 `onHonesty` | 一致（名字容易看错，行为对） |
| H-09 | `_sync`：叠层 suppress 时 `showMore` 仍可走逃生；不读 overlay 仲裁来决定渲染 | 一致 |
| H-11 | `SupportYinModalUI.js` `#yin-support-fab` | 一致 |
| H-13 | `LanguagePreferenceUI.js` `#language-preference-fab` 打开语言面板 | 一致 |
| H-26 | `IdleYinTapAnchorUI` `idle-yin-tap-hit` → `onTap` | 一致 |
| H-31 | `#btn-focus` 在 `#session-start-dock`；空闲由 H-05/H-07 代点 | 一致 |
| H-37 | `buildEmailJourneyAccountMenuRow` 列表顶行；商店渠道隐藏 | 一致 |
| H-78 | `menuFavoritesStore.js` 只插入菜单组，首页无条 | 一致 |

另核对倾诉三件：H-14 / H-21 / H-43 在 #1997 后默认不挂，H-21 `_syncConfideRow` 用 `shouldShowConfideEarChrome`，闸关则 `hidden`。一致。

## 已关闭的待确认（T0-1b-3）

| 项 | 结论 |
|---|---|
| H-12 | 角落钮空闲故意只出受阻提示；`setSessionActive` 由专注开始/结束调用。空闲打开曲目单走菜单 Sound。不是漏修 |
| H-33 | 陪伴方式键 ≠ 上次练习种类。见开放项字段草案 |
| H-34 | 点击打开一分钟呼吸时长选择，不是快速开始。产品面不再挂出该钮 |
| H-90 | 横幅只有关闭，没有确认。审计里的确认钮是提醒设置保存 |
| H-93 | `ColdStartGoalCardUI`，`data-testid=cold-start-goal-card` |
| 挥手 | 不是首页入口，不新增编号 |

本表待确认清单：**空**。需要产品负责人拍板的三项（窗口、陪伴行、补登）不在本表，写在开放项。

## 风险汇总（高）

| ID | 为什么高 |
|---|---|
| H-03 | 成长圆点只能读计入分钟的高水位，不能改成另一本账或会倒退的进度 |
| H-05 H-31 | 主按钮今天就是坐下。改成「上次练习」会碰到到达仪式和空格快速开始 |
| H-08 H-42 | 同一颗看起来像补登的钮，点开的不是补登 |
| H-09 H-10 | ⋯ 和窄屏抓手是逃生舱，布局不能把它们交给叠层仲裁 |
| H-11 | 付款按钮和四张卡是受保护路径 |
| H-26 H-79–H-86 H-89 | 精灵通道和冷启动顺序；新格子不能盖住阿寅，也不能插队 |
| H-73 | 备份恢复之后，左边数字仍只能读聚合入口 |

## 统计

- 入口总数：**93**（H-01–H-93）。H-52 算一条家族（十二枚印规则相同）。H-28 是没有点击的铺色，仍计入，避免漏掉节日层。
- 建议新位置粗计：
  - 中央（主按钮、问候、阿寅上的摸头、主按钮下的小球）：H-04 H-05 H-06 H-07 H-08 H-26 H-29 H-31 H-32 → 9
  - 左栏：H-01 H-02 H-03 的数字身份，外加底部条共用 H-03 → 左栏 3（H-03 同时是底部条）
  - 右栏预览：H-14 H-20–H-25 H-41 H-43 H-46 H-55 H-56 → 以右栏为第一眼的约 12；多数菜单行点进去才是完整页
  - 顶栏：H-09 H-11 H-12 H-13 H-27 → 5
  - ⋯ / 抽屉（含窄屏抓手、偏好、仪式、低频）：其余菜单行与 H-10 H-15–H-19 H-35–H-40 H-42 H-44 H-45 H-47–H-54 H-57–H-78
  - 冷启动队列、不进三区：H-79–H-93
  - 明确不放首页：H-30
- 付费或解锁才出现的，门槛列已写，不另造一张隐藏表。

## 本轮发现、但不修

1. H-08 的图片和 id 像补登，点击是一天时刻。用户会觉得图标没有意义。修它属于 Phase 1 的贴标签，不在本轮改代码。
2. 注释仍写左球是 Breath，按钮已是快速开始。
3. 普查 §5 仍像扇形还在。现网第一眼已是侧边名单。
4. 没有「上次练习种类」的存储。草案见开放项；本轮不实现。
5. H-34 一分钟呼吸在产品面不再挂出，菜单也没有 breath 行。若白名单要记住它，「换一种」必须能调处理函数。本轮不修。

## M4 右栏五入口（`homeLayoutV2` · 2026-12-12）

- 五张卡整张可点，走 `activateHomeLayoutV2RightEntry` → 菜单同源 handler，打开各功能原面板（不是只开 Practice/Records 组列表）。
- 卡片右上 **⋯ 本刀不渲染**（推迟到自定义「换一种」）。
- Thought Drop：首页 v2 右栏五卡之一，**不**标 `hidden`；Web `?product=1` 默认可见可点并打开 Thought Drop 面板。菜单行与倾听耳仍跟 `isConfideUserVisible`（Web 默认不挂；`?confide=1` 仅.harness 耳）。
- Guided meditation / Sit with a question：菜单闸关时不显示对应卡，不在迁移刀造功能。
## M5 收尾清点（2026-12-14）

- **结论**：见 [`audit/home-layout-m5-closeout-report.md`](./audit/home-layout-m5-closeout-report.md)；自动化：`e2e/home-layout-m5-closeout.spec.js`（右栏 Thought Drop 默认 `?product=1` 须可见可点；`?confide=1` 额外验倾听耳）。

