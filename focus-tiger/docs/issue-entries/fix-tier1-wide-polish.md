---
ledger: 第一梯队 Mac 宽屏收口：日语目标文案错字、左栏目标 placeholder 截断、未勾选提示被底沿切半、Five Moments 罗盘 Esc
kind: progress
status: 跟进中
updated: 2026-12-19
---

# fix/tier1-wide-polish

状态：**跟进中**（未标已验；模拟测试不等于账本人工验收已通过）。基线 `origin/develop` `e67989466`。仅 1440×900 宽屏。未改 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`，未触碰 GrowthJourneyDetailUI.js 等避让模块。

## 改动

1. **日语错字**：`src/locales/slices/growth-state.json` 的 `GROWTH_STATE_GOALS_TITLE` / `GROWTH_STATE_GOALS_INPUT_PLACEHOLDER`「練びたいこと」→「練習したいこと」。同文件无其他同类错字。
2. **P3-① placeholder 截断**：左栏输入框可用宽约 202px，原文 “A short line about what you want to practice” 约 319px。英文 placeholder 精简为 “A short practice goal”（约 149px），1440×900 完整显示。
3. **P3-② 未勾选提示被切半**：提示 bottom≈807，左栏滚动视口 bottom≈783。`src/ui/homeLayoutV2DesignFreezeSkeleton.js` 在宽屏桌面档监听 Add goal 点击，提示出现后若超出滚动视口底部则把 `.ft-home-v2-where-detail-scroll` 向下滚到提示完整可见（含 8px 余量）。
4. **P3-③ `#five-moments-compass` Esc**：改前在 1440×900 从 ⋯ → The 5 Moments 打开、以及首次罗盘卡，按 Esc 均能关闭（自带 document keydown）。为与其他面板一致并避免 Esc 被 `overlayEscapeStack` 顶层吞掉，接入 `pushOverlayEscapeLayer`，关闭与 destroy 时释放。

## 验证

- 定向单测 `src/ui/tier1WidePolish.test.js`（新增 4 条）+ FiveMomentsCompassUI / tabletHomeLayout768Clearance / mergeLocaleSlices / jaCopyGuards：22/22 通过。
- 1440×900 `/?product=1` 模拟点击：placeholder 完整；未勾选点 Add goal 后提示完整可见；罗盘打开后 Esc 关闭；日语目标标题与占位为「練習したいこと」。

模拟测试不等于账本人工验收已通过，未标已验。
