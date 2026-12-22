# 调研报告：现行语音录入技术对日语（ja-JP）语音转文字的支持评估

- 日期：2026-12-22（Asia/Shanghai）
- 基线：`/workspace/samatia-develop` 的 `origin/develop` = `98d1a9b76`（2026-12-22 12:08 UTC+8），全程只读（`git show origin/develop:<path>`），未改仓库、未拷整仓。
- 触发：Armstrong 2026-12-22 拍板语音输入边界第 3 条——「查查现在系统里面的语音录入技术是否顺利支持日语语音转文字录入……如果支持、或者加小小升级或者开发就支持，就开放该功能；否则，日语版干脆不开放该功能。」
- 范围说明：产品发布只发 macOS Electron 桌面端，不发 Web 版；本次只评估 macOS 桌面壳。桌面 DMG 只打 `arm64`（Apple Silicon），最低系统 `macOS 13.0`（`focus-tiger/desktop/package.json` dmg 配置）。
- 限制：共享电脑是 Linux，**无法在本机真跑 `ja-JP` 的 on-device gate**。下文「支持」的判断来自代码事实 + 苹果官方资料 + 社区反馈；最终须在 Mac 上跑一次探针确认（见 §5）。

---

## 1. 结论先行

| 问题 | 结论 |
|---|---|
| 底层 API | Apple **Speech 框架的 `SFSpeechRecognizer`**，强制本机识别（`requiresOnDeviceRecognition = true`），**不回退云端**（`allowCloudStt: false`，云 Provider 直接抛错未实现），已开 `addsPunctuation = true`、`taskHint = .dictation`（macOS 14+）。 |
| locale 是否写死 | **链路已预留参数透传**：Swift helper 支持 `--locale`，Node `macosSpeechNative.js` / `speechProvider.js` 都有 `locale` 参数。只有最上层 `voiceInputIpc.js:22` 写死 `locale: 'en-US'`，且 preload 的 `start()` / `getGate()` 不带参数。 |
| 日语界面下麦克风 | **不隐藏，会露出来，但仍按英文听写**。`canShowVoiceInputChrome` 只看「Electron 桌面壳 + 有桥 + 宽度 ≥480px」，不看语言；ja / zh 的 `VOICE_INPUT_*` 文案仍是英文原文（aria 为 “Speak to type in English”）。 |
| 官方对 ja-JP 的支持 | Apple 官方「macOS Feature Availability」页把 **Japanese (Japan)** 同时列在 **Dictation: On-Device and Modeless Dictation** 和 **Dictation: Auto-Punctuation** 中。on-device `SFSpeechRecognizer` 用的就是系统听写的本机模型。 |
| 改动量 | **小升级**：主要是「上层把 locale 传下去 + 日语文案 + 日语模型不可用时的提示」，估计约 60–150 行（含单测），不换引擎、不动隐私架构。 |
| **推荐** | **对日语版开放**（符合「加小小升级就支持 → 开放」）。前提：先在 Mac 上跑一次 `macos-speech-helper gate --locale ja-JP` 并说几句日语实测；若探针不通过（例如模型缺失且无法引导），再退回「日语界面隐藏麦克风」。 |

---

## 2. 仓库现行实现核查（精确事实）

### 2.1 原生 helper：`focus-tiger/desktop/native/macos-speech-helper.swift`（693 行）

