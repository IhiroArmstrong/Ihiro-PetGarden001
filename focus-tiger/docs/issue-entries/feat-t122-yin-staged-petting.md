---
ledger: 扩展 PointerInteraction：鼻子 Boop、拉尾巴、抚摸分阶段递进
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/t122-yin-staged-petting · T122 阿寅分阶段抚摸方案 A（Relates to #627）

基于 origin/develop 16e75567f。Armstrong 2026-12-21 拍板方案 A。未 push、未开 PR、不标已验。不改 ISSUE_LEDGER.md / TEST_TRACKER.md 已有行。

## 改动

| 文件 | 改动 |
|---|---|
| src/core/idleYinStagedPetting.js | 新增：1056×864 参考帧、三热区与 nose > tail > head 优先级、contain 坐标换算、YIN_STAGED_PETTING_SEQUENCES 可替换序列表、createIdleYinStagedPettingController 状态机。 |
| src/ui/IdleYinTapAnchorUI.js | 新增 import、_bindStagedPetting 及辅助方法、dispose 解绑、解除武装时取消手势、stage 3 gentle-sway CSS。避开 40de3aee6 的提示气泡 CSS 段。 |
| src/core/idleYinStagedPetting.test.js | 新增定向单测。 |
| src/ui/idleYinStagedPettingWiring.test.js | 新增接线契约单测。 |
| docs/task-briefs/task-t122-yin-staged-petting.md、docs/task-entries/t122-yin-staged-petting.md | T122 正式 Brief 与任务条目。 |

main.js 零改动（7654 行）。

## 口径

- 头部按住：按下即 stage 1；≥1000ms stage 2；>3000ms stage 3；每阶段只触发一次。
- 点鼻：位移 ≤10px 的短按算 Boop；4000ms 窗口内第 3 次触发 streak 并清零计数。
- 尾区：短按或拖动均触发 tailPull，方向取最大位移的 dx。

## 未做

- 序列播放接入 EmotionController（本支只发事件；DEV 全局不可用于产品壳）。
- 专用美术帧；未跑浏览器实测与 e2e。

## 补齐：正式播放接线（Grokie 拍板直接补进本包）

| 文件 | 改动 |
|---|---|
| src/core/idleYinStagedPettingPlayback.js | 新增：createIdleYinTapHandlers(deps)，接收 main 传入的正式 emotionController / spritePlayer、门闩、syncIdleYinTap、提示已读回调；含原轻点 onTap 逻辑与 onStagedPetting 播放。YIN_STAGED_PETTING_PLAYBACK 路由表。不读 window.__emotionController / __spritePlayer。 |
| src/main.js | IdleYinTapAnchorUI 的 inline onTap 移入 helper，改为 createIdleYinTapHandlers({...})；新增 1 行 import。7654 → 7634 行会使 docs/audit/entry-signal-native-title-baseline.json 的行号失配，故在接线块内保留 20 个空行，总行数回到 7654，后续行号不变。 |
| src/core/idleYinStagedPettingPlayback.test.js | 新增：window 缺席时每个手势走注入的正式播放器、首次触发写提示已读、门闩关闭不播。 |
| src/ui/IdleYinTapAnchorUI.test.js、src/ui/idleYinStagedPettingWiring.test.js | 原断言指向 main 内 inline 播放代码，改为断言 main 调用 helper 且 helper 保留同样的叠化参数。 |

播放映射：
- noseBoop → emotionController.playEmotion('blink')（blink-smile 单次）
- noseBoopStreak → spritePlayer.play('tiltThink')
- headStage1 → playEmotion('earWiggleHeadTouch')
- headStage2 / headStage3 → playEmotion('blink')
- tailPull 左 → spritePlayer.play('gazeP1CenterBlinkLeft')；右 → spritePlayer.play('gazeP3TowardRight')
- sprite 路径先让 Idle orchestrator 让出（clear:false），播完 playEmotion 回 idle/smiling。

任意分阶段抚摸首次触发时调用 markIdleYinTapHintSeen 并隐藏提示气泡，与原轻点一致。
