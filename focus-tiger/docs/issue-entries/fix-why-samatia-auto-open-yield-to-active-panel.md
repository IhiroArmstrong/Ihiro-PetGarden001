---
ledger: Why Samatia 首启延迟自动弹出盖住 / 关掉用户刚打开的面板
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/why-samatia-auto-open-yield-to-active-panel · 首启 Why Samatia 延迟自动弹出时避让用户已打开的面板 / 设置菜单

基线：origin/develop 16e75567f。分支 fix/why-samatia-auto-open-yield-to-active-panel。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。

## 现象

P2 批次 F / D 模拟点击：新用户首次进入 /?product=1，欢迎序列结束后 Why Samatia 封面延迟几秒自动弹出；若用户此时已打开 Backup & restore（设置面板内嵌页）、My Practices 等，面板会被盖住，关闭按钮点不到（批次 F 05-local-practice-data.png 截到的是 Why Samatia 封面）。

## 根因

- main.js scheduleFirstCardOffers() → maybeOfferColdStartGoalCard()：先过 canAttemptFirstCard(COLD_START_GOAL, snapshot)，通过后执行 closeGrowthOverlayCards({ except: 'why-samatia-deck' }) 再 whySamatiaDeckUI.open()。
- WhySamatiaDeckUI 自身已有「竞争面板让位」观察器（hasVisibleWhySamatiaCompetingPanel，含 [aria-modal="true"]），但它在 open() 时才检查；而前面的 closeGrowthOverlayCards() 已经把用户打开的玻璃卡 / 设置内嵌面板关掉了，所以让位永远看不到它们。
- 首卡仲裁 collectFirstCardBlockers 在 214c3673e（TD-03 Cluster D）只补了 art collection、collections、journey、help center、support 等一批快照字段；Backup & restore（__localPracticeDataPanel）、邮箱登录/恢复（__emailJourneyRestorePanel）、co-practice contract、Focus Circle、Quiet together、Practice Study、Yin memory、Practice marks、Practice imprint、通知中心、环境声面板，以及 Preferences / ⋯ 菜单和窄屏选项抽屉本身都不在快照里，所以仲裁放行 → 关面板 → 封面弹出。
- 被拦时 scheduleFirstCardOffers 每 4000ms 重试，因此只要让仲裁拦住，就是「推迟」而非「取消」。

## 改动

| 文件 | 改动 |
|---|---|
| focus-tiger/src/core/firstCardActiveSurfaceYield.js | 新增纯函数 collectActiveUserSurfaces(probes) 与线上探针 isAnyActiveUserSurfaceOpen()：读取上述未入快照面板的 isOpen() / isPanelOpen()、通知中心 ref、body 类 ft-wide-more-open / ft-pref-sheet-embed、窄屏 .ft-narrow-idle-shell.is-sheet-open。探针抛错按关闭处理。 |
| focus-tiger/src/core/overlaySlotArbitration.js | buildOverlaySnapshot() 增加 activeUserSurfaceOpen（调用方可显式传 true/false，否则线上探测）；canAttemptFirstCard() 在该值为 true 时返回 false。首启 Why Samatia、Five Moments、wellness 三张延迟首卡共用此闸，因此都会避让；手动 ? → Why Samatia 不走首卡闸，不受影响。main.js 未改（行数 7654，B1 上限 7655）。 |
| focus-tiger/src/core/firstCardActiveSurfaceYield.test.js | 新增 9 条定向单测。 |
| focus-tiger/docs/issue-entries/fix-why-samatia-auto-open-yield-to-active-panel.md | 本旁路记录。 |

## 闸门

- node --test src/core/firstCardActiveSurfaceYield.test.js → 9/9。
- 相关既有单测（overlaySlotArbitration、td03ClusterD、whySamatiaDeckColdStartWire、whySamatiaDeckCoverPage、whySamatiaDeckYieldOpenPanels、WhySamatiaDeckUI、coldStartGoalGate、coldStartBrandLineSpeech 等）→ 218/218；ColdStartGoalCardUI、homeYinGreetingColdStartHold、onboardingPurposeWhySamatia、whySamatiaDeckActions、whySamatiaDeckColdStartHandlers → 26/26。
- docs:check OK；audit:b1-architecture-gate OK。
- 未跑浏览器模拟点击；模拟测试 ≠ 人工已验。
