---
ledger: '弹窗打开焦点管理 · 5 个 aria-modal 面板打开时把键盘焦点移入关闭按钮'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/ui-modal-open-focus-management

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `06e4f096a`。未动 `ISSUE_LEDGER.md` 已有行；未改 `src/main.js`、`PracticeStudyConsentPanelUI.js`。

## 背景
修复甲的 Mac 桌面端弹窗键盘 / 叠层体验审计发现：若干 `aria-modal` 面板打开时不把键盘焦点移入弹窗内部，桌面端键盘导航断链；同类 `JourneyLogUI`（L273）与 `SupportYinModalUI`（L459）打开时都会 `this.closeBtn.focus({ preventScroll: true })`。本刀（包 B）只处理其中 5 个零冲突面板。

## 改动
- `src/ui/HelpCenterUI.js`：`open()` 在 `_showIndex()` 之后聚焦 `closeBtn`。已打开时再次 `open()` / `open({ resume: true })` 走早退分支，不抢焦点（避免把焦点从 Ask 输入框等处拽走）。`openArticle()` 在面板未开时经 `open()` 打开，同样获得焦点。
- `src/ui/FocusCirclePanelUI.js`：`openPanel()` 在 `_pushEscapeLayer()` 之后聚焦 `closeBtn`。
- `src/ui/EmailJourneyRestorePanelUI.js`：`openPanel()` 在 `_pushEscapeLayer()` 之后聚焦 `closeBtn`。
- `src/ui/QuietTogetherPanelUI.js`：`openPanel()` 在 `_pushEscapeLayer()` 之后聚焦 `closeBtn`。
- `src/ui/CustomRitualsLibraryPanelUI.js`：`open()` 在面板显示后聚焦 `closeBtn`。
- 每个文件内新增一个模块私有的 `focusPanelOpenTarget(el)`：`typeof el?.focus !== 'function'` 直接返回；先尝试 `focus({ preventScroll: true })`，抛错则回退无参 `focus()`，再抛错则吞掉。不改变既有交互、Esc 层与回调顺序（焦点设置在 `handlers.onOpen?.()` 之前）。
- 新增定向单测 `src/ui/modalOpenFocusManagement.test.js`（16 条，最小 DOM stub，无 jsdom）。

## 验证
- 新增单测 16/16；连同引用这 5 个面板的既有相关单测共 29 个文件 250/250 通过（Node 24.24.0 与 Node 20.20.2 均通过）。
- `npm run check:bundle-prepush -- --base 06e4f096a`。

未标已验，待人工/Armstrong 确认。