| 行 | 事实 |
|---|---|
| 7–10 | `import AVFoundation / Speech`，使用 `SFSpeechRecognizer` + `SFSpeechAudioBufferRecognitionRequest`（不是 `NSSpeechRecognizer`，也还没用 macOS 26 的 `SpeechAnalyzer`）。 |
| 12 | `let defaultLocale = "en-US"` |
| 131–137 | `onDeviceSupported(for:)`：`SFSpeechRecognizer(locale:)`，macOS 13+ 返回 `recognizer.supportsOnDeviceRecognition`；低于 13 返回 false。 |
| 156–169 | `gate` 命令：输出 locale、`onDeviceSupported`、`recognizerAvailable`、语音/麦克风授权状态。 |
| 198–206 | `transcribe`：若 `onDeviceSupported` 为 false → 直接报 `on_device_not_supported` 退出，**不转云端**。 |
| 211–219 | recognizer 不可用 → `recognizer_unavailable`。 |
| 226–235 | `contextualStrings`：产品专有名词（Yin、Samatia、Confide、Focus Circle…），与 `voiceProductLexicon.js` 保持一致。 |
| 239–244 | `requiresOnDeviceRecognition = true`、`addsPunctuation = true`（macOS 13+）；`taskHint = .dictation`（macOS 14+）。 |
| 422 | `pumpRunLoop(until:, timeoutSeconds: maxSeconds + 12)`；产品侧 `speechProvider.js:231` 以 `maxSeconds = 45` 启动，低于苹果文档所述单次约 1 分钟上限。 |
| 459, 474–475 | 结果里回写 `requiresOnDeviceRecognition: true`、`onDeviceEnforced: true`。 |
| 488–495 | **TTS（朗读）侧已有 `normalizedTtsLocaleId` 把 `ja*` 归一到 `ja-JP`**，说明同一 helper 已在日语 locale 上工作（朗读方向）。 |
| 664–669 | `--locale L` 参数已存在，gate / transcribe 都用它。 |

### 2.2 主进程 / 桥接

| 文件 | 事实 |
|---|---|
| `desktop/voiceInput/macosSpeechNative.js:299, 347` | `probeMacosOnDeviceGate(locale = 'en-US')`、`startMacosSpeechTranscribe(locale = 'en-US', ...)`，均把 `--locale` 传给 helper。helper 首次用 `swiftc` 在本机编译成 `FocusTigerSpeechHelper.app`（带 `NSSpeechRecognitionUsageDescription`）。 |
| `desktop/voiceInput/speechProvider.js:54–55` | `on_device_not_supported` → 用户提示 **“On-device English speech recognition is not available on this Mac.”**（写死 English）。 |
| `desktop/voiceInput/speechProvider.js:93` | `const locale = opts.locale || 'en-US'`；第 99 行：`allowCloudStt` 为 true 直接抛 `cloud_stt_not_implemented_in_slice0`。 |
| **`desktop/voiceInput/voiceInputIpc.js:21–23`** | **写死 `allowCloudStt: false, locale: 'en-US'`**——这是目前唯一把语言钉死的地方。 |
| `voiceInputIpc.js:36–73` | IPC `desktop:voice-input-gate / start / stop / snapshot` **都不接收 locale 参数**。 |
| `desktop/preload.js:37–44` | `getGate()` / `start()` 无参数。（对照：同文件 TTS 桥 `getGate: (locale) => ...` 已带 locale。） |
| `desktop/main.js:832–834` | `desktop:voice-input-product-allowed` = `process.platform === 'darwin'`。 |

### 2.3 渲染层

| 文件 | 事实 |
|---|---|
| `src/core/voiceInputBridge.js:46–51` | `canShowVoiceInputChrome`：桌面壳 + 有桥 + `isDesktopCompanionViewportAllowed(widthPx)`（≥480px）。**没有任何语言判断。** |
| `src/ui/VoiceInputChrome.js:190–194` | 用上面的结果决定 `root.hidden`，所以**日语界面下麦克风照常显示**。 |
| `VoiceInputChrome.js:123` | `onLocaleChange` 只刷新文案，不改变显隐。 |
| `VoiceInputChrome.js:257–261` | 点 Speak 先清空输入框再开始（与拍板的「预填修正框不清空」属另一批改动）。 |
| 已挂载位置（5 处） | `ArrivalPracticeUI.js:565`、`ConfideToYinUI.js:713`、`DailyNoticingUI.js:274`、`HelpCenterUI.js:229`、`TigerReflectionMoment.js:582`。 |

