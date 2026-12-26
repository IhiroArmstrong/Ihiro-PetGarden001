# 全仓文字输入点 × 麦克风语音转文字（STT）覆盖盘点与分批改进计划

- 盘点日期：2026-12-22（Asia/Shanghai）
- 盘点方式：只读。未改仓库文件、未切分支、未拷贝整仓（只把 `origin/develop` 的 `focus-tiger/src`、`focus-tiger/docs`、`focus-tiger/desktop`、`marketing-site`、`docs` 用 `git archive` 导出到临时目录 `/tmp/va` 供逐行核对）。
- **基线 commit：`origin/develop` = `98d1a9b76`**（2026-12-22 12:08 +0800，Merge PR #2409）。共享主仓 `/workspace/samatia-develop` 工作树 HEAD 为 `d31dc5d94`，比 `origin/develop` 落后 4 个提交；已执行 `git fetch origin develop`（未动工作树），全部盘点以 `origin/develop` 为准。落后的 4 个提交涉及 `TodayDirectionOptionsBannerUI.js`、`flowerBlowWelcomeCopy.js` 等，均不含新增输入框。
- 触发：Armstrong 2026-12-22 重申硬规矩——系统内所有允许用户文字录入的地方，都必须提供麦克风按钮支持语音转文字，照顾残障人士、视力不清的老年人及打字不便的用户。

---

## 0. 总览

| 项目 | 数量 |
|---|---|
| 产品代码中创建的 `<input>` / `<textarea>` 控件总数（`focus-tiger/src`，不含测试、不含选择器字符串） | **72** |
| 其中可文字录入的控件（text / email / password / textarea） | **30** |
| 　A. 已挂麦克风（`VoiceInputChrome`） | **5** |
| 　B. 缺失麦克风的自由文字录入点（建议补齐） | **7**（P0 ×2、P1 ×4、P2 ×1） |
| 　B′. 缺失麦克风的结构化录入点（邮箱 / 验证码 / 口令 / 邀请码，有争议，待拍板） | **17**（其中 2 个在未被产品引用的 `YinArtCollectionPanelUI.js`） |
| 　C1. 只读展示框（不可录入） | **1** |
| 非文字控件（checkbox 27、radio 5、range 4、file 2、time 3、number 1） | **42** |
| `contentEditable` 实际使用 | **0**（仅 3 处是键盘/右键菜单的选择器字符串） |
| `window.prompt()` 用户输入 | **0**（命中的 `session.prompt()` / `chat.prompt()` 是本机 AI 模型推理调用） |
| 官网 `marketing-site/`、`focus-tiger/cloud/`、`focus-tiger/ui-kit/` 中的输入框 | **0** |

> 平台前提（重要）：现有麦克风**只在 Electron macOS 桌面壳 + 视口宽度 ≥ 480px 时显示**。浏览器 Web 版（含浏览器打开 `/?product=1`）即使是已挂麦克风的 5 处也不显示麦克风。详见第 1 节。

---

## 1. 现有语音转文字 / 麦克风实现

### 1.1 可复用组件

| 文件 | 作用 |
|---|---|
| `focus-tiger/src/ui/VoiceInputChrome.js`（442 行） | 通用「Speak to type」麦克风控件。构造参数 `{ textarea, mountParent, mountBefore, testIdPrefix, onInputApplied, onTranscriptCommitted }`，`textarea` 可传 `HTMLTextAreaElement` 或 `HTMLInputElement`。渲染「🎙 Speak to type」按钮、录音时的音量条与 Stop 按钮、Listening / Transcribing 状态、错误提示、超长截断提示。点 Speak 会先清空输入框（`_clearFieldForNewCapture`，第 257–261 行），转写结果**替换**输入框内容，用户可改、可 Speak again。`destroy()` / `reset()` 负责收尾。 |
| `focus-tiger/src/core/voiceInputBridge.js` | 渲染进程桥。`getVoiceInputBridge()` 取 `desktopShell.voiceInput`；`canShowVoiceInputChrome()`（第 48–52 行）= 桌面壳 `isDesktop` **且** 有 voiceInput 桥 **且** 视口宽度 ≥ `DESKTOP_COMPANION_WIDE_MIN_PX`（`desktopCompanionGate.js:15`，值为 480）；`applyVoiceTranscriptToField()` 负责写入并按 `maxLength` 截断；`applyVoiceProductLexicon` 做产品词纠偏。 |
| `focus-tiger/desktop/voiceInput/macosSpeechNative.js`、`speechProvider.js`、`voiceInputIpc.js`；`focus-tiger/desktop/native/macos-speech-helper.swift` | 主进程调用 macOS 本机 Speech 做**设备端**识别（不上传音频）。默认语言 `en-US`（`voiceInputIpc.js:22`、`speechProvider.js:93`）。 |
| `focus-tiger/src/ui/VoiceCommandChrome.js` | 另一只麦克风：专注时长选择器 / 坐中调整的**语音命令**麦（STT → 规则解析 → 开始专注），不是填输入框用，不计入文字输入覆盖。觉察卡上的麦克风图标只是说明入口，不录音。 |

