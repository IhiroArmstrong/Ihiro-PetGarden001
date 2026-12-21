---
ledger: 扩展 PointerInteraction：鼻子 Boop、拉尾巴、抚摸分阶段递进
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix · T122 头部长按被 setArmed(false) 打断（feat/t122-yin-staged-petting）

基于 feat/t122-yin-staged-petting 832720f76（基线 origin/develop 16e75567f）。未 push、未开 PR、不标已验。不改 ISSUE_LEDGER.md 已有行。

## 问题

头部按下触发 headStage1 → 播放 earWiggleHeadTouch → main 的 syncIdleYinTap 因 emotion 离开 idle 而调用 setArmed(false)。原 setArmed(false) 会 _stagedOnCancel 并隐藏锚点；同时状态机 canInteract（isArmed）为 false，Stage 2（≥1000ms）/ Stage 3（>3000ms）计时器到点即 reset。另外播放桥 onStagedPetting 复用 canPlayIdleYinTap 门闩，Stage 1 动画（约 10s 正倒放）期间 Stage 2 / 3 即使触发也不会播放。

## 改动

| 文件 | 改动 |
|---|---|
| src/ui/IdleYinTapAnchorUI.js | 进行中的分阶段手势期间 setArmed(false) 只记录 _armed=false（新按下仍被 _stagedOnDown 的 isArmed() 拒绝），不取消、不隐藏；只收起提示气泡。canInteract 改为 isArmed() 或手势进行中。pointerup / pointercancel 结束手势后，若仍未武装则补上隐藏；dispose 同样补上。 |
| src/core/idleYinStagedPettingPlayback.js | headStage2 在当前 emotion 为 earWiggleHeadTouch、headStage3 在当前为 earWiggleHeadTouch 或 blink 时，允许接续同一按住的反应；其它情形门闩照旧关闭。main.js 未改（7654 行）。 |
| src/ui/idleYinStagedPettingHeadHoldDisarm.test.js | 新增回归：Stage 1 播放触发 setArmed(false) 后按住继续到 Stage 2 / 3，按住期间锚点可见、新按下被拒，抬起后补隐藏；中途重新武装与无手势解除武装行为。修复前该测试失败。 |
| src/core/idleYinStagedPettingPlayback.test.js | 新增：门闩关闭时 Stage 2 / 3 接续播放，Stage 1 / 鼻 / 尾不绕过，Stage 2 不打断无关 emotion。 |
| src/ui/idleYinStagedPettingWiring.test.js | 接线契约由「解除武装即取消手势」改为「新按下仍受武装门闩、进行中手势不被 setArmed(false) 取消、结束后补隐藏」。 |

## 验证

- 定向 node --test（IdleYinTapAnchorUI / 接线 / 新回归 / 提示避让 / 问候隐藏提示 / 状态机 / 播放桥 / 两个 gate）：48/48 通过。
- audit:b1-architecture-gate OK；docs:check OK；docs:consistency-check OK；check-test-weakening 未发现弱化。
- 1280×800 /?product=1 真浏览器按住头部约 3.6s：headStage1 27ms（emotion earWiggleHeadTouch 49ms）→ headStage2 1033ms（emotion blink 1040ms）→ headStage3 3030ms（gentle-sway 开启）；按住期间锚点 hidden=false、armed=false、active=true；抬起后约 4093ms 锚点隐藏，之后回到 idle 重新武装。0 console.error / 0 pageerror。
