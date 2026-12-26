# fix/my-practices-toast-overlap-and-question-sit-close

- **日期**：2026-12-26
- **分支**：`fix/my-practices-toast-overlap-and-question-sit-close`（基线 `origin/develop` `f6b5562a9`）
- **来源**：Testie-专职测试 宽屏 `1440×900` `/?product=1` 模拟点击（`/tmp/testie-batch-t1-2026-12-26/07-ritual-new-locked.png`）

## P1 · My Practices 会员锁提示浮层压住底部按钮

- **现象**：免费用户打开 `⋯ → My Practices`，点「New practice」后，提示浮层「Would you like a deeper, more complete experience? Click here: Support Yin」正好盖住列表底部的「New practice」与「Import from link or code」按钮。
- **根因**：`src/ui/freeUserPaidFeatureNotice.js` 的 `#free-user-paid-feature-notice` 固定为 `position: fixed; left: 50%; bottom: 27%`（为首页「Whenever you are ready」与 Begin Practice 上方的留白设计）。My Practices 面板（`#custom-rituals-library-panel`）垂直居中、最高 `min(88vh, 640px)`，列表操作条 `__list-actions-bar` 恰好落在视口底部约 27% 一带，浮层 `z-index: Z.TOAST(40)` 高于面板 `Z.PANEL + 1`，于是直接叠在两个按钮上。
- **修复**：显示提示时若 My Practices 面板处于打开可见状态（未 hidden、带 `is-visible`、非 `aria-hidden`），把提示挂到面板头部 `.custom-rituals-library-panel__header` 末尾，并用 `data-placement="my-practices-inline"` 切为 `position: static` 的流内横幅（宽度 100%、上边距 10px）。提示位于标题区下方、列表上方，不再覆盖任何按钮；面板其余入口（Copy as my practice、分享深链等）触发的同一提示同样受益。面板未打开时保持原 `bottom: 27%` 定位、暖纸提示盒样式、8 秒自动消失、外部点击/按键自动消失与 Support Yin 链接行为均不变。
- **未改**：`CustomRitualsLibraryPanelUI.js`、`SupportYinModalUI.js`、`support-membership-card.json`。

## P2 · 带问静坐 invite 步缺少可见关闭按钮且按钮文案不变

- **现象**：`Sit with a question` 问题页点「Sit for a while」进入 invite 步后，右上角可见 Close 消失，只能按 `Escape` 退出；invite 步主按钮仍写「Sit for a while」，用户需再点一次却看不出状态已变化。
- **根因**：`src/ui/ContemplativeInquiryUI.js` 的 `_syncQuestionClose()` 只在 `_step === 'question'` 时显示角上 Close；invite 步渲染的主按钮复用了问题页同一个文案键 `CI_EX1_BEGIN_SIT`。
- **修复**：
  - `_syncQuestionClose()` 在 `question` 与 `invite` 两步都显示 Close（同一 `close()` 路径，与 Escape 一致）；sit 等其它步骤保持原样。
  - invite 步主按钮改用新键 `CI_EX1_INVITE_BEGIN`（en「Begin sitting」/ zh「开始静坐」/ ja「坐りはじめる」），加入已注册的切片 `src/locales/slices/contemplative-inquiry-ex1.json`；未改 `en/ja/zh.json` 与 `localeSliceModules.js`。testid `contemplative-inquiry-begin-sit` 不变。

## 验证

- 新增 `src/ui/freeUserPaidFeatureNoticeMyPracticesPlacement.test.js`：面板打开时提示挂在头部、不在列表操作条内、不是 body 固定浮层；面板关闭/淡出/不存在时保持默认位置；CSS 合约锁定 inline 为 static、默认仍 `bottom: 27%` + `Z.TOAST`。
- 更新/新增 `src/ui/contemplativeInquiryQuestionCloseBtn.test.js`：invite 步 Close 可见，点击 Close 与 Escape 都能关闭；invite 步按钮文案与问题页不同，单击即进入 sit。
- 定向单测（含既有 notice / 自动消失 / CustomRitualsLibraryPanel / ContemplativeInquiry / menuReachability）Node 24 与 Node 20 均 57/57 通过；`npm run test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 通过。
- 本单按要求只做纯代码 + 定向单测，未跑 Playwright 浏览器实测。
- **状态**：代码已修复并本地单测验证；未标人工已验。
