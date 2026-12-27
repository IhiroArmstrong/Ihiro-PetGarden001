# 拍板定稿（Armstrong 2026-12-27 12:57 UTC+8）

- **模型**：Kokoro-82M v1.0（`model_q8f16.onnx`，约 82 MB，零 GPL 管线）。
- **默认音色**：EN `bf_emma`（必须按英式英语 `en-gb` G2P 口径）；JA `jf_alpha`。
- **分发**：方案 A — 首次静默下载至 `Application Support/Samatia/models/tts/`。下载完成且 SHA256 校验通过前，自动降级走现有 `macos-speech-helper`；就绪后无缝热切到神经引擎。

下文为 2026-12-27 评估报告原文归档。原文中的推荐音色（如 EN `af_heart`）以本定稿为准。

---

# Samatia 阿寅本地离线神经 TTS（EN + JA）技术、合规评估与首包落地计划

**日期**：2026-12-27（UTC+8）  
**评估结论（单一推荐）**：采用 **Kokoro-82M v1.0**（Apache 2.0 权重 + **零 GPL 隔离管线**，ONNX `q8f16` / `int8` 约 82–88 MB），通过 Electron 主进程 / Utility Process 的 `onnxruntime-node`（或 **sherpa-onnx ≥ 2.0.0** 无 espeak-ng 路径）运行，覆盖首包 **EN + JA**；现有 `macos-speech-helper` 降级保留作自动兜底。

---

## 1. 现有 Samatia TTS 与嘴型同步架构巡检（只读核查）

| 模块 | 路径 | 当前实现机制 |
| --- | --- | --- |
| Desktop TTS IPC | `focus-tiger/desktop/systemTts/systemTtsIpc.js` | 4 个 IPC 通道：`desktop:system-tts-gate` / `speak` / `stop` / `snapshot`，并推送 `desktop:system-tts-status` 与 `desktop:system-tts-range` |
| TTS Provider | `focus-tiger/desktop/systemTts/ttsProvider.js` | `createTtsProvider` 封装单会话防抢占（`sessionSeq` / `rangeForwardSeq`），当前调用 `macosSpeechNative.js` 拉起 Swift 子进程 `FocusTigerSpeechHelper.app`（`AVSpeechSynthesizer`）直出 CoreAudio |
| Renderer 桥接 | `focus-tiger/src/core/systemTtsBridge.js` | 映射 `en -> en-US`、`ja -> ja-JP`，把状态与 `onRange` 转发给渲染层 |
| 嘴型同步控制 | `focus-tiger/src/character/yinLipSyncController.js` & `yinLipSyncRange.js` | 3 帧同构透明叠层（`/sprites/<char>/<outfit>/speak-lip-sync/{closed,slight,half}.png`），`95ms` 防抖（`DEFAULT_RANGE_DEBOUNCE_MS`），停顿 `>200ms` 回 `closed`；若无 `onRange` 或卡顿（380ms/900ms）退回 `210ms` 机械交替 |
| 现有渲染层音频 | `focus-tiger/src/audio/` | 已有环境音与提示音播放模块；桌面端为 Electron `45.3.1` + `electron-builder 26.0.12`（已配 `asarUnpack: ["**/*.node", ...]`） |

### 神经 TTS 与嘴型同步衔接方案（比原逐词回调更平滑）
Kokoro-82M 输出 **24 kHz Float32 PCM / WAV**，可直接提供真实声学包络，彻底告别 `AVSpeechSynthesizer` 偶发丢逐词回调或机械 210ms 假交替：
1. **推荐主路：预计算 RMS 振幅包络（纯函数、确定性、可单测）**：在合成后按 `25ms` 窗口计算 PCM RMS 能量，映射为三档状态（静音 `< th_low` → `closed`；中低能量 → `slight`；元音高能量 → `half`），随 WAV/PCM 传到渲染层；播放时由 `AudioContext.currentTime` 驱动 `requestAnimationFrame` 查表喂给 `yinLipSyncController`（保留原有 `95ms` 防抖与 `prefers-reduced-motion` 尊重）。
2. **备选/流式增强**：渲染层 `AudioBufferSourceNode -> AnalyserNode (fftSize=512) -> destination` 实时采样 RMS，天然支持未来长句分段流式播放。

---

## 2. 技术与商用合规核查（2026-12-27 实时核验）

### 2.1 Kokoro-82M v1.0（`hexgrad/Kokoro-82M`）商用许可
- **模型权重与代码许可**：**Apache 2.0**，明确允许闭源商业分发与本地部署。
- **训练数据 CC BY 归属要求**：README 披露 v1.0 包含两份 CC BY 语料（**Koniwa `tnc` CC BY 3.0** 对应 4 个 JA 音色：`jf_gongitsune` / `jf_nezumi` / `jf_tebukuro` / `jm_kumo`；以及 **SIWIS CC BY 4.0**）。商用闭源 App 只需在「关于 / 第三方开源许可」页附上 **Apache 2.0 + Koniwa (CC BY 3.0) + SIWIS (CC BY 4.0)** 署名即可完全合规（`jf_alpha` 本身无额外 CC BY 标注，但因模型底座共享，统一在 Licenses 页列明最稳妥）。