### 2.4 文案：`src/locales/{en,ja,zh}.json`

- `VOICE_INPUT_*` 共 11 个键，**en / ja / zh 三份内容完全相同，都是英文**，例如 ja.json:597 `"VOICE_INPUT_SPEAK_TO_TYPE_ARIA": "Speak to type in English"`。
- `src/locales/jaCopyGuards.js:48–51` 把 `VOICE_INPUT_*` 与 `VOICE_COMMAND_*` 列入「允许保持英文」白名单，注释写明依据是 V1 Brief 的 English-only。

### 2.5 当初为什么限英文：`docs/task-briefs/task-voice-input-v1.md`（2026-09-24）

- 拍板表：「**听写语言：仅英语。** 英日界面切换不变；日语界面用户仍用键盘。**日语听写须市场/PO 另下一句**，禁止本任务替定位做决定。」
- 场景 G：「界面仍可日本語；Speak to type 只声称英语。禁止日语 locale 下假装能听日语。」
- 「不做」清单含「日语 / 汉语听写」。
- 即：当初限英文是**产品定位上的暂缓**，不是技术上不支持日语；现在 Armstrong 已给出「支持或小升级就支持则开放」的判据。
- 隐私硬约束不变：倾诉「强制本机」，不允许注入云 STT；并禁止 `webkitSpeechRecognition`。

### 2.6 当前日语界面的实际行为（小结）

日语界面用户在 Electron 宽屏下**能看到**麦克风；点了以后按 **en-US** 本机听写。说日语会被当成英语音去识别，得到无意义的英文字母串；若该 Mac 的英文离线模型不可用，会看到英文报错 “On-device English speech recognition is not available on this Mac.”。按钮 aria 虽写 “in English”，但可见文字只是 “Speak to type”。**无论最终开放与否，这个「露出但按英文听写」的状态都不理想。**

---

## 3. 官方资料与社区反馈

### 3.1 官方

1. **Apple「macOS Feature Availability」**：<https://www.apple.com/macos/feature-availability/>
   - 「Dictation: On-Device and Modeless Dictation」列表**包含 Japanese (Japan)**（同列还有 English (United States)、Korean、Mandarin Chinese (China mainland) 等）。
   - 「Dictation: Auto-Punctuation」列表**包含 Japanese (Japan)**。
2. **Apple 支持「Dictate messages and documents on Mac」**：<https://support.apple.com/guide/mac-help/mh40584/mac> —— 可在「键盘」设置里查看普通文字听写是否在本机处理、不发送到 Siri 服务器；听写语言以 Feature Availability 页为准。
3. **`SFSpeechRecognizer`**：<https://developer.apple.com/documentation/speech/sfspeechrecognizer> —— 每个识别器只支持一种语言，创建时指定 locale；「某些语言可能需要联网」，用 `isAvailable` 判断。文档还提示「为约 1 分钟的音频时长上限做规划」。
4. **`supportsOnDeviceRecognition`**：<https://developer.apple.com/documentation/speech/sfspeechrecognizer/supportsondevicerecognition> —— 只有它为 true 时，请求的 `requiresOnDeviceRecognition` 才会生效。
5. **`addsPunctuation`**：<https://developer.apple.com/documentation/speech/sfspeechrecognitionrequest/addspunctuation> —— macOS 13.0+ 可用（与产品最低系统一致）。
6. **WWDC19「Advances in Speech Recognition」**：<https://developer.apple.com/videos/play/wwdc2019/256/> —— 引入 on-device 识别；社区据此指出 on-device 不受服务器端次数限制（<https://stackoverflow.com/questions/59117311/>）。

### 3.2 社区 / 开发者实测

