---
ledger: T152-K1 · Personal Ritual Builder 核心积木扩展（grounding + reflection）
kind: progress
status: 待合入
updated: 2026-12-29
---

# feat/t152-k1-custom-ritual-grounding-reflection（2026-12-29，Asia/Shanghai）

分支 `feat/t152-k1-custom-ritual-grounding-reflection`，基线 `origin/develop` @ `aa6ff1768`。只改 `focus-tiger/src/core/customRitual/*`，不接 UI。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动

| 文件 | 说明 |
|---|---|
| `customRitualSchema.js` | `CUSTOM_RITUAL_STEP_KINDS` 增加 `grounding` / `reflection`；加载与写入归一化 |
| `customRitualPlayback.js` | grounding 计时、暂停/继续/跳过；reflection 等待提交或跳过；`onReflectionSubmit` 钩子 |
| `customRitualPlaybackController.js` | 暴露 `submitReflection` / `skipReflection` / `skipStep` / `pause` / `resume`；`deps.onReflectionSubmit`；未开启 `interactiveReflection` 时自动跳过 reflection |
| `customRitualPlaybackHud.js` | 仅在对应 handler 已接线时显示 grounding 跳过、暂停/继续、reflection 输入/保存/跳过 |
| `customRitualFileIoAndSort.js` | `.samatia-practice.json` 导入导出支持两种新步骤；按时长排序计入 grounding |
| `customRitualSharePayload.js` | 分享载荷放行并按字段白名单复制 grounding / reflection |
| `customRitualPracticeCredit.js` | grounding 与 silence 同样计入有效时长；reflection 计 0 |
| `customRitualsLibraryEditorLogic.js` | `defaultStepForKind` 支持新类型；编辑器「添加步骤」仍只列原 4 种（编辑器 UI 尚无新类型字段控件，留给后续接线） |
| `customRitualGroundingReflectionT152K1.test.js` | 新增定向单测 |

## 设计口径

- **grounding**：`{ kind: 'grounding', durationSec, text? }`。本地加载缺省 / 非法时长回落 60 秒，上限 86400；`text` 为可选引导语（去标签、截到 120 字）。文件导入导出沿用「时长不静默默认」规则，`durationSec` 必须是 1..86400 的整数。播放按计时步进，支持暂停 / 继续 / 跳过本步。
- **reflection**：`{ kind: 'reflection', text?, durationSec? }`。`text` 为可选提示语；`durationSec` 可选倒计时（上限 3600），到时按跳过自动前进；不设倒计时则等待提交或跳过。提交空文本视为跳过。用户写下的那句话不写进仪式定义。
- **不阻塞完成**：跳过、空提交、提交都正常前进到完成并照常记账。当前播放宿主（`customRitualsLibraryIdleSurface.js`）尚未接 reflection 控件，因此控制器默认（`interactiveReflection !== true`）遇到 reflection 自动按跳过前进，避免卡住；后续 UI 接线时传 `interactiveReflection: true` 即等待用户。
- **回调钩子**：`onReflectionSubmit({ text, step, stepIndex, ritualId, skipped, completedAt })`，playback hooks 与 controller deps 均可订阅，供 T146 Clarity Moments 使用。钩子缺席或抛错都不影响播放与完成；跳过时 `skipped: true`、`text: ''`。
- **记账**：grounding 按计划时长计入有效秒数（与 silence 一致）；reflection 无论写没写、有没有倒计时都计 0 秒，不虚增分钟。提前离开仍不记账。
- **向后兼容**：原 4 种步骤（breath / silence / bell / prompt）的存储、文件导入导出、分享载荷与播放路径不变，单测锁定原样往返。

## 已知后续（不在本刀范围）

- 编辑器 UI、HUD 新控件的宿主接线、`grounding` / `reflection` 的 EN/JA/ZH 文案键（本刀 HUD 新按钮暂用英文 Skip / Pause / Save，且只在 handler 接线后出现）。
- 营销站分享落地页 `marketing-site/share.js` 目前只展示原 4 种步骤，含新步骤的分享在该页会略过这两步的展示。