### 2.2 关键红线：`espeak-ng` 的 **GPLv3** 传染风险与零 GPL 避坑方案
**严禁直接捆绑 `kokoro-js`（内含 `xenova/phonemizer` → 编入 `espeak-ng` WASM）或旧版 `sherpa-onnx < 2.0`（静态链接 `piper-phonemize` / `espeak-ng`）进入闭源商业 App！** 尽管 `kokoro-js` 与 `phonemizer` 的 `package.json` 标了 Apache-2.0，但底层 `espeak-ng` 本体为 **GPLv3**，同进程/同包捆绑存在 GPL 传染风险。

**商用完全无 GPL 传染的 EN + JA G2P 方案**：
- **English G2P（无 GPL）**：使用 **词典映射 + 规则回退**（CMUdict 属 **BSD-2-Clause** / Misaki 词典 JSON 属 **Apache-2.0**，纯 JS 查表 + 简单英语拼读规则处理 OOV，**不启用 espeak-ng fallback**）。或者采用 **sherpa-onnx ≥ 2.0.0**（已于 2026 年通过 Issue #3731 彻底移除 `espeak-ng` 与 `piper-phonemize`，改为纯 Apache-2.0 + `lexicon.txt` / 外部 token 输入）。
- **Japanese G2P（无 GPL）**：
  - **OpenJTalk / `pyopenjtalk`**：**Modified BSD / MIT**，商用安全。
  - **UniDic**：**GPL / LGPL / BSD 三重许可**（可自由选择 **BSD** 条款商用，零 copyleft）；或 `kuromoji`（**Apache-2.0**）+ 轻量假名→音素表（纯 JS，体积 ~15–20 MB）。
  - 体积注意：`sudachidict-core` 约 73 MB、`unidic-lite` 约 30–50 MB，而 `kuromoji` 压缩词典仅 ~17 MB；Electron 内优先用纯 JS/WASM 词典或编译为小体积原生模块，避免把 Python 运行时打进 DMG。

### 2.3 模型量化体积与语音清单（`onnx-community/Kokoro-82M-ONNX` 实测）
- **ONNX 体积选项**：
  - `model.onnx` (fp32)：**310.4 MB**
  - `model_fp16.onnx` (fp16)：**155.7 MB**
  - `model_quantized.onnx` (int8)：**88.1 MB**
  - `model_q8f16.onnx` (q8f16)：**82.0 MB**（**首包推荐**，音质接近 fp32，体积仅 ~82 MB）
- **音色向量体积**：单个音色仅 **~512 KB**（`af_heart` + 选定 1 个 JA 音色合计 **~1 MB**，不必打包全部 54 个音色 27 MB）。
- **EN 音色（共 28 个：US 11F/9M + UK 4F/4M）**：最高分级为 `af_heart`（**A**）、`af_bella`（**A-**，HH 小时训练）、`af_nicole`（**B-**）、`bf_emma`（**B-**，英音）。
- **JA 音色（共 5 个：4F/1M）**：`jf_alpha`（**C+**，H 小时训练，最稳定）、`jf_gongitsune`（**C**）、`jf_tebukuro`（**C**）、`jf_nezumi`（**C-**）、`jm_kumo`（**C-**，男声）。

### 2.4 Mac Electron 集成方式与分发策略
- **最佳运行时**：**Electron Utility Process + `onnxruntime-node`**（已有 `asarUnpack: ["**/*.node"]` 基础设施，不阻塞主进程与渲染帧；Apple Silicon 上可用 CPU 多线程或 CoreML EP，合成速度可达实时 5–10×，首句延迟 < 300ms）。
- **打包 vs 首次静默下载**：
  - **推荐首包策略**：**按需首次静默下载（随 Gemma 模型同目录存放 `~/Library/Application Support/Samatia/models/tts/`）**，安装体积增量几乎为 0 MB；下载完成前自动无缝走现有 `macos-speech-helper` 兜底，下载校验 SHA256 通过后热切换至 Kokoro-82M。
  - 若希望「零等待、离线即开即用」且可接受 DMG 增加 **~95–105 MB**（`model_q8f16.onnx` 82 MB + 2 音色 1 MB + EN/JA 词典 ~15–20 MB），也可直接放进 `extraResources` 随 DMG 打包。