### 1.2 行为要点

- **Web 与 Electron**：`voiceInputBridge.js` 文件头注释写明「Web builds have no bridge; helpers must no-op」。Web 没有桥，`canShowVoiceInputChrome` 返回 false，麦克风整体隐藏。Brief `focus-tiger/docs/task-briefs/task-voice-input-v1.md` 明确禁止 Chrome `webkitSpeechRecognition`（Electron 上常出境）。
- **语言**：V1 Brief 拍板「听写语言：仅英语」，按钮 `aria-label` 为 “Speak to type in English”；`VOICE_INPUT_*` 文案在 en / ja / zh 三份 locale 中目前都是英文原文。
- **无障碍与 i18n**：已有 `aria-label`（`VOICE_INPUT_SPEAK_TO_TYPE_ARIA` / `VOICE_INPUT_SPEAK_AGAIN_ARIA` / `VOICE_INPUT_STOP_ARIA`），并随 `onLocaleChange` 更新；`data-testid` 前缀可按挂载点区分（如 `confide-voice-input`、`arrival-voice-input`）。
- **结论**：项目**已有可复用的通用麦克风组件 `VoiceInputChrome`**，新增输入框只需实例化并挂到输入框旁，不需要重写 STT 逻辑。符合 V1 Brief 架构要求：「全产品共用一层输入能力……禁止每个输入框各自接一遍麦克风」。

### 1.3 仓库内历史口径（与本次新规矩的关系）

- `focus-tiger/docs/task-briefs/task-voice-input-v1.md`（2026-09-24 拍板）：首发只挂三处——倾诉 Confide、Arrival Choose 手写意图、Reflection Q1–Q3；「图标点选意图、搜索、标签、设置、反馈、其它框不进 V1」；壳「仅 Electron / macOS DMG，Web / PWA / 窄屏抽屉不露出麦克风」；听写仅英语。
- 之后 Help Center 问句框、Daily noticing 输入框也接入了同一组件（Daily noticing 为 M-30，见 `focus-tiger/docs/issue-entries/fix-5173-f16-m30-m32-q40.md:19`）。
- `focus-tiger/docs/qa/ux-root-cause-audit-2026-12-14.md:64` 与 `docs/issue-entries/docs-handtest-2026-12-14-5173-batch.md:123`：曾记录「麦克风只接了 4 处，Daily noticing 等 5 处自由文本没接」。
- Armstrong 2026-12-22 的新规矩把范围扩大到「所有允许用户文字录入的地方」，**覆盖了 V1 的「其它框不进 V1」限制**；但 V1 的「仅 Electron macOS」「仅英语」两条是否随新规矩放开，仓库内没有新的拍板记录，需要 Armstrong 确认（见 D 节待拍板项）。

---

## 2. A 类：已有麦克风语音输入（5 处）