| 来源 | 要点 |
|---|---|
| Apple Developer Forums 731230 <https://developer.apple.com/forums/thread/731230> | `requiresOnDeviceRecognition = true` 走的是系统听写服务；离线可用需满足：装了对应语言键盘、听写已开启、**该语言的听写模型已下载**。不满足时出现 `kAFAssistantErrorDomain Code=1101`。 |
| Apple Developer Forums 703770 <https://developer.apple.com/forums/thread/703770> | 本机模型缺失时报 `kLSRErrorDomain Code=102 "No asset installed for language=..."`；下载模型后恢复。 |
| Stack Overflow 59957368 <https://stackoverflow.com/questions/59957368/> | `supportsOnDeviceRecognition` **依 locale 而定**，且取决于该 locale 的本机模型是否已下载。 |
| issoh 技术博客（SpeechAnalyzer 日语实测）<https://www.issoh.co.jp/tech/details/8929/> | macOS 26 新 API：Intel Mac 上 `SpeechTranscriber.isAvailable = false`，但 `DictationTranscriber` 支持 20 个 locale，**含 ja-JP**；`DictationTranscriber` 用的是「系统语音输入与本机 `SFSpeechRecognizer` 相同的模型」。5 分 51 秒日语音频可完整转写。 |
| Sansan Tech Blog <https://buildersbox.corp-sansan.com/entry/2026/02/13/130000> | 日语文件转写对比：`SpeechAnalyzer` 精度明显高于 `SFSpeechRecognizer`，旧 API 有漏词。即**旧 API 能用日语，但精度不如新 API**。 |
| Qiita（SpeechAnalyzer 日语流式）<https://qiita.com/kiarina/items/ac054e60eecb410e748b> | Apple Silicon + macOS 26 上 `ja_JP` 测试 CER 0%（去标点后），但**标点不稳定**。 |
| Qiita（2018 年旧文）<https://qiita.com/syunyo/items/94f54b756083e7aca922> | 早期 iOS 上「日语离线不可用」——已过时，只能说明早期情况；现在官方列表已含日语本机听写。 |
| minto.tech（日文 Mac 听写指南）<https://minto.tech/mac-dictation-offline-not-available-fix/> | 离线听写需 macOS Ventura 13+ 与 Apple Silicon；需在系统设置「键盘 → 音声入力 → 言語」添加并下载日语。 |
| Amical <https://amical.ai/blog/does-apple-dictation-work-offline> | Apple Silicon + 语言在本机列表 + 模型已下载 → 可离线；Intel 不行。（产品 DMG 只发 arm64，Intel 风险不适用。） |
| Lipo 日语语音输入指南 <https://uselipo.com/blog/japanese-voice-typing-mac/> | Apple 自带日语听写会自动加「。」「、」；局限：同音词汉字选择不一定对（如 期間/機関），保留口语语气。 |
| PC Watch「macOS Sonoma 音声入力」<https://pc.watch.impress.co.jp/docs/column/macinfo/1550163.html> | 日英混输需**预先登记两种语言并在听写中手动切换**；说明苹果听写一次只按一种语言识别。 |
| heymumble 多语混说测试 <https://heymumble.com/blog/multilingual-dictation-mac> | 日语句中夹整句英语时，多数单一语言识别器处理不好。 |

### 3.3 对关注点的回答

- **ja-JP 是否原生支持 on-device**：官方列表表明日语属于 macOS 本机听写语言；产品目标机（Apple Silicon、macOS 13+）符合条件。但仍依赖本机已有日语听写模型。
- **是否需要用户额外开启/下载**：可能需要。若该 Mac 从未添加过日语听写语言，模型可能缺失，gate 会返回 `onDeviceSupported: false` → 现有代码报 `on_device_not_supported`。这与英文现状同理，只是日语用户更可能没装日语模型（系统语言为英文的用户）。
- **识别率 / 汉字 / 标点**：可用，但旧 API `SFSpeechRecognizer` 的日语精度不如 macOS 26 的 `SpeechAnalyzer`；同音汉字可能选错；标点基本会加但不稳定。产品定位是「Speak to type，转写后可改」，这些局限可接受。
- **模型缺失时报错**：底层可能是 1101 / LSR 102；本产品统一映射成 `on_device_not_supported`，目前提示文案写死 “English”。
- **已知 bug**：产品此前修过主线程 run loop 卡死导致空转写（`fix-voice-input-on-device-runloop`）、长句后半段覆盖前半段（`fix-voice-input-prefix-shrink`），这些修复与语言无关，日语同样受益。注意 shrink 保护阈值是「前一稿 ≥40 字符」，日语 40 字约等于英文两三句，日语长段场景下该保护触发更晚，属小风险，可在实测中观察。
- **中英日混说**：单一 locale 一次只认一种语言。日语界面按 ja-JP 识别，夹杂的英文产品名（Yin、Focus Circle 等）可能被写成片假名或音近字；`contextualStrings` 有一定加权作用。可接受，用户可手动改。

