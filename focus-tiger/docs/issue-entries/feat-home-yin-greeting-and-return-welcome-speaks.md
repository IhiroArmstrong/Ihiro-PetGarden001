---
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/home-yin-greeting-and-return-welcome-speaks · 首页 Yin 问候与久别回归欢迎语让小老虎开口

基线：`origin/develop` `7ea04f641`。PO Armstrong 2026-12-21 11:06。未 push、未开 PR、未合，不标已验。

## 通道核对

四档首页 Yin 问候（first_visit / returning_today_unpracticed / practiced_today / return_after_gap）都走 `InAppReminderBannerUI` 同一个横幅，且都使用同一个消息键 `RETURN_AFTER_GAP_WELCOME`（`returnAfterGapWelcome.js` 在渲染前把所选档位文案写到该键）。第 4 档 `return_after_gap` 就是久别回归欢迎语「Welcome back. Nothing here kept score while you were away.」。因此首页问候与久别欢迎是同一条展示通道，只挂一个朗读点，每段可见期间同一句只念一次。已停掉的 welcomeBack 挥手动画未恢复。

## 改动

- `focus-tiger/src/core/yinRequiredLineSpeech.js`：新建。与冷启动品牌语同一约定：仅 Electron 桌面壳且存在 systemTts 桥时经 `speakSystemTts` 朗读屏幕上的句子，按当前界面语言映射 locale；不回退 Web Speech；不读 Voice announcements 开关；`stop()` 只停本控制器发起的朗读。
- `focus-tiger/src/ui/InAppReminderBannerUI.js`：横幅真正显示后（rAF 内、未被覆盖隐藏）若消息键为 `RETURN_AFTER_GAP_WELCOME` 则朗读横幅文字；重复 sync 不重念；`hide()` / `dispose()` 停止；显示中切换语言时念新文字一次。其他提醒横幅不朗读。
- `focus-tiger/src/ui/homeYinGreetingSpeech.test.js`：定向单测。

## 说明

- `audioConsumerRegistry.js` 未加行：新模块通过模块命名空间调用桥的单一分发函数，避免与品牌语刀对该登记文件的改动冲突。建议后续统一补登记行。
- 横幅自身是顶部小条，带 blur(8px)，只模糊横幅背后的顶部区域，不覆盖小老虎；未改。
- 未改 `main.js`、账本与追踪表。
