---
ledger: 'Thought Drop 提交后顶部免责文案被滚到底裁掉半行；底部 Cancel 与 Close 重复'
kind: fix
status: 待合入
updated: 2026-12-26
---

# Thought Drop 回复滚动半行裁切与重复关闭按钮（2026-12-26，Asia/Shanghai）

分支 `fix/thought-drop-scroll-clip-and-close-btn`，叠在倾诉下载横幅包 `feat/confide-local-model-download-banner` @ `f4cacd892c497e5874ab59e7f58fa54b0de688b8` 之上。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

1. 提交 Thought Drop 收到回复后，`_scrollReplyIntoView` 在正文溢出时直接 `body.scrollTop = body.scrollHeight`。正文下方还有 Inner Mirror 等内容，滚到最底会越过回复，把顶部说明（blurb 与「not a doctor or therapist」免责句）推到标题下方，只剩半行。
2. 底部 `.confide-to-yin__actions` 左侧 `Cancel` 与右侧 `Close` 都只调用 `this.close()`，语义重复。

## 改动

- `src/ui/ConfideToYinUI.js`
  - `_scrollReplyIntoView` 在正文溢出时改为 `_scrollBodyToReply(body)`：只滚动让回复（等待中则是 thinking 行）完整进入可视区的最小距离；回复已完整可见时不滚动。回复比正文视口更高时，保留回复第一行。
  - 若最小滚动落在顶部说明块（blurb + local-AI note）中间，则对齐：回复在 `scrollTop = 0` 仍完整可见就回到顶部；否则若滚到说明块底部仍能完整显示回复，就对齐到说明块底部。这样说明要么完整显示，要么整块滚出，不会半行卡在标题下。
  - 正文不溢出时仍保留原来的 `this.root.scrollTop = this.root.scrollHeight` 兜底。
  - 删除重复的 `Cancel` 按钮（`confide-to-yin-cancel`）及其文案、隐藏同步。保留 `Share` 与 `Close`，`Close` 仍调用 `this.close()`。
  - `.confide-to-yin__actions-end` 加 `margin-left: auto`，去掉左侧 Cancel 后 `Share` / `Close` 仍靠右。
- 单测：
  - `src/ui/confideReplyScrollBody.test.js`：原「滚到 scrollHeight」断言改为断言调用 `_scrollBodyToReply`，并断言不再写 `body.scrollTop = body.scrollHeight`。
  - `src/ui/textEntryOverlayDismiss.test.js`：原「Cancel 在 Share / Close 左侧」改为断言没有 Cancel、只有 Close，且 Close 点击仍 `close()`。
  - 新增 `src/ui/confideThoughtDropScrollAndClose.test.js`：回复已可见不滚动、最小滚动露出回复、最小滚动会切到说明时对齐到说明底部、回复在顶部仍完整时回到 0、超高回复保留首行、thinking 行跟随，以及底部无 Cancel。
  - `e2e/first-pack-core-journeys.spec.js` J3：不再取 Cancel 的包围盒，改为断言 `confide-to-yin-cancel` 数量为 0，其余重叠与关闭断言保留。本轮未跑该 E2E。
- 未改文案键 `CONFIDE_PANEL_CANCEL`（仍留在 locale 文件中，界面不再使用），未改 `localeSliceModules.js`。

## 模拟核对

1440×900 Chromium `/?product=1`，端口 5185，提交「Too many meetings today, barely catching my breath.」后：

- 正文 `scrollTop = 0`（`scrollHeight 724` / `clientHeight 637`）。若仍滚到底，`scrollTop` 会是 87，正好切进顶部说明。
- blurb 与免责句 `fullyVisible = true`，`cutAtTop = false`；回复完整可见。
- 底部按钮只有 `Share` 与 `Close`，`confide-to-yin-cancel` 数量 0。
- 截图：`/workspace/review-shots/2026-12-25-thought-drop-fix/after-submit-1440x900.png`。
- 旁观：正文底部「Look at this week」一行在这次高度下位于可视区下方，需要在卡片内向下滚动才能看到；回复本身完整可见。模拟测试 ≠ 人工已验。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/ConfideToYinUI.js` | 修改 |
| `focus-tiger/src/ui/confideReplyScrollBody.test.js` | 修改 |
| `focus-tiger/src/ui/textEntryOverlayDismiss.test.js` | 修改 |
| `focus-tiger/src/ui/confideThoughtDropScrollAndClose.test.js` | 新增 |
| `focus-tiger/e2e/first-pack-core-journeys.spec.js` | 修改 |
| `focus-tiger/docs/issue-entries/fix-thought-drop-scroll-clip-and-close-btn.md` | 新增 |