---

## 4. 工程改造评估（若对日语版开放）

| # | 改动点 | 文件 | 说明 | 量级 |
|---|---|---|---|---|
| 1 | 主进程按 UI 语言选 locale | `desktop/voiceInput/voiceInputIpc.js` | `start` / `gate` 接收 locale（白名单只允许 `en-US` / `ja-JP`，非法值回落 `en-US`）；或主进程记住当前 locale。 | 小 |
| 2 | preload 透传 locale | `desktop/preload.js` | `start(locale)`、`getGate(locale)`，参照同文件 TTS 桥已有写法。 | 极小 |
| 3 | 渲染层传当前语言 | `src/core/voiceInputBridge.js`（或 `VoiceInputChrome.js`） | `getLocale() === 'ja' ? 'ja-JP' : 'en-US'`；语言切换时下次录音生效。 | 小 |
| 4 | Swift helper | `desktop/native/macos-speech-helper.swift` | **无需改**：已支持 `--locale`。可选：失败时把底层错误域/码写进 detail 便于诊断模型缺失。 | 0 |
| 5 | 错误文案按语言 | `speechProvider.js` / `VoiceInputChrome.js` | `on_device_not_supported` 的 “English” 改为按 locale 显示；新增日语提示，例如「このMacでは日本語の音声入力（オフライン）が利用できません。システム設定 ＞ キーボード ＞ 音声入力 で日本語を追加するか、キーボードで入力してください。」 | 小 |
| 6 | 日语文案 | `src/locales/ja.json`、`jaCopyGuards.js` | `VOICE_INPUT_*` 翻成日语（如「音声で入力」），从白名单移除这些键；zh 界面若仍按英文听写可保持英文。 | 小 |
| 7 | 模型不可用降级 | 同上 | **禁止回退云端**（倾诉隐私硬约束）；只提示并引导去系统设置或改用键盘。可选：日语 gate 失败时隐藏/置灰麦克风。 | 小 |
| 8 | 产品词表 | `voiceProductLexicon.js` | 英文同音替换用 `\b` 词边界，对日语文本基本无副作用；可选后续补日语片假名写法映射。 | 0 |
| 9 | 单测 | 对应 `*.test.js` | locale 透传、白名单、日语 gate 失败提示。 | 小 |
| 10 | Mac 实测 | 本机 Mac 宽屏 Electron | 日语界面说日语 → 文字进框；断网复测；未装日语模型的 Mac 看提示。 | 小 |

- **总评估**：**小升级**，不换引擎、不引入新依赖、不动隐私架构，约 60–150 行（含测试与文案）。
- **风险**：
  1. 部分 Mac 未下载日语听写模型 → 需清晰提示（已列入 #5/#7）。
  2. 旧 API 日语精度与标点一般 → 用户可改，符合 Speak to type 定位。
  3. 语言切换后正在录音的会话：应在下次开始时取 locale，避免中途切换造成错配。
  4. 与正在进行的麦克风补齐 Batch 1–3 有文件交叉（`VoiceInputChrome.js`），建议排在 Batch 1–3 之后或合并规划，避免冲突。
