---
ledger: 首包 · 阿寅离线神经 TTS Slice 1a：引擎抽象与默认音色契约
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/yin-tts-provider-neural-abstraction（2026-12-27，Asia/Shanghai）

分支 `feat/yin-tts-provider-neural-abstraction`，基线 `origin/develop` `ef0f4f71d`。阿寅离线神经 TTS Slice 1a：归档架构评估、声明默认模型与音色契约，并在 `ttsProvider.js` 引入可插拔 neural 主路 + `macos-speech-helper` 自动兜底。未 push、未开 PR、未标已验。

## 拍板（Armstrong 2026-12-27 12:57 UTC+8）

- 模型：Kokoro-82M v1.0，`model_q8f16.onnx`（约 82 MB），零 GPL 管线。
- EN 默认音色 `bf_emma`，G2P 必须按英式英语 `en-gb`；JA 默认音色 `jf_alpha`。
- 分发方案 A：首次静默下载到 `Application Support/Samatia/models/tts/`。下载并 SHA256 校验通过前走 `macos-speech-helper`，就绪后热切。

## 改动

- `focus-tiger/docs/YIN_LOCAL_NEURAL_TTS_ARCHITECTURE.md`：归档试听评估报告，文首补记上述定稿。
- `focus-tiger/desktop/systemTts/neuralTtsConfig.js`：冻结默认模型、音色、`models/tts` 路径、模型状态与 SHA256 就绪判定。
- `focus-tiger/desktop/systemTts/ttsProvider.js`：可选注入 `neuralEngine`。未注入时行为与原来完全一致。未就绪、语言不支持、或当前会话内合成/播放失败时，透明回退 `macos-speech-helper`。就绪状态每次 `speak` 重新读取，因此下载校验完成后的下一句即可热切，无需重建 provider。`stop()` 或新的 `speak()` 会停掉当前 neural 引擎；过期会话的错误与 range 不会触发兜底，也不会漏进新会话。`stop()` 仍不递增 `sessionSeq`，与既有 helper 路径一致。
- `focus-tiger/desktop/systemTts/neuralTtsAbstraction.test.js`：锁定默认契约、未就绪兜底、热切、错误回退、抢占与 `stop()`。

## 未改动

`focus-tiger/src/character/yinLipSync*`、`FocusCoinsPanelUI.js`、`collection-objects/`、locale 切片、`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、`systemTtsIpc.js`。本切片不下载模型、不接入 onnxruntime。

## 验证

`desktop/systemTts/*.test.js` 在 Node 24 与 Node 20 定向运行。未做 Mac 真机听感验收。
