---
ledger: 麦克风语音输入补齐 · Batch 1（P0）Inner Mirror 纠正框 / 周回看变化框 + VoiceInputChrome clearOnSpeak
kind: progress
status: 跟进中
updated: 2026-12-22
---

# feat/voice-input-batch1-confide

状态：**跟进中**（未标已验；本批只跑定向单测与 `check:bundle-prepush`，未做 Electron macOS 桌面模拟点击，单测通过 ≠ 人工验收）。基线 `origin/develop` `98d1a9b76`。依据语音输入可达性审计（Ledgie 2026-12-22）B1 / B2 与 §5.1 第 2 条。只改 `src/ui/VoiceInputChrome.js`、`src/ui/ConfideToYinUI.js`，新增两份定向单测与本记录片；未动 `ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`main.js` 及其它面板文件。

## 改动

- `src/ui/VoiceInputChrome.js`
  - 新增可选参数 `clearOnSpeak`，默认 `true`：点 Speak 仍先清空输入框，已接入的 5 处行为不变。
  - `clearOnSpeak: false`：点 Speak 不清空，记录当时的文本为基准 `_captureBaseText`；Stop 后把识别结果接在基准文本之后。拼接规则由新导出的 `joinVoiceBaseAndTranscript(base, spoken)` 处理：基准为空或仅空白时只写识别结果；基准末尾已有空白 / 换行时直接拼接；否则中间补一个空格。
  - 识别结果仍经 `applyVoiceTranscriptToField` 走同一套产品词表修正与 trim（在临时字段上执行），再合并写回并触发 `input` 事件；合并后按 `maxLength` 截断，截断时照常显示截断提示。
  - 每次写入都从 Speak 时记录的基准重新拼接，重复写入不会重复追加；未识别到语音或启动失败时基准文本保持不变。
- `src/ui/ConfideToYinUI.js`
  - Inner Mirror「纠正」预填框：外包一层 `innerMirrorCorrectVoiceSlot`，挂 `VoiceInputChrome`（testid `inner-mirror-correct-voice-input`，`clearOnSpeak: false`）。新增 `_setInnerMirrorCorrectInputHidden()` 统一切换输入框与外层的显隐，框隐藏时同时 `reset()` 该麦克风。
  - 周回看「变化」框：在周面板组装完成后挂 `VoiceInputChrome`（testid `inner-mirror-change-voice-input`，默认 `clearOnSpeak: true`），位置在变化框与其保存按钮之间；周面板本身隐藏时麦克风随之隐藏；保存成功后 `reset()`。
  - 两处都复用 `VoiceInputChrome` 自带的 `canShowVoiceInputChrome` 门控（仅 Electron 桌面壳且宽度 ≥ 480px），听写语言沿用 `en-US`。
  - 生命周期：两处输入框只在构造时创建一次，不重建，因此各只挂一个实例；打开面板、`_hideInnerMirrorActions()`（关闭面板时也会调用）时 `reset()`；`destroy()` 时对两个实例调用 `destroy()` 并置空。

## 单测

- `src/ui/VoiceInputChrome.clearOnSpeak.test.js`（新增，14 条）：拼接规则；默认 / 显式 `true` 清空覆盖；`false` 保留预填并补空格、末尾空白 / 换行、空基准、无识别 / 启动失败不破坏原文、重复写入不重复、第二次 Speak 继续追加、`maxLength` 截断提示。
- `src/ui/ConfideToYinUI.innerMirrorVoiceInput.test.js`（新增，5 条）：门控开启时两处挂载及 `clearOnSpeak` 取值、纠正框与外层同步显隐、无桌面桥 / 窄屏时麦克风隐藏、多次隐藏与重开不重复挂载、`destroy()` 移除两个麦克风。

## 已知限制 / 待确认

- 纠正框预填原文后语音是「追加」在原文之后，不是替换；审计 §5.4 第 5 条（是否允许清空预填原文）仍待 Armstrong 拍板。
- 同一面板内主输入麦克风与 Inner Mirror 麦克风共用一个桌面语音桥；若一处正在录音时点另一处 Speak，桥的行为未在本批改动，需桌面端验证。
- 麦克风只在 Electron macOS 宽屏显示，Web `/?product=1` 看不到，属平台门控。