- **可选后续（非必需）**：macOS 26+ 改用 `SpeechAnalyzer` / `DictationTranscriber` 提升日语精度，属中等改造，且要保留 macOS 13–15 的旧路径，首包不必做。

### 若不开放：日语模式如何处理

- 在 `canShowVoiceInputChrome` 或 `VoiceInputChrome` 显隐判断中加入「当前 UI 语言为 ja 时不显示」，覆盖全部已挂载处与后续补齐的输入框（统一在共用组件里判断，逐个挂载点不用改）。
- 若暂不隐藏，至少把可见按钮文字改为明确的 “Speak to type in English / 英語で音声入力”，避免误导。

---

## 5. 推荐结论

**推荐：对日语版开放语音录入（属「加小小升级就支持」）。**

理由：
1. 底层引擎 `SFSpeechRecognizer` 本身按 locale 工作，helper 与 Node 层已支持 `--locale`，只是最上层写死了 `en-US`。
2. 苹果官方把 Japanese (Japan) 列入 macOS 本机听写与自动标点语言；产品只发 Apple Silicon DMG、最低 macOS 13，硬件与系统条件满足。
3. 改造小、无需上云，不破坏倾诉「不出设备」的隐私约束。
4. 当初限英文是定位上的暂缓，Brief 写明「日语听写须市场/PO 另下一句」；Armstrong 这次已给出判断标准。

**开工前的一道 Mac 探针（推荐必做，约 5 分钟）**：在 Armstrong 的 Mac 上运行已编译的 helper：

    FocusTigerSpeechHelper.app/Contents/MacOS/macos-speech-helper gate --locale ja-JP

看输出 `onDeviceSupported` 是否为 true；再用

    FocusTigerSpeechHelper.app/Contents/MacOS/macos-speech-helper transcribe --locale ja-JP --max-seconds 15

说两三句日语，看 `transcript` 是否为日语。通过 → 按 §4 派小改动；不通过且无法通过引导用户下载模型解决 → 退回「日语界面隐藏麦克风」。

---

## 6. 参考链接

- Apple macOS Feature Availability：<https://www.apple.com/macos/feature-availability/>
- Apple 支持 Dictate on Mac：<https://support.apple.com/guide/mac-help/mh40584/mac>
- SFSpeechRecognizer：<https://developer.apple.com/documentation/speech/sfspeechrecognizer>
- supportsOnDeviceRecognition：<https://developer.apple.com/documentation/speech/sfspeechrecognizer/supportsondevicerecognition>
- addsPunctuation：<https://developer.apple.com/documentation/speech/sfspeechrecognitionrequest/addspunctuation>
- WWDC19 Advances in Speech Recognition：<https://developer.apple.com/videos/play/wwdc2019/256/>
- Apple Developer Forums 731230（1101 / 离线模型）：<https://developer.apple.com/forums/thread/731230>
- Apple Developer Forums 703770（No asset installed）：<https://developer.apple.com/forums/thread/703770>
- Stack Overflow 59957368：<https://stackoverflow.com/questions/59957368/>
- issoh SpeechAnalyzer 日语实测：<https://www.issoh.co.jp/tech/details/8929/>
- Sansan Tech Blog：<https://buildersbox.corp-sansan.com/entry/2026/02/13/130000>
- Qiita SpeechAnalyzer 日语流式：<https://qiita.com/kiarina/items/ac054e60eecb410e748b>
- minto.tech 离线听写：<https://minto.tech/mac-dictation-offline-not-available-fix/>
- Amical 离线听写：<https://amical.ai/blog/does-apple-dictation-work-offline>
- Lipo 日语语音输入：<https://uselipo.com/blog/japanese-voice-typing-mac/>
- PC Watch Sonoma 音声入力：<https://pc.watch.impress.co.jp/docs/column/macinfo/1550163.html>
- heymumble 多语混说：<https://heymumble.com/blog/multilingual-dictation-mac>
