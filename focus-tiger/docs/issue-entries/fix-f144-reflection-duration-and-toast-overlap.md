---
ledger: 'F-144 · 呼吸自然结束后反思面板缺观察式时长文案，且「Today counts, too」压住「What did you notice today?」'
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/f144-reflection-duration-and-toast-overlap

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `16e75567f`。未动 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`；`main.js` 行数 7654 → 7654（只改 1 行）。

## 根因
- 时长文案：呼吸微仪式自然结束走 `completeMicroRitual()`，交给 `maybeOfferGrowthSealAfterBaselineCeremony({ sessionEndOpts: { completed: true } })`，没有 `elapsedSeconds`；`SessionEndFlow.onSessionEnded` 默认 `elapsedSeconds = 0`，`formatObservedSessionDurationLine(0)` 返回 null，所以 `[data-testid=reflection-session-duration]` 不渲染。定时 Sit 自然结束（`finishCompletedSession`）和 Rise 提前结束都传了 `elapsedSeconds`，只有呼吸这条漏了。
- 叠字：`micro_ritual.complete`（「Today counts, too」）用中置确认样式显示 4.5s，锚点 `top: 62%`；反思面板在仪式后约 0.4s 打开，面板顶部正落在这一带，胶囊压在标题上。原有 `MINDFUL_TOAST_PANEL_YIELD_CSS` 只让 bottom 位置的提示避让面板，中置确认不避让。

## 改动
- `src/main.js`：`sessionEndOpts: { completed: true }` → `sessionEndOpts: { completed: true, elapsedSeconds: durationMinutes * 60 }`（自然结束，时长即所选分钟数）。行数不变。
- `src/ui/MindfulAcknowledgeToast.js`：新增独立样式 `MINDFUL_TOAST_REFLECTION_YIELD_CSS`：`body:has(#tiger-reflection-moment) #mindful-acknowledge-toast[data-placement="center"]` 时隐藏胶囊；反思面板关闭（DOM 移除）后若计时未结束会恢复显示。原 bottom 避让样式不变。
- 新增定向单测 `src/ui/f144ReflectionDurationAndToastOverlap.test.js`（8 条）。

## 验证
- 定向单测 32/32 通过（新增 8 + `sessionEndObservedDuration.test.js` + `TigerReflectionMoment.test.js` + `MindfulAcknowledgeToast.panelYield.test.js`）；`npm run docs:check` 见汇报。
- 1280×800 `/?product=1`，Begin Practice → 1 min → 自然结束（约 64s）：时长文案显示「About 1 minutes this sitting.」；反思打开前「Today counts, too」正常可见，面板打开后胶囊 `visibility: hidden`，标题中心 `elementFromPoint` 命中标题本身。截图 `/workspace/f144-fix-shots/01-after-f144-reflection.png`、`02-after-f144-reflection-opened.png`。
- 另见（未改）：时长文案模板固定为复数「minutes」，1 分钟时显示「About 1 minutes」；反思面板左侧露出一枚被面板压住的「Someone…」小胶囊。