| # | 模块 / 页面 | 字段用途 | 文件:行（创建 / 挂载） | 形式 | 麦克风实现 |
|---|---|---|---|---|---|
| A1 | 倾诉 Confide to Yin | 倾诉正文输入 | `src/ui/ConfideToYinUI.js:701` / 挂载 `:713` | `<textarea>`，maxLength 280，testid `confide-to-yin-input` | `VoiceInputChrome`，testid `confide-voice-input`；转写完成后自动发送 |
| A2 | Arrival 开始前选择「Write your own」 | 手写本次练习意图 | `src/ui/ArrivalPracticeUI.js:512` / 挂载 `:565` | `<input type="text">`，id `arrival-choose-typed-input` | `VoiceInputChrome`，testid `arrival-voice-input` |
| A3 | Reflection 练习后回顾 Q1–Q3 | 回顾回答 | `src/ui/TigerReflectionMoment.js:518` / 挂载 `:582` | `<input type="text">` | `VoiceInputChrome`，testid `reflection-voice-input`；末题回声停留时输入框只读并 reset 麦克风（`:1038–1042`） |
| A4 | Help Center 帮助中心提问 | 向帮助中心提问 | `src/ui/HelpCenterUI.js:144` / 挂载 `:229` | `<input type="text">`，testid `help-center-ask-input` | `VoiceInputChrome`，testid `help-center-voice-input`；转写完成后自动提交 |
| A5 | Daily noticing 每日觉察 | 写下今日觉察 | `src/ui/DailyNoticingUI.js:266` / 挂载 `:274` | `<textarea>`，testid `daily-noticing-input` | `VoiceInputChrome`，testid `daily-noticing-voice-input`（M-30 补接） |

以上 5 处均受同一门闩限制：**只在 Electron macOS 桌面壳且宽度 ≥ 480px 时可见**。

---

## 3. B 类：缺失麦克风的自由文字录入点（7 处，建议补齐）

| # | 优先级 | 模块 / 页面 | 字段用途 | 文件:行 | 形式 | 备注 |
|---|---|---|---|---|---|---|
| B1 | **P0** | 倾诉 Confide → Inner Mirror「纠正」 | 用户修改已被记下的那句话 | `src/ui/ConfideToYinUI.js:519` | `<textarea>`，rows 2，maxLength 280，testid `inner-mirror-correct-input`；默认 hidden，点「纠正」后显示并**预填原文**（`:1959–1963`） | 与已有麦克风的倾诉主输入在同一面板。注意：现有 `VoiceInputChrome` 点 Speak 会清空输入框，预填的原文会被清掉，需改为「替换前保留 / 追加」或接受覆盖（见 D 节） |
| B2 | **P0** | 倾诉 Confide → Inner Mirror 周回看「变化」 | 用户写下这一周的变化 | `src/ui/ConfideToYinUI.js:564` | `<textarea>`，rows 2，maxLength 280，testid `inner-mirror-change-input` | 同上，同一文件同一面板，建议与 B1 一起改 |
| B3 | **P1** | 自定义仪式库 · 编辑器 | 仪式标题 | `src/ui/CustomRitualsLibraryPanelUI.js:161` | `<input type="text">`，maxLength 40，testid `custom-rituals-editor-title` | 短文本 |
| B4 | **P1** | 自定义仪式库 · 编辑器 | 每个「提示语」步骤的文字（可有多步，逐步重复渲染） | `src/ui/CustomRitualsLibraryPanelUI.js:1000` | `<textarea>`，rows 2，maxLength 120 | 每行步骤一个输入框，行内空间较紧；建议每行一个紧凑麦克风或整行下方挂载 |
| B5 | **P1** | 成长旅程详情 · 成长目标 | 新增一条成长目标 | `src/ui/GrowthJourneyDetailUI.js:611` | `<input type="text">`，maxLength 120，testid `growth-state-goals-input` | 输入框旁有「添加」按钮，同一行空间有限 |
| B6 | **P1** | Focus Circle 专注圈 · 身份 | 圈子昵称 | `src/ui/FocusCirclePanelUI.js:89` | `<input type="text">`，maxLength 16（`focusCircleIdentity.js:27`），testid `focus-circle-identity-nickname` | 昵称可能含专有名词，识别后需允许用户修改 |
| B7 | **P2** | 自定义仪式 · 分享链接导入 | 粘贴别人分享的仪式链接 | `src/ui/customRitualSharePreviewUI.js:134` | `<input type="text">`，testid `custom-rituals-share-import-input` | 内容是 URL，通常靠粘贴；语音念 URL 容易出错，但仍属文字录入，按新规矩列入，优先级最低 |

### B′ 结构化录入点（缺失麦克风，有争议，待产品 / Grokie 复核）

