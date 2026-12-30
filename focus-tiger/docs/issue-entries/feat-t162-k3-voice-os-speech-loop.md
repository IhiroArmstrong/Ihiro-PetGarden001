# T162-K3 · 阿寅语音反馈闭环 + 首页初访温柔语音与文案引导

- **Branch**: `feat/t162-k3-voice-os-speech-loop`
- **Base**: `8d8b0e5d58e9d1d1ce1274ece78c924b5ee769d3`
- **Date**: 2026-12-31
- **Status**: 实现完成，待人工验收（不标已验）

## 摘要

- 新增 `src/ui/voiceOsSpeechLoop.js`，监听 `window` 的 `samatia:voice-os-event`，按事件类型播报 EN/JA/ZH 反馈：安全指令、需要用户自行确认的维护面板、维护完成。敏感操作只引导用户确认，不宣称已代为执行。不静态依赖 K1/K2。
- 播报使用既有 System TTS 与 `yinLipSyncController`，每次播报前检查 T139 规范门禁 `shouldAllowYinSpeech`。静音时不播报、不启动嘴型；播报中开启静音会立即停止。
- 新指令打断上一条 Voice OS 播报；递增的 `speechToken` 忽略过期回调，避免旧回调关闭新播报的嘴型。
- 新增 `src/ui/voiceOsFirstVisitGuide.js`：首页每会话一次的和纸提示卡，等待冷启动、首页问候及其他播报结束后再显示，重试次数有界。支持 Esc / 点击关闭和“不再提示”；静音时仅显示文字。
- 会话记录保存在 sessionStorage；“不再提示”复用已登记的 `focus-tiger.cold-start-stepped-hints.v1`，不新增 localStorage 键。
- 在 `src/ui/coldStartSixtySecondStarterBootstrap.js` 中分别用 try/catch 挂载两个模块，并在 `src/core/audioConsumerRegistry.js` 登记语音来源。
- 文案位于独立语言片 `src/locales/slices/t162-k3-voice-os-speech.json`；未改 `main.js`、`index.html`、冻结主 JSON 或 `localeSliceModules.js`。

## 测试

- `src/ui/voiceOsSpeechLoop.test.js`：三语文案、事件别名、T139 静音、打断与过期回调、初访引导延后与关闭、启动挂载、文案与样式守卫。
