# T161-K2 · 全站普及半透明和纸质感＋木质障子边框＋昼夜自适应

- **Branch**: `feat/t161-k2-sitewide-washi-wood-unification`
- **Base**: `0ea39284ce8bf89c486021d56b3160fc4202752a`
- **Date**: 2026-12-30
- **Status**: 实现完成，待人工验收（不标已验）

## 摘要

承接 T161-K1（#2958）抽出的共享 `washi-wood-theme.css` 令牌，用一份纯 CSS 覆层 `washi-wood-sitewide.css` 把半透明和纸纤维底面、纤细原木边框、柔和障子分隔线、轻盈悬浮阴影与白天/夜晚自适应铺到全站二级功能面板、弹窗抽屉、下拉菜单、偏好设置与提示卡。只改绘制属性（背景、边框、阴影、文字色），不碰 display / opacity / visibility / pointer-events / overflow / position / z-index，弹窗开关、滚动与层级保持原样。

多数面板根节点由 `createGlassCard()` / `glassPanelSurfaceDecls()` 写入内联玻璃底色，因此覆层对底面声明使用 `!important` 以覆盖内联样式。夜晚跟随 T157 的 `#ft-zen-space-backdrop[data-night-backdrop='true']` 自动换成暖烛光宣纸。

## 覆盖面板清单

| 类别 | 面板 | 选择器 |
| --- | --- | --- |
| 顶栏下拉 / 弹出卡 | Help 帮助中心 | `#help-center` |
| 顶栏下拉 / 弹出卡 | Account Hub 账号中心 | `#email-journey-restore-panel` |
| 顶栏下拉 / 弹出卡 | Support Yin / Membership / Tip | `#yin-support-modal`, `#yin-membership-card`, `#yin-tip-jar-card` |
| 顶栏下拉 / 弹出卡 | 通知中心 | `#in-app-notification-center-panel` |
| 顶栏下拉 / 弹出卡 | App purpose / Wellness / Privacy | `#onboarding-app-purpose`, `#onboarding-wellness-detail`, `#onboarding-privacy-sheet` |
| 顶栏下拉 / 弹出卡 | Sound 声景面板 | `.ambient-soundscape__panel` |
| 顶栏下拉 / 弹出卡 | More / Favorites / Preferences 菜单 | `.ft-wide-more__menu` |
| 顶栏下拉 / 弹出卡 | Language 选择器 | `#language-preference-panel` |
| 五大核心练习 | Sit with Yin（五步静坐卡 / Arrival 字幕 / 时长选择 / 开始坞） | `#simple-sit-overlay .simple-sit-card`, `.arrival-practice__subtitle`, `#focus-duration-picker`, `#session-start-dock .session-start-dock__panel` |
| 五大核心练习 | Thought Drop 与记忆列表 | `#confide-to-yin-card`, `#yin-personal-memory` |
| 五大核心练习 | Guided Meditation | `#guided-meditation` |
| 五大核心练习 | My Personal Rituals 与播放 | `#custom-rituals-library-panel`, `#custom-ritual-playback` |
| 五大核心练习 | Ground Exercise / Recover Reset | `#ground-exercise-choice`, `.recover-reset-practice__panel` |
| 左栏展开页 | Where you are / Journey log | `#growth-journey-detail`, `#journey-log` |
| 左栏展开页 | Five Moments / Presence / Practice marks | `#five-moments-compass`, `#presence-signals-panel`, `#practice-marks-panel` |
| 左栏展开页 | A Quiet Reflection 收集与阶段回顾 | `.reflection-collection-panel__panel`, `.reflection-periodic-lookback__panel` |
| 左栏展开页 | The Quiet Circle / My Circle / 欢迎与纪念层 | `#focus-circle-panel`, `#quiet-together-panel`, `.qc-shared-layer .qc-panel` |
| 左栏展开页 | Keepsakes / Yin Coin | `#yin-coin-panel` |
| 左栏展开页 | Quiet Wisdom 卡片与收藏 | `.quiet-wisdom__panel`, `.qwc-collection .qwc-panel` |
| 左栏展开页 | Growth Portfolio 预览 | `.growth-portfolio__panel` |
| 左栏展开页 | Clarity Moments 周回顾 / 内在能力时间线 / 月度回顾 | `.ft-clarity-weekly-card`, `.ft-inner-capability-timeline-card`, `.inner-mirror-monthly__panel` |
| 左栏展开页 | 完成明信片 | `#ft-quiet-room-postcard-sheet .ft-postcard-sheet__card` |
| 偏好设置 | Backup & restore | `#local-practice-data-panel` |
| 偏好设置 | 提醒 / 收工 / 各类偏好面板 | `#reminder-preference-panel`, `#work-end-preference-panel`, `#always-on-top-preference-panel`, `#global-sit-hotkey-preference-panel`, `#window-layout-preference-panel`, `#tray-today-sat-preference-panel`, `#three-breaths-hotkey-preference-panel`, `#system-tts-preference-panel`, `#login-item-preference-panel`, `#health-shortcut-log-preference-panel`, `#input-rhythm-preference-panel`, `#desk-start-preference`, `[class$="-pref__panel"]` |
| 偏好设置 | Apple Focus / Apple Widget / Menu bar / Quiet Wisdom 壁纸 | `.apple-focus-companion-preference`, `#apple-widget-card`, `.apple-widget-card`, `#mac-menubar-settings-card`, `.mac-menubar-settings-card`, `#quiet-wisdom-wallpaper-card`, `.qww-card` |
| 偏好设置 | 共修契约 / 练习研究同意 | `#co-practice-contract-panel`, `#practice-study-consent-panel` |
| 其它弹窗 | 每日一句 / 沉思提问 / 芥子印 / 练习印记 / 共修赠图 | `#daily-zen-quote-card`, `#contemplative-inquiry-card`, `#mustard-seed-seal-card`, `#practice-imprint-card`, `#co-practice-gift-art-card` |
| 其它弹窗 | 壁纸 / 艺术收藏 / Sanctuary / Newsletter / Daily noticing / Zen cinema / Why Samatia / 今日方向 / Focus awareness | `#digital-wallpapers-card`, `#art-collection-panel`, `#yin-sanctuary-card`, `#newsletter-capture-card`, `#daily-noticing-card`, `#zen-cinema-card`, `#why-samatia-deck-card`, `#cold-start-goal-card`, `#focus-awareness-card` |
| 提示卡 | Quiet Moments 轻提醒 / 觉察确认 / 语音撤销 / 软更新 / 茶歇提示 / 今日方向更新横幅 / 通知盒（错误与成功语义色保留） | `.quiet-moments-and-focus-toast`, `#mindful-acknowledge-toast`, `#voice-command-undo-toast`, `#ft-soft-update-prompt`, `#contextual-tea-tip-bubble`, `#today-direction-options-banner`, `.samatia-notice-box:not(.samatia-notice-error):not(.samatia-notice-success)` |