这些框允许键盘输入字符，按「所有允许用户文字录入的地方」字面也算；但内容是邮箱、数字验证码、口令、邀请码，语音识别准确率低，口令朗读还有旁人听到的隐私风险。**建议列为待拍板，不直接并入必补清单。**

| # | 模块 | 字段 | 文件:行 | 形式 | 争议理由 |
|---|---|---|---|---|---|
| S1 | 邮箱恢复练习记录 | 邮箱 | `src/ui/EmailJourneyRestorePanelUI.js:124` | email | 邮箱含 @ / . ，语音易错；发码后变只读（`:446`） |
| S2 | 同上 | 一次性验证码 | `:130` | text，inputMode numeric，one-time-code | 数字码，通常从邮件复制 |
| S3 | 同上 | 备份口令 | `:137` | password | 朗读口令有泄露风险 |
| S4 | 同上 | 确认口令 | `:144` | password | 同上 |
| S5 | Journey Log 备份 | 邮箱 | `src/ui/JourneyLogUI.js:126` | email | 同 S1 |
| S6 | Journey Log 备份 | 验证码 | `:132` | text，numeric | 同 S2 |
| S7 | 会员解锁 | 邮箱 | `src/ui/MembershipUnlockUI.js:155` | email | 同 S1 |
| S8 | 会员解锁 | 验证码 | `:170` | text，numeric，maxLength 6 | 同 S2 |
| S9 | Sanctuary 解锁 | 邮箱 | `src/ui/SanctuaryUnlockUI.js:142` | email | 同 S1 |
| S10 | Sanctuary 解锁 | 验证码 | `:157` | text，numeric，maxLength 6 | 同 S2 |
| S11 | 打赏 Tip Jar | 邮箱（找回打赏） | `src/ui/TipJarUI.js:150` | email | 同 S1 |
| S12 | 邮件订阅 Newsletter | 邮箱 | `src/ui/NewsletterCaptureUI.js:97` | email | 同 S1 |
| S13 | 艺术收藏 Art Collection | 邮箱 | `src/ui/ArtCollectionPanelUI.js:86` | email | 同 S1 |
| S14 | Yin's Art Collection | 登录邮箱 | `src/ui/YinArtCollectionPanelUI.js:107` | email | 同 S1；且该组件在 `origin/develop` 产品代码中**没有任何引用**（只被测试和文档提到），疑似未挂载 |
| S15 | Yin's Art Collection | 登录验证码 | `:115` | text，numeric | 同 S2、S14 |
| S16 | Focus Circle | 加入邀请码 | `src/ui/FocusCircleControlsUI.js:62` | text，maxLength 6 | 短码，通常复制粘贴 |
| S17 | Focus Circle | Beside 加入码 | `src/ui/FocusCircleControlsUI.js:136` | text，maxLength 8 | 同上 |

---

## 4. C 类：豁免 / 非自由文字录入（供人工核对）

### C1 只读展示
| 模块 | 字段 | 文件:行 | 理由 |
|---|---|---|---|
| 自定义仪式 · 分享 | 生成的分享链接 | `src/ui/CustomRitualsLibraryPanelUI.js:262` | `type="text"` 但 `readOnly = true`（`:264`），只用于展示和复制，用户不录入 |

### C2 非文字控件（42 个）
| 类型 | 数量 | 位置（文件:行） |
|---|---|---|
| checkbox | 27 | AlwaysOnTopPreferenceUI:61；AmbientSoundscapeUI:344, 397, 438；ConfideToYinUI:333, 1242；DeskStartPreferenceUI:128；FocusCirclePanelUI:182；FocusCoinsPanelUI:659；GrowthJourneyDetailUI:599；HealthShortcutLogPreferenceUI:60；InAppNotificationCenterUI:169；InputRhythmPreferenceUI:65；JourneyLogUI:141；LocalPracticeDataUI:136；MindflowNebulaPreferenceUI:57；OnboardingHintsUI:2620, 2676, 2708；PracticeStudyConsentPanelUI:166；PresenceFieldPreferenceUI:58；QuietTogetherPanelUI:68；ReminderPreferenceUI:158, 273；SystemTtsPreferenceUI:58；WorkEndPreferenceUI:132；eveningPracticeFactsControls:68 |
| radio | 5 | FocusCirclePanelUI:107；LanguagePreferenceUI:230；ReminderPreferenceUI:245, 258；YinPersonalMemoryUI:85 |
| range | 4 | AmbientSoundscapeUI:280, 320（音量）；presenceFieldSession.js:276, 289（调试面板，见 C3） |
| file | 2 | AmbientSoundscapeUI:242（上传音频）；LocalPracticeDataUI:45（导入本地数据） |
| time | 3 | DeskStartPreferenceUI:143；ReminderPreferenceUI:173；WorkEndPreferenceUI:147 |
| number | 1 | CustomRitualsLibraryPanelUI:1022（步骤秒数 / 轮数，`_numberField` 复用）。数字可用键盘输入，若拍板「结构化录入也要麦克风」，此项一并考虑 |
| `<select>` | 5 | AmbientSoundscapeUI:374；CustomRitualsLibraryPanelUI:167, 178, 983；FiveMomentsCompassUI:459。下拉选择，不是文字录入 |

