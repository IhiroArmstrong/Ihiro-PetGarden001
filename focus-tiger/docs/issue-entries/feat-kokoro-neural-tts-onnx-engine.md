---
ledger: 首包 · 阿寅离线神经 TTS Slice 2b：Kokoro-82M ONNX 推理引擎与 24 kHz PCM + RMS 嘴型包络
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/kokoro-neural-tts-onnx-engine（2026-12-28，Asia/Shanghai）

分支 `feat/kokoro-neural-tts-onnx-engine`，基线 `origin/develop` `df954ce00`。Kokoro-82M 神经 TTS Slice 2b：独立的 ONNX 推理引擎，输出 24 kHz Float32 PCM 与预计算的 RMS 嘴型包络帧。未 push、未开 PR、未标已验。

## 改动

| 文件 | 内容 |
|---|---|
| `desktop/systemTts/kokoroOnnxEngine.js`（新增） | `createKokoroOnnxEngine(options)` 返回 `synthesize(text, { locale, voiceId, speed })` / `stop()` / `dispose()`。管线：校验文本与语言/音色（默认 EN `bf_emma` + en-gb、JA `jf_alpha`，复用 `neuralTtsConfig.js`）→ `getModelReadiness()`（复用 `neuralTtsModelStore.js`）检查模型与音色就绪 → `phonemizeForKokoro` 得到首尾 pad 0、内容 ≤ 510 的分块 token → 从音色 `.bin` 读取 256 维风格行 → 组装 `input_ids`（或旧导出的 `tokens`，int64 [1, n]）、`style`（float32 [1, 256]）、`speed`（float32 [1]）调用 session → 取 `waveform` / `audio` / 首个输出 → 拼接各块 PCM → `buildYinLipSyncEnvelope` 计算 `rmsEnvelope` / `mouthFrames`。成功返回 `{ ok: true, pcm, sampleRate: 24000, durationMs, rmsEnvelope, mouthFrames, ... }`。依赖注入：`createInferenceSession`、`loadRuntime`、`createTensor`、`readVoiceStyleFile`、`modelStore`、`phonemize`、`buildEnvelope`；默认运行时动态 `import('onnxruntime-node')`，不改 `package.json`。所有失败路径返回 `{ ok: false, reason, message }`：`empty_text`、`unsupported_locale`、`unsupported_voice`、`no_phonemes`、`model_not_ready`、`voice_style_missing`、`voice_style_invalid`、`onnx_runtime_unavailable`、`session_create_failed`、`inference_failed`、`invalid_audio_output`、`cancelled`、`disposed`，不抛未捕获异常。`stop()` 递增代际并返回 `cancelled`；新一句合成会取代旧的在途合成；`dispose()` 调用 session `release()`、清缓存且幂等，释放后再合成返回 `disposed`。零 GPL：不引入 `kokoro-js` / espeak-ng。 |
| `desktop/systemTts/kokoroOnnxEngine.test.js`（新增） | 16 例：EN `bf_emma` 与 JA `jf_alpha` 全管线（校验 ONNX 输入形状与值、24 kHz PCM、嘴型帧与 `yinLipSyncEnvelope` 一致）、`tokens` 输入名与 `audio` 输出名、风格行索引与越界 clamp、损坏风格文件、空文本与不支持语言、缺 `onnxruntime-node`、模型/音色未就绪、推理抛错、无波形输出、会话创建失败、`stop()` 取消且之后可继续用、`dispose()` 释放且幂等、长文本分块 ≤ 512 并拼接、零 GPL 源码守卫。用 mock session，无需安装 `onnxruntime-node`。 |
| `docs/issue-entries/feat-kokoro-neural-tts-onnx-engine.md`（新增） | 本记录。 |

## 说明

- 风格向量索引：任务描述写的是 `style[tokenLen * 256 .. (tokenLen + 1) * 256]`。Kokoro 官方实现（`kokoro` / `kokoro-onnx`，本机试听 venv 中 `kokoro-onnx` 0.7.0 注释为 “n phonemes use row n - 1”）按音素数 n 取第 `n - 1` 行。本实现按官方约定取 `n - 1`，并 clamp 到 `[0, rows - 1]`，避免音色偏移导致音质变化。若需改为按 `tokenLen` 直接取行，只需改 `selectKokoroStyleVector` 一处。
- RMS 嘴型包络工具实际位于 `focus-tiger/src/character/yinLipSyncEnvelope.js`（`buildYinLipSyncEnvelope`，默认 24 kHz），`src/audio/` 下没有 RMS 包络工具；本模块直接复用该现有工具，未复制实现。`desktop/companion/outputGateBridge.js` 已有 desktop → `src/` 的同类引用。
- 本切片不接入 `ttsProvider.js`、不改 `desktop/main.js` / `preload.js`，播放与热切换留给后续接线切片。

## 未改动

`desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`desktop/trayPolicy.js`、`ttsProvider.js`、`neuralTtsModelStore.js`、`kokoroPhonemizer.js`、`kokoroVocab.js`、`neuralTtsConfig.js`、`package.json`、locale 切片、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- Node 24.24.0 与 Node 20.20.2：`desktop/systemTts/*.test.js` 74/74 通过（含本切片 16 例）。
- 未做真实 `model_q8f16.onnx` 推理与 Mac 真机播放验收（本机无 `onnxruntime-node` 依赖，单测使用 mock session）。
