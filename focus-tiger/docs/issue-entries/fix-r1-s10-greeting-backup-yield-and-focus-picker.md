---
ledger: R1-S10 实测缺陷收尾（备份提示吃掉首页问候横幅 / Why Samatia 封面英文宣言 / 左栏 Your Focus 五阶段小框下沿不可见）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# R1-S10 实测缺陷收尾包：备份提示让位后补排问候横幅、Your Focus 五阶段小框展开滚入可见

不改 [ISSUE_LEDGER.md](../ISSUE_LEDGER.md) 与 TEST_TRACKER.md 已有行。本支基于 origin/develop c8c4661f2，分支 fix/r1-s10-greeting-backup-yield-and-focus-picker，纯 Node 打包，不 push、不开 PR。与 /workspace/next-batch-bundles/ 现有 51 个 bundle 改动文件交集为 0。

## 逐项

1. **R1-S10a P2 · 回访 / 久别问候横幅被备份提示 email-journey-sit-complete-prompt 吃掉（已修）**
   - 根因：InAppReminderBannerUI.js 的 show() 在备份提示覆盖顶部条时会静默收回横幅且不写 shown，但只为季节语登记了等待补排（_seasonalWhisperHold）；备份提示没有对应的补排。另一条路径是问候已显示后备份提示挂载并调用 banner.hide({ silent: true })，同样直接丢失。备份提示关闭时虽会触发 __inAppReminder.sync()，但若问候此前已写入 shown 标记，sync 判定不再 eligible，问候不会回来。
   - 修复（仅改 InAppReminderBannerUI.js）：新增备份提示等待补排。被备份提示覆盖而收回、或备份提示在场时横幅被隐藏，都记下欠着的 messageKey 并 250ms 轮询；提示关闭或让位（root 移除）后幂等补排一次。问候若已写 shown 标记且为本横幅所写，则释放该标记，避免关闭后的 sync 立刻再次隐藏。提示在场期间反复 sync 隐藏不会重复登记；提示已不在场时的外部 hide（用户关闭 / 忙碌）会取消等待；dispose 清掉定时器。
   - 定向单测：src/ui/emailPromptGreetingBannerHold.test.js（提示已在场时让位、关闭后补排一次且不重复播报、提示盖住已显示问候后补排并释放标记、提示让位移除、外部 hide 取消、无欠账不凭空弹出、dispose 清理、无提示正常显示）。

2. **R1-S10a JA 文案「漏译」（跳过，非缺陷）**
   - Why Samatia 封面标题 What Makes Us Human Is Still Within Us. 位于 src/locales/slices/brand-human-within-tagline.json，文件未被现有 bundle 占用。
   - 但 docs/task-briefs/task-brand-human-within-tagline.md 明确拍板：en / zh / ja 统一只显示英文原句，不加翻译；src/locales/jaCopyGuards.js 也把 BRAND_HUMAN_WITHIN_TAGLINE 列入「各语言保持英文」白名单。因此保持现状，不补日文译文。

3. **R1-S10b P3 · 1280×800 左栏 Your Focus 五阶段小框展开时 Steady / Integrated 不可见（已修）**
   - 根因：homeLayoutV2YourFocusPicker.js 打开小框时只切换 is-open，没有把展开后的小框滚入左栏 .ft-home-v2-where-detail-scroll 视口。
   - 修复：打开时在下一帧调用 revealYourFocusPicker，对小框 scrollIntoView({ block: 'nearest', behavior: 'smooth' })；prefers-reduced-motion 时用 auto；无 scrollIntoView 的测试 DOM 直接跳过，异常时退回 scrollIntoView(false)。关闭不滚动。未改已被占用的 homeLayoutV2LeftLive.js。
   - 定向单测：src/ui/yourFocusPickerRevealOnOpen.test.js。

## 验证记录

- 定向单测：新增 2 个文件 + seasonalWhisperWelcomeBannerHold、returnAfterGapResyncOnOverlayDismiss、homeYinGreetingColdStartHold、homeYinGreetingSpeech、fix-home-greeting-hide-tap-hint、homeLayoutV2YourFocusPicker、emailJourneySitCompletePromptYieldHonestyBridge、EmailJourneySitCompletePromptUI、InAppReminderBannerController、returnAfterGapWelcome 相关测试全部通过。
- npm run check:bundle-prepush：8/8 通过。
- 未跑浏览器 E2E，不标已验，不替 Armstrong 拍板。
