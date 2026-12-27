# Third-party licenses · Yin local neural TTS

> 商用合规署名。阿寅离线神经 TTS（Slice 2a）首次静默下载的模型与音色训练数据。
> 本清单只列实际分发或下载使用的组件，不引入、不捆绑任何 GPL 组件。

Armstrong 2026-12-27 12:57（UTC+8）定稿：Kokoro-82M v1.0 `model_q8f16.onnx`；EN 默认音色 `bf_emma`（英式英语 `en-gb`）；JA 默认音色 `jf_alpha`；分发方案 A，首次静默下载到 `Application Support/Samatia/models/tts/`。

## 署名

| 组件 | 来源 | 许可 | 用途 |
|---|---|---|---|
| Kokoro-82M v1.0 | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) · ONNX 导出 [onnx-community/Kokoro-82M-v1.0-ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) | [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) | 本地离线神经 TTS 模型权重（`model_q8f16.onnx`）与音色向量 |
| Koniwa `tnc` | Koniwa（Japanese voice training data） | [Creative Commons Attribution 3.0 (CC BY 3.0)](https://creativecommons.org/licenses/by/3.0/) | Kokoro-82M v1.0 日语音色训练语料。README 将 CC BY 3.0 标注在 `jf_gongitsune` / `jf_nezumi` / `jf_tebukuro` / `jm_kumo`；`jf_alpha` 本身无额外 CC BY 标注，因模型底座共享，仍统一署名 |
| SIWIS | SIWIS French / multilingual speech corpus | [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/) | Kokoro-82M 训练语料之一，按 CC BY 4.0 署名 |

## 署名文本（可放入「关于 / 第三方开源许可」）

Kokoro-82M v1.0 © hexgrad, licensed under the Apache License 2.0.
https://huggingface.co/hexgrad/Kokoro-82M
ONNX export: https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX

Japanese voice training data: Koniwa `tnc`, licensed under Creative Commons Attribution 3.0 (CC BY 3.0).
https://creativecommons.org/licenses/by/3.0/

SIWIS speech corpus, licensed under Creative Commons Attribution 4.0 (CC BY 4.0).
https://creativecommons.org/licenses/by/4.0/

## 零 GPL

- 模型权重与上述训练数据许可以为 Apache 2.0、CC BY 3.0、CC BY 4.0，均允许在保留署名的前提下用于闭源商业分发。
- 不捆绑 `kokoro-js`、`xenova/phonemizer`、`espeak-ng`（GPLv3）或旧版静态链接 `espeak-ng` 的 sherpa-onnx。
- `focus-tiger/desktop/systemTts/neuralTtsModelStore.js` 只使用 Node 内置模块，不新增 npm 依赖。

音效与曲目的授权索引仍见 [THIRD_PARTY_AUDIO_LICENSES.md](./THIRD_PARTY_AUDIO_LICENSES.md)。
