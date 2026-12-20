# 小老虎（Yin）低成本嘴型同步（Lip Sync）调研与方案评估报告

- **产出日期**：2026-12-19（导出归档：2026-12-20）
- **产出角色**：Ledgie-账本盯盘员（基于 GitHub `IhiroArmstrong/Ihiro-PetGarden001` `develop` 分支只读核查 + 官方技术资料调研）
- **对应决策**：Armstrong 已于 2026-12-19/20 明确拍板（见第 4 节）

---

## 核心结论

**技术上已经没有硬障碍，且存在一条零云端按次费用、纯离线、完全复用现有 PNG 序列帧与系统 TTS 管线的低成本落地方案（方案 A：嘴型贴片 + macOS 原生 `AVSpeechSynthesizer` 时间回调）。**

此前未推进 lip sync 并非因为技术失败，而是因为仓库 `focus-tiger/docs/PRINCIPLES.md`（第 243–272 行）与 `focus-tiger/docs/decisions/tts-v1-decision-memo.md` 将其写成了「永久禁止」的产品红线。Armstrong 现已正式拍板推翻该限制。

---

## 1. 仓库现状核查（`develop`）

### 1.1 小老虎的画面与动画格式
- **渲染载体**：2D PNG 序列帧（非 Lottie / Rive / Spine / Live2D / 视频）。
  - `focus-tiger/src/character/spriteManifest.js`：明确为主线情绪表现载体（约 39 个动作目录、1239 张 PNG）。
  - `focus-tiger/src/character/SpriteSequencePlayer.js`：使用单个 `<img>` 元素逐帧替换 `.src`（序列切换用双 `<img>` 叠化），overlay 夹在 3D canvas 与 UI 层之间。
  - 路径规则（`focus-tiger/src/character/CharacterConfig.js`）：`/sprites/{characterId}/{outfitId}/{animationName}/frame_{NNN}.png`。
  - 实测样例（`idle-breathing/frame_001.png`）：`1056×864` RGBA 透明底，约 560 KB；Idle 动画为 `idle-breathing`，4fps pingpong 循环。
- **对齐与局部叠层**：
  - `focus-tiger/src/character/spriteDisplayFit.js` 已有按内容包围盒缩放与底边中点对齐机制（基准 `1056×864`，包围盒 `{x:212, y:115, w:645, h:749}`），但**暂无嘴部或局部图层叠加机制**。
  - 核查 `idle-breathing` 第 1、10、25 帧：阿寅为正面闭眼打坐 3D 黏土风，嘴部较小，且随呼吸上下位移约 `+6px / -10px`（原图像素）。因此静态固定贴片会错位，需逐帧记录锚点跟随，或说话时切到姿态更稳定的画面。

### 1.2 语音播放管线
- **纯实时 TTS，无预录语音文件**：`focus-tiger/public/audio/` 仅含 15 个环境音乐与铃声 mp3。
- **Mac 桌面端（首包主战场）**：由独立原生 helper 进程调用 macOS `AVSpeechSynthesizer` 播放（`focus-tiger/desktop/native/macos-speech-helper.swift` 的 `runSpeak`、`focus-tiger/desktop/systemTts/ttsProvider.js`、`focus-tiger/desktop/systemTts/systemTtsIpc.js`），音色为英文 Joelle、日文 Otoya。倾诉（Confide）回复朗读亦为「桌面端 + 宽屏」可用。
- **Web 端**：浏览器 `speechSynthesis` 兜底（`focus-tiger/src/core/systemTtsBridge.js`）。
- **音频波形与事件现状**：
  - 桌面端声音由原生 helper 直接输出，**不经过 Web Audio，也无 `<audio>` 标签**，渲染层拿不到实时音频波形。
  - helper 目前仅回传 `started`、`finished`、`stopped` 与 `startLatencyMs`，尚未实现 `willSpeakRangeOfSpeechString` 或 `write(...)`；Web 端未监听 `boundary` 事件。
  - **有利基础**：同一个 helper 已跑通听写麦克风实时音量（`rms`）持续推送到渲染层的通路，说明「原生层向前端推高频实时事件」的架构路径已经成熟。

### 1.3 历史 Lip Sync 记录
- `focus-tiger/docs/PRINCIPLES.md` 第 243–272 行「语音边界原则」（2026-09-26 修订）：将「lip-sync / 口型同步动画 / 角色动嘴配声」与「真人配音、预录角色配音包」列为永久禁止；第 263 行原文承认技术上存在可行路径，但产品层面拒绝；第 269 行写明「系统声 ≠ 阿寅在说话」。
- `focus-tiger/docs/decisions/tts-v1-decision-memo.md` 决策 2 与 `focus-tiger/docs/PROCESS.md` 第 576–577 行（2026-07-16、2026-09-26）均为同一产品原则记录。
- 仓库内未查到具体技术失败记录（如动物人脸关键点识别失败等）。

---

## 2. 技术方案对比

