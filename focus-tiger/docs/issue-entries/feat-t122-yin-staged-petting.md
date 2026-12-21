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