### 2.5 其他轻量离线神经 TTS 横向对比
| 方案 | 参数/体积 | EN + JA | 商用许可 | 结论 |
| --- | --- | --- | --- | --- |
| **Kokoro-82M v1.0** | 82M / q8 82 MB | **EN + JA 全支持** | **Apache 2.0**（避开 espeak-ng 即零 GPL） | **推荐首选** |
| **Supertonic / Supertonic-2** | 66M / 极快 | 仅 en/ko/es/pt/fr，**不支持 JA** | OpenRAIL | 缺 JA，排除 |
| **Piper TTS** | 小（~20–60 MB/语种） | 依赖 espeak-ng，JA 支持弱 | MIT 模型但强绑 **GPLv3 espeak-ng** | 音质弱于 Kokoro 且有 GPL 风险 |
| **KittenTTS** | ~15M 极轻 | 仅英文为主，无成熟 JA | Apache 2.0 | 缺 JA，排除 |

---

## 3. 阿寅候选音色试听样音（6 段实录 MP3）

合成环境：隔离 venv `/workspace/yin-tts-audition-2026-12-27/.venv`，`kokoro-v1.0.onnx` (fp32) + `misaki` JA G2P（`pyopenjtalk-plus`），24 kHz → 192 kbps MP3，均经 `ffprobe` / `volumedetect` 校验无削波、无静音坏档。

- **EN 台词**（取自 `return-after-gap-welcome.json` + 必测句）：  
  `"Welcome. Whenever you feel like sitting, Yin is here. Return to a single breath. You do not need to rush this moment."`（语速 `0.94`）
- **JA 台词**（取自 `return-after-gap-welcome.json` + `ttsProvider.js`）：  
  `"ようこそ。坐りたくなったら、寅はここにいます。一つの呼吸に戻りましょう。"`（语速 `0.95`）

| 语种 | 音色 ID | 风格定位 | 时长 | 文件路径 | 音量校验（mean / max） |
| --- | --- | --- | --- | --- | --- |
| EN | `af_heart` | 旗舰温暖女声（Grade A，首选推荐） | 6.98s | `/workspace/yin-tts-audition-2026-12-27/samples/en-01-af_heart-warm-flagship.mp3` | -22.7 dB / -4.2 dB |
| EN | `af_bella` | 清澈柔和女声（Grade A-） | 7.25s | `/workspace/yin-tts-audition-2026-12-27/samples/en-02-af_bella-clear-gentle.mp3` | -21.8 dB / -4.6 dB |
| EN | `bf_emma` | 沉静英式女声（Grade B-） | 7.03s | `/workspace/yin-tts-audition-2026-12-27/samples/en-03-bf_emma-calm-british.mp3` | -20.4 dB / -3.0 dB |
| JA | `jf_alpha` | 旗舰自然女声（Grade C+，首选推荐） | 5.90s | `/workspace/yin-tts-audition-2026-12-27/samples/ja-01-jf_alpha-flagship-female.mp3` | -20.1 dB / -6.2 dB |
| JA | `jf_gongitsune` | 绘本讲述感女声（Grade C） | 8.18s | `/workspace/yin-tts-audition-2026-12-27/samples/ja-02-jf_gongitsune-story-female.mp3` | -21.1 dB / -2.3 dB |
| JA | `jm_kumo` | 温和沉静男声（Grade C-，男声对照） | 6.41s | `/workspace/yin-tts-audition-2026-12-27/samples/ja-03-jm_kumo-calm-male.mp3` | -20.0 dB / -0.4 dB |

---

## 4. 首包落地切片计划（遵循「首包优先用户体验」与零冲突 PR 纪律）

- **Slice 1（定音色 + 引擎抽象 + 振幅嘴型桥接）**：
  - Armstrong 试听 6 段样音，拍板首包 EN + JA 唯一默认音色（推荐 `af_heart` + `jf_alpha`）以及「静默首次下载 vs 随 DMG 打包」。
  - 在 `desktop/systemTts/ttsProvider.js` 引入可插拔引擎接口（`neural` 主路 + `macos-speech-helper` 自动降级），在 `yinLipSyncRange.js` / `yinLipSyncController.js` 新增纯函数 RMS 包络→三帧嘴型映射与单测（零破坏既有 `onRange` 降级路径）。
- **Slice 2（Kokoro-82M Electron 运行时集成，EN + JA，零 GPL）**：
  - 在 Electron Utility Process 接入 `onnxruntime-node` + `model_q8f16.onnx`（82 MB）+ 选定 EN/JA 音色（1 MB）+ 零 GPL 的 EN 词典 G2P 与 BSD/Apache JA G2P。
  - 在第三方许可声明中补齐 Apache 2.0 + Koniwa (CC BY 3.0) + SIWIS (CC BY 4.0) 署名；若选静默下载，补 SHA256 校验、断点重试与下载中自动降级 `macos-speech-helper`。
- **Slice 3（Mac Electron 真机验收）**：
  - 交给本机 Grok Build 在 Apple Silicon 真机跑两回合短命探针：核验冷启动延迟、`"need to rush"` 零沙哑断续、EN/JA 嘴型随真实音频自然开合、中断抢占（stop / 新句打断旧句）及断网无模型时回退 `macos-speech-helper`。