| 路线 | 依赖条件 | 改造量 | 卡通老虎可靠性 | 成本 | 实时/动态文本 |
|---|---|---|---|---|---|
| **A. 嘴型贴片 + macOS 原生 TTS 时间回调（推荐）** | 原生 helper 加回调；画 3–6 张嘴型贴片；新增跟随嘴位的叠层 | 中小（不动现有 1239 张 PNG 序列帧） | 高（美术可控、风格完全一致） | 零按次 API 费、纯离线，仅美术与开发工时 | 原生支持实时与动态生成回复 |
| A′. 音量驱动开合（2–3 档） | 桌面端需改用 `write()` 拿音频波形并接管播放 | 中 | 中（仅有张合、缺口型区分） | 低 | 实时 |
| **B. Rive / Live2D / Spine 骨骼** | 将阿寅重做为分层骨骼模型 | 大（推翻现有 PNG 序列帧体系） | 高 | 重做全部美术资产成本高 | 实时 |
| **C. AI 视频口型（OmniHuman / Sync.so / Kling / LivePortrait / MuseTalk 等）** | 云端生成或 NVIDIA GPU；视频抽帧并抠透明底 | 大 | 不稳定（多面向人类正脸） | 按秒计费 | 基本仅支持固定文案预渲染，无法覆盖实时动态 TTS 对话 |

### 关键技术细节核实
1. **方案 A（推荐）的时间事件来源（Apple 官方文档）**：
   - **第一阶段（最小 MVP，改动最小）**：`AVSpeechSynthesizerDelegate` 的 `willSpeakRangeOfSpeechString`（macOS 10.14+），每说到一个词回调一次字符范围，配 3–4 张基础嘴型（闭嘴 / 微张 / 张开 / 圆嘴）即可呈现自然说话感。
   - **第二阶段（如需更细腻的音素级口型）**：升级到 macOS 13+ 的 `write(_:toBufferCallback:toMarkerCallback:)`，直接获取 `AVSpeechSynthesisMarker`（含 `phoneme` 与 `word` 采样偏移），由应用接管音频播放以实现精确同步。
   - **Web 端兜底**：监听 `SpeechSynthesisUtterance` 的 `boundary` 事件（注意浏览器支持度存在差异）。
   - **离线参考工具**：Rhubarb Lip Sync（MIT，v1.14.0，2025-04，有 macOS 版）以 6 个基础嘴型（A–F）为 2D 卡通事实标准，但需先导出 WAV/OGG 音频（英文用 pocketSphinx，日文 phonetic 精度较低），适合作为离线校准工具而非实时主链路。
   - **排除 `wLipSync`**：需 Web Audio 接入音频流，且需在 Unity 中用 `uLipSync` 校准音色配置，与当前管线不匹配。
2. **方案 C（AI 视频口型）逐家核实**：
   - **Kling**：官方指南明确写明仅支持人类角色，**不支持动物角色**，排除。
   - **LivePortrait**：Animals 模式仅支持猫狗，且仅在 Linux / Windows NVIDIA GPU 测试，macOS 不支持 Animals 模式。
   - **OmniHuman 1.5**：BytePlus 官方称支持 pets 与 stylized cartoons（单图 + 音频 → 视频），第三方平台参考价约 $0.16/秒视频。
   - **Sync.so**：lipsync-2 约 $0.04–0.05/秒、sync-3 约 $0.107–0.133/秒，输入需为视频，官方文档提示 lipsync-2 对静止画面效果不佳。
   - **MuseTalk / LatentSync / Wav2Lip**：前两者依赖 NVIDIA GPU（LatentSync 至少 8GB 显存）且面向人脸；Wav2Lip 开源版禁止商用。
   - 以上方案顶多作为美术画「阿寅张嘴」贴片时的视觉参考，不适合作为在线主链路。

---

## 3. 官方参考资料
- Apple `willSpeakRangeOfSpeechString`: https://developer.apple.com/documentation/avfaudio/avspeechsynthesizerdelegate/speechsynthesizer(_:willspeakrangeofspeechstring:utterance:)
- Apple `write(_:toBufferCallback:toMarkerCallback:)`: https://developer.apple.com/documentation/avfaudio/avspeechsynthesizer/write(_:tobuffercallback:tomarkercallback:)
- Apple `AVSpeechSynthesisMarker`: https://developer.apple.com/documentation/avfaudio/avspeechsynthesisMarker
- MDN `SpeechSynthesisUtterance: boundary` event: https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/boundary_event
- Rhubarb Lip Sync: https://github.com/DanielSWolf/rhubarb-lip-sync
- wLipSync: https://github.com/mrxz/wLipSync
- Live2D MotionSync: https://docs.live2d.com/en/cubism-editor-manual/motion-sync/
- Kling Lip Sync Guide: https://klingai.com/quickstart/ai-lip-sync-guide
- BytePlus OmniHuman 1.5 Overview: https://docs.byteplus.com/en/docs/byteplus-vision/omnihuman1_5overview
- Sync.so Lip Sync Models: https://docs.sync.so/models/lipsync
- LivePortrait: https://github.com/KlingAIResearch/LivePortrait
- MuseTalk: https://github.com/TMElyralab/MuseTalk
- LatentSync: https://github.com/bytedance/LatentSync
- Wav2Lip: https://github.com/Rudrabha/Wav2Lip

---

## 4. Armstrong 拍板结论（2026-12-19 / 2026-12-20）
1. **产品口径**：正式推翻 `PRINCIPLES.md`（第 243–272 行）与 `tts-v1-decision-memo.md` 中「永久禁止 lip-sync / 系统声 ≠ 阿寅在说话」的限制。
2. **说话姿态**：当前 Idle 为闭眼打坐，说话时**切到睁眼/微抬头这类更稳定的说话姿态**（同时让嘴型贴片对齐更稳定）。
3. **启动方式**：同意同时推进文档红线修订 PR 与本机 Grok Build 最小 PoC（依赖真 macOS 桌面壳与 `AVSpeechSynthesizer`，词级回调 + 3 张临时嘴型贴片验证）；是否纳入 Mac 宽屏首包留待进一步讨论。
