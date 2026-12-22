---
ledger: 语音输入补齐 · Batch 2（P1）自定义仪式库编辑器标题与步骤提示语麦克风
kind: progress
status: 已打 bundle，待组批
updated: 2026-12-22
---

分支 `feat/voice-input-batch2-rituals`，基线 `origin/develop` `98d1a9b76`。依据 Ledgie 盘点 `ledgie-voice-input-accessibility-audit-2026-12-22.md` 的 B3 / B4。

## 范围
- 只改 `src/ui/CustomRitualsLibraryPanelUI.js`，新增单测 `src/ui/customRitualsLibraryPanelVoiceInput.test.js` 与本片。
- 不改 `VoiceInputChrome.js`、`ConfideToYinUI.js`；B7 分享链接导入框（`customRitualSharePreviewUI.js`）本批不做（Grokie 派单：已豁免）。

## 改动
- B3 编辑器标题框（`custom-rituals-editor-title`）：构造时挂一个 `VoiceInputChrome`，插在标题框与氛围音下拉之间，testid `custom-rituals-title-voice-input`。
- B4 每个「提示语」步骤 textarea：包一层 `.custom-rituals-library-panel__step-prompt`（纵向排列、占满行宽），麦克风放在 textarea 下方，testid `custom-rituals-step-voice-input-<index>`；实例登记在 `_stepVoiceInputChromes`。转写写入 textarea 并派发 `input`，沿用原有监听同步 `_draftSteps`。
- 门闩沿用 `VoiceInputChrome` 内部的 `canShowVoiceInputChrome`（仅 Electron macOS 且宽度 ≥ 480px 显示，听写保持 en-US）；隐藏时 `display:none`，不影响 Web / 窄屏排版。
- 防泄漏：`_renderStepsEditor()` 每次重绘前（增步、上移、下移、语言切换、重新打开编辑器）先 `destroy()` 全部旧步骤麦克风并清空数组；`_showList()`、`_showSharePreviewHost()` 离开编辑器时销毁步骤麦克风；`close()` 销毁步骤麦克风并 `reset()` 标题麦克风以停止录音；`destroy()` 销毁标题与全部步骤麦克风。

## 测试
- 新增 8 条定向单测（假 DOM，无浏览器）：标题挂载位置与门闩显隐、标题听写写入与 40 字截断、每个提示语步骤恰一只麦克风且非文字步骤没有、步骤听写同步草稿、增步 / 移动 / 语言切换后旧麦克风 destroy 次数与 resize / 状态监听不泄漏且无重复按钮、返回列表销毁步骤麦克风、关闭面板与 destroy 的收尾。
- 未跑浏览器 / Electron 实测；未标已验。
