# Kokoro-82M 神经 TTS · Slice 2j：渲染层神经语音播放与口型联调适配器（feat/neural-tts-renderer-audio-adapter）

- 日期：2026-12-28（北京时间）
- 分支：`feat/neural-tts-renderer-audio-adapter`
- 基准：`origin/develop` = `9f6eef9b9`
- 状态：待人工验收（不标已验）。真实语音播放与口型联动留给 macOS Electron 真机验收。

## 改动（纯新增 3 个文件，未改任何既有文件）

| 文件 | 内容 |
|---|---|
| `src/core/neuralTtsRendererAdapter.js`（新增） | 导出 `createNeuralTtsRendererAdapter({ bridge, player, onMouthFrame, onStateChange })`、`decodePcmPayload`、`normalizeMouthFrame`。有 `bridge.onNeuralTtsAudio` 时安全订阅（try/catch），无桥接或 Web 端静默 no-op。解析 `{ utteranceId, pcm, pcmBase64, sampleRate, rmsEnvelope, mouthFrames, done, cancelled }`：PCM 支持 Float32Array、ArrayBuffer（Float32 LE）、数值 TypedArray、数字数组与 Float32 LE base64（Node Buffer / 浏览器 atob）。坏 payload、非法 base64、无音频且非控制事件、非法采样率一律静默忽略。最新 `utteranceId` 抢占旧句：`player.stop()`、口型回 `closed`；已退役 utterance 的延迟 payload 与回调按 `playbackToken` / 退役集合忽略。`cancelled: true` 停止并回 idle；`done: true` 且无新 PCM 时停止并回 idle。解码结果以 `{ utteranceId, pcm, sampleRate, rmsEnvelope, mouthFrames, onMouthFrame, onEnded, onEnd, onError }` 交给注入的 `player.play`（兼容同步与 Promise；Promise 结束视为播放结束）。口型只向外发规范化的 `closed \| half \| open`（既有包络的 `slight` 映射为 `half`），且仅当前播放有效时发出。`stop()`、幂等 `dispose()`（退订桥接、状态 `disposed`、之后忽略 payload）、`getState()` 返回 `{ status, activeUtteranceId, mouthFrame, hasBridge }`。不静态 import 尚未合入的 Slice 2e 播放器，不依赖 ui 层。 |
| `src/core/neuralTtsRendererAdapter.test.js`（新增） | 8 例：辅助函数；无桥接 / Web 降级；Float32Array 与 pcmBase64 正常播放、三帧口型、结束闭口回 idle；Promise 结束；新 utterance 抢占与旧句延迟回调忽略；cancelled / done；坏 payload 与 player / 回调抛错容错；stop / dispose 退订、闭口、销毁后忽略与幂等。 |
| `docs/issue-entries/feat-neural-tts-renderer-audio-adapter.md`（新增） | 本记录。 |

未接线到任何场景；未改 `ISSUE_LEDGER.md`、`localeSliceModules.js`、`desktop/*`、`src/ui/*`。

## 说明

- `player.play` 返回的 Promise 按「播放结束时 resolve」处理（与 Slice 2e `neuralTtsPcmPlayer.play` 一致）。若将来播放器改为「开始播放即 resolve」，应改由 `onEnded` 结束。
