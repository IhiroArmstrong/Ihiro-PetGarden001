---
ledger: 'U5 · Thought Drop 点 Leave / Correct 后 Inner Mirror 尾部被底部 Cancel / Share / Close 栏一带裁切'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-thought-drop-footer-overlap

状态：**跟进中**（未标已验；本刀零 Chromium，未做模拟点击复测）。基线 `origin/develop` `4b851ed4a`。未动 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`。

## 现象（U5 实测截图 `/tmp/sc-phase-u5/u5-3-after-leave.png`、`u5-4-correct-edit.png`，1280×800）
- 点 `Leave` 后，`Look at this week` 按钮下半截被切掉，切线紧贴 `Cancel / Share / Close` 一栏上方。
- 点 `Correct` 后，纠正输入框下半部分（含下边框）同样被切掉。
- 两张图里顶部说明文字 `Tap an example…` 上半截被切（u5-3）或整行滚出（u5-4）。

## 根因
- 卡片本身已是分层布局：标题固定、`.confide-to-yin__body` 为滚动区（`flex: 1 1 auto; min-height: 0; overflow-y: auto`）、底栏 `flex: 0 0 auto` 在文档流内，不是 absolute/sticky 覆盖。像素测量：内容在 y≈661 被整齐切断，底栏按钮顶边在 y≈669，中间有约 8px 的底栏 `padding-top`，说明是**滚动区底边裁切**，不是底栏压在内容上。
- 回复出现后 `_scrollReplyIntoView()` 已把内容区滚到底。点 `Leave` 后新增 `Forget / Correct`，把 `Look at this week` 往下推到滚动区底边之外；`_onInnerMirrorLeave()` 没有任何滚动。
- 点 `Correct` 后出现预填纠正框（及麦克风、Save），同样落在滚动区底边之外；`innerMirrorCorrectInput.focus()` 未带 `preventScroll`，且 F-150 的 `_scrollInnerMirrorWeeklyIntoView()` 只在周复盘打开时才调用。
- 顶部说明被切是内容区 `scrollTop > 0` 的正常滚动结果（标题 `Thought Drop` 固定不动），不是居中对齐导致的溢顶裁切；内容高于可视区时，滚到底部必然让顶部内容滚出。

## 改动
- `src/ui/ConfideToYinUI.js`
  - 新增 `_scrollInnerMirrorTailIntoView()`：滚动 `bodyEl`（不动 `overflow: hidden` 的 root），让 Inner Mirror 区块底边（纠正 Save 可见时取其更低的底边）落到内容区底边之上，并多留 8px。
  - `_onInnerMirrorLeave()` 成功后调用。
  - `_onInnerMirrorCorrectStart()`：`focus({ preventScroll: true })`；周复盘未打开时调用新滚动，打开时仍走 F-150 逻辑。
  - `.confide-to-yin__body` 增加 `padding-bottom: 8px; box-sizing: border-box` 作为底部安全内边距。
  - 未改毛玻璃透明度，未动语音输入挂载与生命周期。
- 新增定向单测 `src/ui/confideToYinFooterLayout.test.js`。

## 验证
- 见交付回报（定向单测 + `npm run check:bundle-prepush`）。
- 待 1280×800 `/?product=1` 模拟点击复测；模拟测试 ≠ 人工已验。
