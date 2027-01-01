# T139 · 办公室全局真静音（True Mute）与冷启动静音/语音选择 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 1 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t139-office-global-true-mute.md`
> **关联 Epic**：`待核对（音频与桌面体验线）`

---

## 1. 目标

提供一键彻底静默所有语音、钵音与背景音的全局真静音开关，并在冷启动时允许用户直接选择「静音」或「伴阿寅语音」。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `7cd019b90`（2026-12-28）：feat(audio): T139 office global true-mute and cold-start Silent / With Yin's voice choice (#2848)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t139-office-global-mute-and-cold-start-voice-choice.md`
- `focus-tiger/src/core/coldStartBrandLineSpeech.js`
- `focus-tiger/src/core/systemTtsBridge.js`
- `focus-tiger/src/core/yinRequiredLineSpeech.js`
- `focus-tiger/src/core/yinSceneLineSpeech.js`
- `focus-tiger/src/core/yinSpeaksWithYouPreference.js`
- `focus-tiger/src/locales/slices/t139-office-global-mute-voice-choice.json`
- `focus-tiger/src/ui/ColdStartGoalCardUI.js`
- `focus-tiger/src/ui/ColdStartOpeningStageUI.js`
- `focus-tiger/src/ui/coldStartVoiceChoiceUI.js`
- `focus-tiger/src/ui/officeGlobalMutePolicy.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
