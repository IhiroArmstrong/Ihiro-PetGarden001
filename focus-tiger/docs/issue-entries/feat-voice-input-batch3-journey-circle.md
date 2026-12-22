---
ledger: 全仓文字输入点麦克风语音转文字覆盖 · 批次 3（B5 成长目标、B6 圈子昵称）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# feat/voice-input-batch3-journey-circle · 语音输入 Batch 3

依据 Ledgie 只读盘点《全仓文字输入点 × 麦克风语音转文字（STT）覆盖盘点与分批改进计划》（基线 `origin/develop` `98d1a9b76`）批次 3，为两处缺失麦克风的自由文字录入点接入现有通用 `VoiceInputChrome`。不改 `VoiceInputChrome.js`、`voiceInputBridge.js`、`ConfideToYinUI.js`、`CustomRitualsLibraryPanelUI.js`（批次 1 / 2 范围），不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

基线：origin/develop 98d1a9b76。

## 改动

| 项 | 文件 | 改动 |
|---|---|---|
| B5 | src/ui/GrowthJourneyDetailUI.js | 成长目标输入框 `growth-state-goals-input` 下方、Add 按钮之前挂载 `VoiceInputChrome`（testid `growth-state-goals-voice-input`）；`_refreshGoals()` 重建前与 `close()` 时 destroy 旧实例并置空，防止 resize / locale / 桥监听泄漏。 |
| B6 | src/ui/FocusCirclePanelUI.js | 圈子昵称输入框 `focus-circle-identity-nickname` 下方、徽章选项之前挂载 `VoiceInputChrome`（testid `focus-circle-identity-voice-input`）；`openPanel()` 挂载，`closePanel()` 与 `destroy()` 时 destroy。 |
| 单测 | src/ui/voiceInputBatch3JourneyCircle.test.js | 新增 8 条：门闩放行时显示、Web 无桥时 hidden、听写写入输入框并按 maxLength（120 / 16）截断且显示截断提示、刷新 / 关闭 / 销毁后旧实例移除且 resize 监听数不增长。 |

门闩沿用 `voiceInputBridge.js` 的 `canShowVoiceInputChrome`（仅 Electron macOS 桌面壳且视口 ≥ 480px 显示），听写语言沿用主进程默认 `en-US`。

## 测试

- `node --test src/ui/voiceInputBatch3JourneyCircle.test.js` 及 GrowthJourney / FocusCircle / 语音相关定向单测
- `npm run check:bundle-prepush`
- 不跑全量单测 / 全量 E2E；Electron macOS 桌面壳真机可见性待人工终验。
