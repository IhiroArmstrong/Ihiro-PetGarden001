# fix/feedback-modal-send-button-clip-t32-p2

- **日期**：2026-12-28
- **分支**：`fix/feedback-modal-send-button-clip-t32-p2`（基线 `origin/develop` `22ebfd5dd63a199d7c74d32bab21e161e0ba7c45`）
- **背景**：Testie T32 P2-1。在 1440×900 Mac 宽屏下，应用内反馈表单提交失败后展开温和失败提示与邮箱回退块，再点「复制邮箱」出现复制状态说明，表单被撑高，底部 `Send` 按钮被弹窗下缘裁掉，只露出上半截。
- **根因**：`src/ui/InAppFeedbackModalUI.js` 的 `#in-app-feedback` 只设了 `max-height: min(84vh, 720px); overflow: auto`，整个弹窗（标题、表单、`Send` 行）一起滚动；`Send` 行位于表单末尾，内容超出上限时它落在可视区下方，初始滚动位置在顶部，于是只露出上半截。
- **改动**：
  - 弹窗改为纵向 flex 列：`display: flex; flex-direction: column; max-height: min(86vh, 720px); overflow: hidden`，保留 `box-sizing: border-box` 与原有毛玻璃底色、模糊、边框、阴影。
  - 表单内新增可滚动内容区 `in-app-feedback__body`（`data-testid="in-app-feedback-body"`），放入说明、分类、留言、计数、校验提示、回复邮箱与失败提示（含复制按钮和复制状态）；`Send` 操作行移到内容区之后、仍在 `<form>` 内，提交行为不变。
  - 标题栏与 `Send` 操作行 `flex: 0 0 auto`；表单与内容区 `flex: 1 1 auto; min-height: 0`，内容区 `overflow-y: auto`，超出高度时只滚动内容区，`Send` 与右上角关闭按钮始终完整可见。`Send` 行补少量底部内边距。
  - 成功页 `in-app-feedback__success` 同样可在超高时自身滚动。
  - `[hidden]` 的 `display: none` 规则保留，关闭态与成功 / 表单切换不受 flex 影响。#2755 的重开 / 切语言清空失败提示与复制状态逻辑未改。
  - 定向单测 `src/ui/inAppFeedbackModalUi.test.js` 新增 3 条：失败提示与复制失败说明同时展开时，失败块在滚动内容区内、`Send` 行与关闭按钮在其外且可再次提交；弹窗为限高 flex 列、内容区可滚、标题与操作行不收缩、隐藏规则仍在、毛玻璃样式保留；复制成功后 `Send` 仍固定在内容区之外，重开仍清空状态。
  - 只改 `InAppFeedbackModalUI.js`、`inAppFeedbackModalUi.test.js` 与本记录；未改 `localeSliceModules.js`、`ISSUE_LEDGER.md` 或任何存储键。
- **验证**：双 Node（v24.24.0 / v20.20.2）定向单测 `inAppFeedbackModalUi.test.js` 22/22 通过；其余门禁见打包回执。另用独立探针页在 1440×900 无头 Chromium 中挂载该弹窗（EN / JA），提交失败并点复制（复制失败说明展开）后，`Send` 与关闭按钮的矩形都完整落在弹窗内，中心点命中测试分别命中 `Send` 与关闭按钮；内容区滚动位置保持在顶部，说明文字未被滚走。这是组件级探针，不是完整产品壳走查。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
