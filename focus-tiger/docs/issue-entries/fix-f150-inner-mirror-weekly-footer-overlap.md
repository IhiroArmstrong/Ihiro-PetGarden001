---
ledger: 'F-150 · Inner Mirror 周复盘在 1280×800 下追问按钮被底部 Cancel / Share / Close 栏压住'
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/f150-inner-mirror-weekly-footer-overlap

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `592c9302f`。未动 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`，未增加 `main.js` 行数。

## 根因
- Thought Drop 卡片是 flex 纵向布局：标题固定、`.confide-to-yin__body` 可滚动（`min-height: 0; overflow-y: auto`）、底部 `Cancel / Share / Close` 固定。滚动容器本身没问题。
- 点 `Look at this week` 后，周复盘面板在可滚动内容区里向下展开。浏览器只会把被点击的按钮滚进可视区，不会把新展开的内容滚进来。1280×800 实测：内容区 124..661，周复盘面板 620..839，追问按钮 `Of these, is there one you would say differently now?` 位于 649..711，只有上沿露在内容区底部，其余被裁在底部栏一带，`elementFromPoint` 命中 `confide-to-yin__actions`。
- `_scrollReplyIntoView()` 滚动的是 `this.root`（`overflow: hidden`），不是真正的滚动容器 `this.bodyEl`。

## 改动
- `src/ui/ConfideToYinUI.js`：新增 `_scrollInnerMirrorWeeklyIntoView()`，滚动 `this.bodyEl`，让周复盘面板底边落在内容区底边之上；面板比内容区高时不滚过面板顶边。`_onInnerMirrorWeeklyOpen()` 展开后调用；追问按钮（`_onInnerMirrorCorrectStart`）在周复盘打开时再次调用。
- 新增定向单测 `src/ui/confideInnerMirrorWeeklyFooterOverlap.test.js`（7 条）。

## 验证
- 定向单测：`confideInnerMirrorWeeklyFooterOverlap.test.js` + `core/innerMirror/innerMirrorWeeklyReview.test.js` + `confideThoughtDropClusterI.test.js` 共 16/16 通过；`npm run docs:check` OK。
- 1280×800 `/?product=1` 修复后复测：展开周复盘后 body.scrollTop=335，追问按钮 471..533、`Mark this as a change` 621..661，均在内容区内且 `elementFromPoint` 命中自身；点追问后出现更正输入框，两者仍完整可见、可点。截图 `/workspace/f150-fix-shots/01-after-f150-weekly-review.png`、`02-after-f150-followup-clicked.png`。模拟测试 ≠ 人工已验。
