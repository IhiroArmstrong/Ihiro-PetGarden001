---
ledger: 'D3 走查 · 带着问题静坐（Sitting with a Question）问题页缺显眼关闭按钮'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/contemplative-inquiry-question-close-btn

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `beb3313ae`。一 PR 一事：只改 `ContemplativeInquiryUI.js`、新增定向单测 `contemplativeInquiryQuestionCloseBtn.test.js` 与本碎片；未动 `ISSUE_LEDGER.md`、任何 locale 文件或 `localeSliceModules.js`。

## 问题
`ContemplativeInquiryUI.js` 的问题展示阶段只有 `Another question` / `Browse questions (8)` / `Sit for a while` / `About this question`，没有显眼的关闭 / 离开按钮；新用户想直接退回首页只能靠猜按 `Escape` 或点卡片外空白。

## 改动
- 问题阶段（`_step === 'question'`）在卡片右上角显示一个 `Close` 文字按钮（`data-testid="contemplative-inquiry-question-close"`），复用已有文案键 `CI_EX1_CLOSE`（en `Close` / zh `关闭` / ja `閉じる`），并设置 `aria-label` 同步本地化文案。
- 点击调用与 `Escape`（overlay escape stack 的 `dismiss`）完全相同的 `close()`，干净关闭卡片与背景遮罩、回到首页。
- 其它阶段（firewall / browse / knowledge / invite / sit 等）隐藏该按钮；标题在问题阶段加 `padding-right: 64px`，避免与按钮重叠。按钮放在标题行右上角，不挤占 `Another question` / `Browse questions` / `Sit for a while` 操作行。

## 验证
- 定向单测 `contemplativeInquiryQuestionCloseBtn.test.js`（4 条：问题阶段渲染与可访问属性、ja 本地化与复用键、非问题阶段隐藏、点击 Close 与 Escape 同一关闭路径并可再次打开）+ 既有 `ContemplativeInquiry*` 相关单测：Node 24 与 Node 20 均全部通过，0 skip。
- 1440×900 `/?product=1` 模拟点击：问题页右上角 `Close` 可见，`elementFromPoint` 命中为 true；`Another question` / `Browse questions (8)` 与 `Sit for a while` / `About this question` 各保持单行不换行；真实点击 `Close` 后卡片与遮罩关闭，首页 `Begin Practice` 可见且可点击；再次打开后 `Escape` 仍正常关闭。0 console error / 0 page error。截图 `/workspace/review-shots/2026-12-26-contemplative-close/after-1440x900.png`。模拟测试 ≠ 人工已验。
