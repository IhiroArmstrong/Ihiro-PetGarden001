---
ledger: T131 飞行模式轻语彩蛋 + 朱印静室 PNG 明信片
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/t131-offline-whisper-and-quiet-room-postcard · T131 飞行模式轻语彩蛋 + 朱印静室 PNG 明信片

分支 `feat/t131-offline-whisper-and-quiet-room-postcard`，基线 `origin/develop` `22ebfd5dd`。Armstrong 2026-12-28 拍板范围。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 实现

### 飞行模式轻语彩蛋
- 新增 `src/core/offlineWhisperEasterEgg.js`：通过 `systemTtsBridge.subscribeSystemTtsLifecycle` 被动观察渲染进程语音生命周期（本机神经语音与 Local AI / Confide 回复都经 `speakSystemTts` 派发），不包装、不替换 speak/stop。
- 触发条件：`navigator.onLine === false`，且本会话首次有语音开始播放。
- 不打断：只在触发行以 `done` 自然结束后等待约 600ms，并确认当前没有其他语音在播，才轻语一次。被停止 / 被新语音顶替 / 出错时保留待播状态，等下一条自然结束的语音再说。
- 文案：EN `No signal needed here.` / JA `圏外でも、ここは開いています。` / ZH `无需连网，这里始终安静开着。`
- ZH 沿用 Yin 场景语音「中文只显示文字」的既有策略：ZH 下静默消耗彩蛋，不用英文嗓音读中文。
- 去重只用模块内存态，提供 `resetOfflineWhisperEasterEggForTests()`，不新增 localStorage 键。
- 接线：`src/core/yinSceneLineSpeech.js` 模块加载时幂等安装观察器（该模块由 main.js 引入，因此无需改 main.js）。
- `src/core/audioConsumerRegistry.js` 语音消费者清单补一行 `offline-whisper-easter-egg-tts`（清单测试要求所有调用 `speakSystemTts` 的文件登记）。

### 朱印静室 PNG 明信片
- 新增 `src/ui/quietRoomPostcardExport.js`：1600×1000 横版 PNG。读取 T125 昼夜状态（`data-circadian-period` / `data-follow-daylight`，离屏时读存储偏好 + 本地时钟）与当前房景（屏幕上已加载的背景图 → 预设图 → 自定义背景 blob），图片不可用时回退为程序绘制的昼夜静室。关闭「随昼夜流转」时使用无时段色调的中性配色。
- 画面只有静室场景 + 右下角一枚小号朱印 `samatia`（`#B83B2A`）。无水印、无分数、无打卡天数 / 分钟、无营销口号 / 网址。
- 导出 `resolveQuietRoomPostcardState` / `renderQuietRoomPostcardCanvas` / `buildQuietRoomPostcardCanvas` / `buildQuietRoomPostcardDataUrl` / `downloadQuietRoomPostcardPng`（`exportQuietRoomPostcardPng` 同名别名），下载复用 `dailyZenQuote.downloadCanvasPng`，失败时返回 `ok: false` 不抛错。
- `src/ui/customRitualSharePreviewUI.js` 操作行新增「保存静室明信片 / Save quiet room postcard / 静室ポストカードを保存」按钮，保存成功或失败在既有状态行给出轻提示，不影响分享预览原有流程。
- 文案放在新切片 `src/locales/slices/t131-offline-whisper-postcard.json`。

## 未改动

`localStateKeys.js`、`localBackupStorageRegistry.js`、`main.js`、`ConfideToYinUI.js`、`FocusCoinsPanelUI.js`、`coldStartSixtySecondStarter*`、`desktop/systemTts/*`、Focus Circle 文件、`marketing-site/*`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 本地验证

见交付回报（双 Node 定向单测、仓库门禁、bundle:pack、隔离 bundle:verify）。未做浏览器模拟点击；明信片按钮与离线轻语仍待人工 / 模拟验收。
