# T163 · macOS 系统级全局热键 `⌘⇧Y` 免鼠标唤起语音指令 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-31` – `2026-12-31`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t163-voice-os-macos-global-hotkey.md`
> **关联 Epic**：`Relates to #641（Local AI OS）`

---

## 1. 目标

在 Electron 主进程注册系统级全局热键 `⌘⇧Y`，支持后台一键拉起 Samatia 并直接进入 T162 语音监听（不常亮麦克风隐私点、尊重 T139 静音、防热键冲突）。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `d57cc0e43`（2026-12-31）：fix(t162/t163): polish retest residuals — expand collapsed highlight targets, keep summoned bar open, hotkey card display/placement, JA help matching, 420ms Thinking (#2973)
- `fe574edca`（2026-12-31）：feat(t163): system global shortcut to summon the Voice OS command bar (#2972)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyIpc.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/package.json`
- `focus-tiger/desktop/preload.js`
- `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyIpc.js`
- `focus-tiger/desktop/voiceOsHotkey/voiceOsHotkey.test.js`
- `focus-tiger/desktop/voiceOsHotkey/voiceOsHotkeyIpc.js`
- `focus-tiger/desktop/voiceOsHotkey/voiceOsHotkeyPolicy.js`
- `focus-tiger/desktop/voiceOsHotkey/voiceOsHotkeyPrefs.js`
- `focus-tiger/docs/issue-entries/feat-t163-voice-os-global-hotkey.md`
- `focus-tiger/docs/issue-entries/fix-t162-t163-retest-polish.md`
- `focus-tiger/src/core/voiceOsIntentRouter.js`
- `focus-tiger/src/locales/slices/t163-voice-os-global-hotkey.json`
- `focus-tiger/src/ui/GlobalVoiceOsBarUI.js`
- `focus-tiger/src/ui/VoiceOsHotkeyPreferenceUI.js`
- `focus-tiger/src/ui/VoiceOsHotkeyPreferenceUI.test.js`
- `focus-tiger/src/ui/globalVoiceOsHighlight.js`
- `focus-tiger/src/ui/t162T163RetestPolish.test.js`
- `focus-tiger/src/ui/threeBreathsQuickSessionBootstrap.js`
- `focus-tiger/src/ui/voiceOsGlobalHotkeyBridge.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
