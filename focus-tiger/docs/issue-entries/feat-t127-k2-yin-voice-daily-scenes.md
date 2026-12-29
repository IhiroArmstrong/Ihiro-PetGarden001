---
ledger: T127-K2 阿寅嘴型同步开口说话 · 日常轻惊喜三场景（Relates to #631）
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/t127-k2-yin-voice-daily-scenes

状态：**跟进中**（未标已验；定向单测与仓库门禁通过，真实开口与嘴型留到 macOS Electron 真机验收）。基线 `origin/develop` `22ebfd5dd`（K1 #2762 已合入）。`Relates to #631`。

## 改动摘要

1. **复用 K1 朗读助手**：新增纯逻辑 `focus-tiger/src/core/yinDailySceneSpeech.js`，内部只用 K1 的 `createYinSceneLineSpeech`，不另起 TTS 管线；开关「Yin speaks with you」、EN/JA 开口、ZH 只显示文字、非桌面静默、只停自有语句都沿用 K1。
2. **薄接线** `focus-tiger/src/ui/yinDailySceneVoiceWiring.js`，由既有 `coldStartSixtySecondStarterBootstrap.js` 启动（`index.html`、`main.js` 不改）：
   - **60 秒起手式**：`coldStartSixtySecondStarter.js` 在开始 1 分钟呼吸前打一个内存标记；呼吸开始时若标记存在，说一句欢迎陪坐短句，不叠加呼吸带入。
   - **每日静语卡**：卡片操作区加「听阿寅读 / Listen to Yin」切换按钮，点了才读屏幕上的句子；再点停止；关闭卡片即停；打开卡片从不自动朗读。
   - **呼吸微仪式**：包装 `MicroRitualUI.prototype.startBreath`，开始时轻声带入吸气，第二拍（一个相位 2.5 秒后）带入呼气，之后安静；离开、隐藏、完成、销毁时停止并取消第二拍。`maybeSpeakBreathPhaseCue` 未改，仍停用。
   - **新藏品**：包装 `window.__practiceImprintCard.open`（仅 `mode: 'auto'` 的新印记揭示）与 `window.__focusCoins.redeem`（`collection.*` 兑换成功），说一两句短话；按对象 id 在内存里去重，每个藏品每次启动只说一次。未改 `FocusCoinsPanelUI.js`。关闭印记卡或收藏面板即停。
   - **月度回顾**：观察 `inner-mirror-monthly-panel` 的可见状态，每次展开只说一次；收起或关闭 Thought Drop 即停。未改 `ConfideToYinUI.js` 与 `innerMirrorMonthlyReviewUI.js`。
3. **归来迎候**：只核对。首页问候与久别归来欢迎仍由 `InAppReminderBannerUI.js` 的 `createYinRequiredLineSpeech` 每条展示只说一次；K2 不引用该模块，也不新增第二次朗读。
4. **护栏**：深度专注中（`.ft-hud[data-focusing="1"]`）静语卡、藏品、月度回顾不出声；起手式欢迎与呼吸带入是该练习自身的开场，不受此限。别的语句（如 Confide 回复）正在朗读时，K2 不抢话。切换语言时停止当前 K2 朗读。停止经 K1 助手调用桥接 stop，嘴型随桥接生命周期闭合。
5. **文案**：新增切片 `focus-tiger/src/locales/slices/t127-k2-yin-voice-daily-scenes.json`（EN/ZH/JA），直接 import，不改 `localeSliceModules.js` 与三语总账。英文不含宗教词。
6. **单测**：新增 `focus-tiger/src/core/yinDailySceneSpeech.test.js`。

## 零冲突边界确认

- 未触碰 `ConfideToYinUI.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`FocusCoinsPanelUI.js`、`main.js`、Focus Circle 文件、`ISSUE_LEDGER.md`、`en.json`/`zh.json`/`ja.json`、`localeSliceModules.js`、`cloud/`、`marketing-site/`、`desktop/systemTts/*`、`yinLipSync*`。
- 未新增存储键；去重与起手式标记都是内存态。
