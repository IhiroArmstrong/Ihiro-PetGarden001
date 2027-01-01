# T131 · 离线耳语彩蛋与朱印禅室明信片（Vermilion-Seal Postcard） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 1 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t131-offline-whisper-easter-egg-and-postcard.md`
> **关联 Epic**：`待核对（品牌与成长纪念线）`

---

## 1. 目标

新增离线状态下的温和耳语彩蛋以及带朱印落款的禅室纪念明信片，强化温暖与可分享感。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `df954ce00`（2026-12-28）：feat(t131): offline whisper easter egg and vermilion-seal quiet room postcard (#2778)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t131-offline-whisper-and-quiet-room-postcard.md`
- `focus-tiger/src/core/audioConsumerRegistry.js`
- `focus-tiger/src/core/offlineWhisperEasterEgg.js`
- `focus-tiger/src/core/offlineWhisperEasterEgg.test.js`
- `focus-tiger/src/core/yinSceneLineSpeech.js`
- `focus-tiger/src/locales/slices/t131-offline-whisper-postcard.json`
- `focus-tiger/src/ui/customRitualSharePreviewUI.js`
- `focus-tiger/src/ui/quietRoomPostcardExport.js`
- `focus-tiger/src/ui/quietRoomPostcardExport.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
