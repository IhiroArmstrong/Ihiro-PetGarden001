# Kokoro-82M 神经 TTS · Slice 2e：渲染端 24 kHz PCM 播放器与口型包络同步控制器（feat/neural-tts-pcm-player）

- 日期：2026-12-28（北京时间）
- 分支：`feat/neural-tts-pcm-player`
- 基准：`origin/develop` = `df954ce00`
- 状态：待人工验收（不标已验）。真实语音播放与口型效果留给 macOS Electron 真机验收。

## 改动（纯新增 3 个文件，未改任何既有文件）

| 文件 | 内容 |
|---|---|
| `src/audio/neuralTtsPcmPlayer.js`（新增） | 默认 24 kHz。`toNeuralTtsFloat32Pcm` 接受 Float32Array / 数值 TypedArray / ArrayLike / 存放 Float32 的 ArrayBuffer，空、零长度、全非有限值返回 null。`applyGentleEdgeFade` 首尾余弦淡入淡出（默认 8ms，不超过片段一半），返回新 Float32Array、不改调用方缓冲，样本夹到 [-1, 1]。`extractLipSyncEnvelopeFromPcm` 只读调用 `yinLipSyncEnvelope.js` 的 `buildYinLipSyncEnvelope`，输出格式完全一致。`createNeuralTtsPcmPlayer` 可注入 `createAudioContext`、`requestFrame` / `cancelFrame`（默认 rAF，非 DOM 环境退回 setTimeout）、音量、淡入淡出时长、`onMouthFrame`、`onEnd`。`play()` 抢占当前句并清空队列；`enqueue()`（或 `{ queue: true }`）把片段排在后面依次播放。链路 AudioBufferSourceNode → GainNode → destination，suspended 时安全 resume。播放中按真实时钟 `audioContext.currentTime - startTime` 用 `sampleYinLipSyncEnvelopeAtMs` 取三帧口型，仅在嘴型变化时回调；自然结束或 `stop()` 时回到 closed。`stop()` 立即把增益降到 0、停止并断开节点、清空队列、取消帧回调、嘴型归 closed。`setVolume` 夹到 [0, 1]。`destroy()` 停止并关闭本播放器创建的 AudioContext。缺少 AudioContext、工厂抛错、PCM 为空/非法、采样率非法时返回 `{ played: false, reason }`（`no-audio-context` / `audio-context-error` / `empty-pcm` / `invalid-sample-rate`），不抛未捕获异常。 |
| `src/audio/neuralTtsPcmPlayer.test.js`（新增） | 18 例：淡入淡出首尾近 0、中段幅度保留、不改原缓冲、短片段与越界样本；PCM 转换与拒绝；包络格式与既有实现一致；真实时钟口型同步、自然结束回 closed 并触发 onEnd；音量与 setVolume 夹取；stop 停止节点、清帧回调、清队列、嘴型 closed；play 抢占；enqueue 顺序播放并在末尾闭口；suspended 恢复；destroy；缺少/抛错 AudioContext、空 PCM、非法采样率、全局无 AudioContext 的温和降级。 |
| `docs/issue-entries/feat-neural-tts-pcm-player.md`（新增） | 本记录。 |

未接线到任何场景；未改 `yinLipSyncController.js`、`yinLipSyncEnvelope.js`、`systemTtsBridge.js`、`AmbientSoundscapeUI.js`、`desktop/*`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。静音与音量策略由后续调用方负责。
