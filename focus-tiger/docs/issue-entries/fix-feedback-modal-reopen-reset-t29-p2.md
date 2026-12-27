# fix/feedback-modal-reopen-reset-t29-p2

- **日期**：2026-12-27
- **分支**：`fix/feedback-modal-reopen-reset-t29-p2`（基线 `origin/develop` `dc14170fcb25e6555a8abd9fd7fdf059a0392e07`）
- **背景**：Testie T29 P2-1（#2755）。应用内反馈表单提交失败并点过「复制邮箱」后关闭，再次打开时仍显示上次的失败提示 / 离线邮箱回退块，复制状态仍是上次的「Copied」；切到 JA 后重开，还会残留英文「Copied」，让用户误以为这次打开也发送失败了。
- **根因**：`src/ui/InAppFeedbackModalUI.js` 的 `open()` 只在 `this._sent` 为真时调用 `_resetForm()`；失败后关闭不会隐藏 `failEl`，也不会清空 `copyStatusEl`。语言切换回调 `_renderTexts()` 会刷新失败文案和复制按钮文案，但不会清空 `copyStatusEl`，所以旧语言的「Copied」会留在界面上。
- **改动**：
  - 新增 `_clearSubmitStatus()`：隐藏失败提示（含离线邮箱回退块），清空复制状态文字和 `dataset.state`，把复制按钮文案恢复为当前语言的「复制邮箱」，并清掉复制重置计时器（如有）；同时递增复制序号，让关闭 / 重开 / 切语言之前发起、之后才完成的复制操作不再写回旧的「Copied」。
  - `open()` 在渲染文案前调用 `_clearSubmitStatus()`；语言切换回调 `_renderTexts()` 末尾同样调用。
  - 草稿（分类、留言、回复邮箱）按原设计保留，不重置。
  - `destroy()` 时清掉复制重置计时器。
  - 定向单测 `src/ui/inAppFeedbackModalUi.test.js` 新增 4 条：失败并复制后关闭再重开，状态清空且草稿保留；打开状态下切到 JA，英文 Copied 与失败回退清空；EN 失败并复制后关闭、切 JA 再重开，不残留英文 Copied；复制在重开之后才完成时不写回旧状态。
  - 只改 `InAppFeedbackModalUI.js`、`inAppFeedbackModalUi.test.js` 与本记录；未改 `localeSliceModules.js`、`ISSUE_LEDGER.md` 或任何存储键。
- **验证**：双 Node（v24.24.0 / v20.20.2）定向单测 `inAppFeedbackModalUi.test.js` 19/19 通过；其余门禁见打包回执。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