### C3 实验室 / 调试 / 探针 / 测试（不计入产品缺口）
- `src/effects/presence-field/presenceFieldSession.js:276, 289`：`presence-field-debug` 调试面板的 2 个 range，仅 URL 带 `debug` 时创建（`:149`），且为滑杆。
- `desktop/voiceInput/voice-input-probe.html:106`：语音探针页的只读 textarea。
- `desktop/companion/*.js`、`desktop/scripts/l0-*-probe.js` 中的 `session.prompt()` / `chat.prompt()`：本机 AI 推理调用，不是浏览器输入框。
- 测试文件：命中 2 处（`promptFamilyForModelPath.test.js:175`、`productKeyboardShortcuts.test.js:16`），均为测试代码。
- `src/core/electronIdleContextMenu.js:23`、`src/core/productKeyboardShortcuts.js:33`、`src/ui/glassCardDeck.js:60`：只是 `[contenteditable="true"]` 选择器字符串，产品中没有实际的 contentEditable 录入区。
- 官网 `marketing-site/` 全部 HTML 无 `<input>` / `<textarea>` / `<form>`；`focus-tiger/cloud/` 为后端 Worker；`focus-tiger/ui-kit/` 无输入控件。

---

## 5. D 类：改进实施计划（供 Grokie 核对后分流给 Fixie）

### 5.1 统一复用方案
1. **直接复用 `VoiceInputChrome`**，不新写 STT 逻辑。每个缺失输入框按现有 5 处的写法实例化：`new VoiceInputChrome({ textarea: 输入框, mountParent, mountBefore, testIdPrefix, onInputApplied })`，并在面板关闭 / 重绘时调用 `destroy()`。
2. 可选的小增强（一个前置小改，放在第 1 批）：给 `VoiceInputChrome` 增加可选参数 `clearOnSpeak`（默认 `true`，保持现有 5 处行为不变）。B1 Inner Mirror「纠正」框预填了原文，若沿用默认会在点麦克风时清空原文，建议该处传 `false` 或改为追加。
3. 动态重复渲染的输入框（B4 仪式步骤 textarea）在每次 `_renderStepsEditor()` 重建时要销毁旧的 chrome，避免残留。
4. **防回归守卫**：新增 `focus-tiger/scripts/check-voice-input-coverage.js`（+ 自测），扫描 `src/ui/**` 中创建的文字类输入框（text / search / email / 无 type 的 input / textarea / contentEditable），要求同文件出现 `VoiceInputChrome` 挂载，或在白名单中登记豁免理由（只读、结构化待拍板项等）。接入 `package.json` 的 `test:smoke` 同类 lint 链，防止以后新增输入框再漏麦克风。

### 5.2 分批（3 个零冲突批次 + 1 个守卫，可并行）