遮罩层（如 `.reflection-collection-panel` 根、`#simple-sit-overlay` 根、`#growth-portfolio-preview` 根）本身是暗色调暗层，刻意不纳入，只统一其内部卡片。

## 夜晚左栏小次按钮

夜晚模式下首页左栏 `Goals & notes →`、`Open circle`、`Sit Together`、`5 / 10 / 20 min` 及静思小胶囊，底色改为 `rgba(240, 229, 210, 0.46)`，配柔和暖木细边与 `#2c1f14` 墨字，悬停 `0.60`，选中时长 `rgba(226, 206, 172, 0.62)`，与夜间和纸面板融为一体。白天不变。底部主按钮仍为暖赭金渐变。

## 改动文件

- 新增 `focus-tiger/src/styles/washi-wood-sitewide.css`
- 修改 `focus-tiger/src/styles/washi-wood-theme.css`（仅在文件头后加一行 `@import`）
- 新增 `focus-tiger/src/ui/sitewideWashiWoodUnification.test.js`
- 新增 `focus-tiger/docs/issue-entries/feat-t161-k2-sitewide-washi-wood-unification.md`

未改 `main.js`、冻结主 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`、`OnboardingHintsUI.js`。

## 验证

- 1440×900 `/?product=1` Chromium（当前为傍晚夜间背景）：Account Hub、Preferences、Thought Drop、夜晚首页左栏四张实拍，面板均为暖烛光和纸 + 细木边，文字清晰，无裁切、重叠或横向溢出。
- 双 Node 定向单测与仓库门禁见交付回报。
