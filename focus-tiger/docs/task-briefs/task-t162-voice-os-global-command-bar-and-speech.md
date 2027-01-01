# T162 · Samatia Local AI OS 全局语音与文字指令直达（3 刀） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-31` – `2026-12-31`，共 9 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t162-voice-os-global-command-bar-and-speech.md`
> **关联 Epic**：`Relates to #641（Local AI OS）`

---

## 1. 目标

构建独立于 Thought Drop 与 Help Center 的全站语音/文字指令层（三层意图路由 + 双安全等级高亮确认门控 + 顶栏轻麦与 `⌘K` + 阿寅实时语音反馈与首页初访引导）。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `d57cc0e43`（2026-12-31）：fix(t162/t163): polish retest residuals — expand collapsed highlight targets, keep summoned bar open, hotkey card display/placement, JA help matching, 420ms Thinking (#2973)
- `4dfba0062`（2026-12-31）：fix(t162): align K1-K2-K3 voice OS wiring, topbar mic, guide & manual task-status-gen (#2971)
- `d52c1e739`（2026-12-31）：Merge pull request #2970 from IhiroArmstrong/feat/t162-k3-voice-os-speech-loop
- `1e75d8a68`（2026-12-31）：Merge pull request #2969 from IhiroArmstrong/feat/t162-k2-global-voice-os-bar
- `ef9b0b186`（2026-12-31）：Merge pull request #2968 from IhiroArmstrong/feat/t162-k1-voice-os-intent-router
- `324fa4c66`（2026-12-31）：fix(t162-k3): speak guided confirmation only after the panel opens
- `5adba6e78`（2026-12-31）：feat(t162-k2): add global Voice OS bar, topbar mic entry, and confirm highlight
- `37a3966ae`（2026-12-31）：feat(voice-os): T162-K1 intent router and AppCommandRegistry
- `20a65655e`（2026-12-31）：feat(t162-k3): add Yin voice feedback loop and home first-visit guide

## 3. 实际改动文件范围（抽样自上述合并提交）

- `.github/workflows/task-status-gen.yml`
- `focus-tiger/docs/issue-entries/fix-t162-t163-retest-polish.md`
- `focus-tiger/docs/issue-entries/fix-t162-wiring-and-task-status-gen.md`
- `focus-tiger/src/core/voiceOsIntentRouter.js`
- `focus-tiger/src/ui/GlobalVoiceOsBarUI.js`
- `focus-tiger/src/ui/GlobalVoiceOsBarUI.test.js`
- `focus-tiger/src/ui/VoiceOsHotkeyPreferenceUI.js`
- `focus-tiger/src/ui/globalVoiceOsHighlight.js`
- `focus-tiger/src/ui/homeLayoutV2TopBar.js`
- `focus-tiger/src/ui/homeLayoutV2TopBar.test.js`
- `focus-tiger/src/ui/t162T163RetestPolish.test.js`
- `focus-tiger/src/ui/voiceOsFirstVisitGuide.js`
- `focus-tiger/src/ui/voiceOsGlobalHotkeyBridge.js`
- `focus-tiger/src/ui/voiceOsGlobalHotkeyBridge.test.js`
- `focus-tiger/src/ui/voiceOsK1K2K3Integration.test.js`
- `focus-tiger/src/ui/voiceOsSpeechLoop.js`
- `focus-tiger/src/ui/voiceOsSpeechLoop.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
