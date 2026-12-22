# test/audio-chimes-and-tts-edge-guard — 音频 / 铃声 / 语音播报模块边界审计与补测

- 基线：`origin/develop` `205b6b402185de4bc7904bd6f462a64d5b3ac591`
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，待推 bundle；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、任何 locale 文件、任何既有测试文件。
- 零冲突：避开 `/workspace/next-batch-bundles/` 全部待推 bundle 及 Wave A tar 内 7 个 bundle 已占用文件（含 `src/audio/AmbientSoundscapeController.js`、`src/ui/SystemTtsPreferenceUI.js`、`desktop/systemTts/ttsProvider.js`、`src/ui/InAppReminderBannerUI.js` 等）。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/audio/sessionCuePreference.js` | 稳健。`normalizeCueVolume` 对 NaN/Infinity/非数字回默认 0.25，越界钳到 0–1；interval 只接受 3min/5min；损坏 JSON、storage 缺失或抛 SecurityError 回默认；写入 quota 失败不抛且本次会话内保留刚写入值。无 bug。 |
| `src/audio/sessionIntervalScheduler.js` | 稳健。非法 interval → disabled；NaN elapsed/lastFiredCount 不抛；末尾 30s 内 skip 并推进计数。无 bug。 |
| `src/audio/SessionCueController.js` | 基本稳健。`setVolume` 钳位正确并按 0.5 相对增益；重复 `cancelPending` 幂等且无残留监听；同元素快速重触发只保留一对监听，ended 只 unduck 一次。观察项（未改）：宿主 `ambient.duckTo` / `isAudiblePlaying` 或元素 `volume` setter 抛错会向外传播，但真实 `AmbientSoundscapeController` 内部已 try/catch，不构成真实 bug；`cancelPending` 本身不 unduck，Early Rise 调用方在 `main.js` 另行 `cancelDuck()`，语音撤销路径发生在开始磬起播同一时刻、背景音乐尚未可听（不会 duck），未见用户可见问题。 |
| `src/core/yinRequiredLineSpeech.js` | **真实 P2，已修**（见下）。 |
| `src/core/coldStartBrandLineSpeech.js` | **同模式真实 P2，已修**（见下）。 |
| `src/core/systemTtsBridge.js` / `guidedMeditationSpeech.js` | 稳健。空/空白文本不派发；无 speechSynthesis 返回 false；cancel 抛错被捕获并返回 false；web 路径 newest-wins 先 cancel；rate 仅在有限数字时写入；lifecycle 监听抛错不影响播报；locale ja* → ja-JP，其余 → en-US。无 bug。 |

## P2：Yin 必读句 / 冷启动品牌句结束后，稍后的 stop() 会切断别的正在播报的语音

- 现象（离线复现）：首页 Yin 问候（`InAppReminderBannerUI`）或反思观察句（`TigerReflectionMoment`）通过 `createYinRequiredLineSpeech` 播报；这句自然播完后，若随后 Confide 回复开始朗读，用户再关闭/隐藏问候横幅或离开反思页，调用方会调 `stop()`，控制器因 `active` 仍为 true 而调用 `stopSystemTts()`，把正在朗读的 Confide 回复切断。冷启动 Why Samatia 封面品牌句（`createColdStartBrandLineSpeech`）同理：品牌句播完后关闭封面，会切断之后开始的问候句。
- 根因：两个控制器的 `active` 只表示「本控制器曾成功派发过」，没有任何机制在该句自然结束（done/error）或被更新的一句取代（stopped）时清掉它；`stopSystemTts` 是全局停止，不区分是谁在说。
- 最小修法：控制器派发成功后记录 `systemTtsBridge.getActiveSystemTtsUtteranceId()`，订阅 `subscribeSystemTtsLifecycle`；当该 utteranceId 收到 done/error/stopped 时置 `stillSpeaking=false` 并退订。`stop()` 仍照旧清状态，但仅当 `stillSpeaking` 为 true 时才调用 `stopSystemTts`。若注入的 speak 替身不驱动 bridge lifecycle（utteranceId 未变化），保持原有行为。`isActive()` 语义不变（既有测试不改）。
- 回归：`src/audio/yinSpeechAndTtsLifecycleEdgeGuard.test.js`。

## 新增离线单测

- `focus-tiger/src/audio/sessionCuePreferenceAndControllerEdgeGuard.test.js`
- `focus-tiger/src/audio/yinSpeechAndTtsLifecycleEdgeGuard.test.js`

## 改动文件

- `focus-tiger/src/core/yinRequiredLineSpeech.js`
- `focus-tiger/src/core/coldStartBrandLineSpeech.js`
- `focus-tiger/src/audio/sessionCuePreferenceAndControllerEdgeGuard.test.js`
- `focus-tiger/src/audio/yinSpeechAndTtsLifecycleEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-audio-chimes-and-tts-edge-guard.md`
