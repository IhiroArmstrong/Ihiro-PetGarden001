---
ledger: "#28b 应用内提交反馈/请求表单"
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/in-app-feedback-request-form · #28b 应用内反馈与请求表单

分支 `feat/in-app-feedback-request-form`，基线 `origin/develop` `b89b065e4`。Armstrong 2026-12-27 拍板把 `#28`（应用内提交反馈表单 + 管理员即时通知通道）提进首包必做；本支只做前端切片 `#28b`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 实现

- 入口：帮助中心主题索引底部新增克制的「Send feedback」文字入口（`src/ui/inAppFeedbackHelpEntry.js`），由 `HelpCenterUI` 构造函数一行接入，与既有 legacy backup 帮助入口同一模式。只在索引视图显示，进入文章后隐藏。不改首页骨架，不碰付费结账按钮。
- 表单：`src/ui/InAppFeedbackModalUI.js`。`createGlassCard()` 苹果风毛玻璃面板，`role="dialog"`、`aria-modal="true"`，关闭按钮带 `aria-label`，Esc 走既有 `pushOverlayEscapeLayer`，只关最上层表单，帮助中心留在下面。层级复用已登记的 `Z.SUPPORT_DIM` / `Z.SUPPORT_MODAL`，不改 `docs/Z_INDEX.md`。
- 字段：分类 `bug` / `idea` / `question` / `other`（默认 `idea`）；正文 1..2000 字符，实时计数 `0 / 2000`，空白或超长给出温和提示；可选回邮，仅在非空且格式不对时提示，从不强制。发送中或内容无效时禁用提交，并防止重复提交。
- 提交：经共享 `postCloudJson('/api/feedback', …)`，沿用云端基地址、桌面 IPC 桥与 12 秒超时。请求体 `{ category, message, replyEmail, appVersion, locale, platform }`。`replyEmail` 去空白，空则为 `""`；`appVersion` 取 `LOCAL_APP_VERSION`；`platform` 为 `electron` 或 `web`。
- 成功：面板内显示温和感谢回执，可「Send another」或「Done」。
- 失败 / 离线 / 超时：温和产品提示，保留已写内容以便重试，并提供一键复制 `hello@twinsology.com`（显示 Copied）。不使用 `mailto:`，不展示原始 HTTP 状态、网络错误或堆栈。提示样式用共享 `samatia-notice-box`。
- 文案：`src/locales/slices/in-app-feedback-form.json`，EN / ZH / JA。英文界面无宗教词。

## 未改动

`focus-tiger/cloud/`（`#28a` Worker 接口由并行线负责）、`marketing-site/`、`focus-tiger/docs/audit/`、`focus-tiger/src/core/confide/`、`en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、付费结账 CTA。

## 验证

- 定向单测 `src/ui/inAppFeedbackModalUi.test.js` 覆盖入口、Esc / 关闭、分类、计数与校验、请求体、成功回执、离线 / 500 / 超时兜底与复制邮箱、三语文案。
- 1440×900 `/?product=1` 模拟点击：从帮助中心入口打开表单，填写后模拟 503 失败兜底并复制邮箱，再模拟 200 成功回执；Esc 只关闭表单。页面错误 0。模拟 503 时 Chromium 会记录一条资源加载失败日志，界面本身不显示原始错误。
