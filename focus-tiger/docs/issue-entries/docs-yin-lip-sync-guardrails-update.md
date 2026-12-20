---
ledger: 语音边界原则 · 嘴型同步（Lip Sync）红线修订
kind: progress
status: 待推送开 PR
updated: 2026-12-20
---

分支 `docs/yin-lip-sync-guardrails-update`，基线 `origin/develop` `9e1578821`。

2026-12-20 Armstrong 拍板：取消「永久禁止 lip-sync / 系统声永远不能由阿寅嘴部承接」旧禁令，允许探索基于 `AVSpeechSynthesizer` `willSpeakRangeOfSpeechString` 的克制嘴型同步（先做最小 PoC：Idle 闭眼打坐 → 睁眼微抬头稳定说话姿态 + 3 张临时嘴型贴片）。

- `focus-tiger/docs/PRINCIPLES.md`「语音边界原则」：加 2026-12-20 修订说明；从「永久禁止」删除 lip-sync 条目；改写预生成口型序列路径说明与人格边界第 3 条；新增「嘴型同步（Lip Sync）探索口径」与审美护栏；是否进首包待 PoC 观感后拍板。
- `focus-tiger/docs/decisions/tts-v1-decision-memo.md`：决策 2 引用块下加 2026-12-20 更新注；新增第五节记录本次修订。
- 仅文档改动，未改产品代码。
- 未同步的旧口径交叉引用（后续可另单统一）：`EMOTION_BIBLE.md` 第 387 行、`ARRIVE_MOMENT_DESIGN.md` 第 129 行、`task-briefs/task-system-tts-v1.md`、`task-briefs/task-confide-tts-v1.md`、`src/core/confideDockPlacement.js` 注释。
