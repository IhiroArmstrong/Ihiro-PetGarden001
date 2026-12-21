---
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/home-yin-greeting-and-return-welcome-speaks · 首次冷启动时首页问候等冷启动卡片关掉后再显示并朗读

叠在 `8eed98201` 之上。Armstrong 要求首页问候和久别欢迎都让小老虎开口；此前首次冷启动时问候横幅只显示约 0.3 秒就被 Why Samatia 封面 / Five moments 首卡盖住隐藏，且已记为展示过，之后不再出现。未 push、未开 PR、未合，不标已验。

## 改动

- `focus-tiger/src/core/homeYinGreetingColdStartHold.js`：新建，只读判断。冷启动首卡（`#why-samatia-deck-card`、`#five-moments-compass`、`#cold-start-goal-card`，以及吹花欢迎气泡）在屏上，或冷启动目标卡 / Five moments 尚未看过（仍会在本次打开时出现）时，问候需要等待。
- `focus-tiger/src/ui/InAppReminderBannerUI.js`：
  - `show()` 收到问候键且需要等待时，不显示、不朗读、不记「已展示」，开始 250ms 轮询。
  - 问候已显示后被冷启动首卡盖住而 `hide()`，或同一帧发现首卡：撤回显示，若本次写入的「已展示」标记仍是当前值则删除，停止本句朗读，转入轮询。
  - 轮询：首卡在屏上继续等；首卡都不在屏但仍有未看过的首卡时，最多等 8 秒（防止某张卡始终不出现导致问候一直不显示）；条件满足后自行 `show()` 问候，此时显示、记录并朗读整句。
  - 其他提醒横幅不受影响；已看过冷启动卡片的用户行为不变。
- `focus-tiger/src/ui/homeYinGreetingColdStartHold.test.js`：定向单测 5 条。

品牌语只在封面期间朗读，问候等封面和小册 / 首卡关掉后才出现，不会同时说。首页问候与久别欢迎仍是同一横幅同一消息键，只念一次。未改 `main.js`、`yinRequiredLineSpeech.js`、welcomeBack、口型防抖、账本与追踪表。