| 批次 | 范围 | 涉及文件 | 预估改动 | 说明 |
|---|---|---|---|---|
| 批次 1（P0） | B1、B2 Inner Mirror 两处 + `clearOnSpeak` 可选参数 | `src/ui/ConfideToYinUI.js`、`src/ui/VoiceInputChrome.js`（仅加可选参数）、对应单测 | 约 40–80 行 | 同一面板内，和已有倾诉麦克风共存；需确认两个 chrome 不同时录音（共用同一个桥） |
| 批次 2（P1/P2） | B3、B4、B7 自定义仪式库 | `src/ui/CustomRitualsLibraryPanelUI.js`、`src/ui/customRitualSharePreviewUI.js`、对应单测 | 约 60–120 行 | 同模块合并成一个主题包，一个 PR |
| 批次 3（P1） | B5 成长目标、B6 圈子昵称 | `src/ui/GrowthJourneyDetailUI.js`、`src/ui/FocusCirclePanelUI.js`、对应单测 | 约 40–80 行 | 两个文件互不相关，可同一修复 Bot 同分支完成 |
| 批次 4（守卫） | 覆盖检查脚本 | 新增 `scripts/check-voice-input-coverage.js` 及自测、`package.json` 脚本 | 约 80–150 行 | 建议在批次 1–3 合入后启用为硬门禁，否则会先把现存缺口判红；或先以「已知缺口白名单」方式启用 |

批次 1–3 修改的文件互不重叠，可并行出 `.bundle`。每批出包前按纪律跑仓库级轻量 PR 门禁预检。

### 5.3 验收标准
- 代码：每个 B 类输入框旁有 `VoiceInputChrome`，testid 可区分；关闭 / 重绘面板后无残留 chrome、无重复监听。
- 现有 5 处（A1–A5）行为不变；`clearOnSpeak` 默认值不改变旧行为。
- 单测：`npm run test:smoke` 通过；新增覆盖守卫通过。
- 模拟点击（**Electron macOS 桌面壳**，`/?product=1`，宽屏）：
  1. 打开倾诉 → Inner Mirror「纠正」：出现麦克风；点麦克风说话后文字进入纠正框；预填原文是否被清空符合拍板结果。
  2. 倾诉 → Inner Mirror 周回看「变化」：出现麦克风，说话后文字进入输入框，可修改后保存。
  3. 自定义仪式编辑器：标题框、每个提示语步骤框旁有麦克风；增删步骤、上下移动后麦克风不重复、不残留。
  4. 自定义仪式分享导入框：有麦克风（若拍板纳入）。
  5. 成长旅程详情目标输入框、Focus Circle 昵称框：有麦克风，识别结果不超过 maxLength 且出现截断提示。
  6. 已有 5 处麦克风仍正常显示、录音、停止、填字。
- 注意：在**浏览器**里打开 `/?product=1` 时，按现有门闩所有麦克风都不显示，这不是本批回归，而是平台限制（见 5.4）。

### 5.4 待 Armstrong / Grokie 拍板的问题
1. **Web 版怎么办（推荐：首包先保证 Electron macOS 桌面版全覆盖，Web 版另议）**：现有 STT 依赖 macOS 本机 Speech 与桌面桥，Web 没有桥；V1 Brief 又禁止 `webkitSpeechRecognition`。若新规矩也要求 Web 版有麦克风，需要另做 Web 端 STT 方案（涉及隐私与是否上云），工作量明显更大。
2. **结构化录入（B′ 17 处）是否也要麦克风（推荐：邮箱、验证码、邀请码暂不加；口令明确不加，避免朗读泄露）**。
3. **听写语言（推荐：维持仅英语，待市场 / PO 决定日语、中文听写）**：V1 拍板仅英语，日语界面用户仍用键盘。新规矩面向的残障与老年用户若主要说中文 / 日语，需要决定是否扩展识别语言。
4. **B7 分享链接导入框**是否纳入（推荐：纳入但放最后一批，成本很低）。
5. **Inner Mirror 纠正框**点麦克风时是否允许清空预填原文（推荐：不清空，改为替换前提示或追加）。

---

## 6. 扫描方法（可复核）
- 关键词全量搜索：`<input`、`<textarea`、`contenteditable`、`contentEditable`、`createElement('input'`、`createElement("input"`、`createElement('textarea'`、`createElement("textarea"`、`prompt(`、`designMode`、`role="textbox"`、`innerHTML` 拼接输入框。
- 对每个命中点向后读取 8 行确认 `.type`，再逐个打开上下文确认用途、是否只读、是否挂载 `VoiceInputChrome`。
- 反向核对：搜索 `VoiceInputChrome` 的全部引用，确认只有 A 类 5 个文件挂载。
