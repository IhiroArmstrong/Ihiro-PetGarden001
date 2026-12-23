# fix/ui-notice-box-sanctuary-and-confide-errors

- 执行：Fixie-修复甲（Grokie 派单）
- 基线：`origin/develop` = `06e4f096a`
- 状态：已修 + 定向单测；**未标已验**，待人工/Armstrong 确认

## 背景

首包全产品报错规范审计（`/tmp/error-ux-audit-2026-12-22.md`）列出 4 处统一错误框缺口。本单为**批次 1**，只处理未被在途 bundle 占用的 B1 与 B3；B2（`PracticeStudyConsentPanelUI.js`）与 B4（`OnboardingHintsUI.js`）留给批次 2。采用 JS 方式调用 `applyNoticeBoxState`，不改共享 `samatia-notice-box.css`。

## 改动

### B1 · `src/ui/SanctuaryUnlockUI.js`（P2）

新增 `_setStatusLine(text, tone)`，写法与 `MembershipUnlockUI.js` 一致：错误态 `applyNoticeBoxState(statusEl, { tone: 'error' })`，其余 `tone: 'none'`。`statusEl` 的全部 13 处写入都改为经过它：

- 错误框：云端离线 `SANCTUARY_CLOUD_OFFLINE`、结账失败 `t(checkoutErrorKey)`、发送验证码/恢复时邮箱必填、验证码必填、发送验证码失败（429 / 通用）、恢复未命中 `RESTORE_MISS`、恢复失败（429 / 验证码错误 / 通用）。
- 清除错误框：结账进行中 `CHECKOUT_PENDING`、验证码已发送 `RESTORE_CODE_SENT`、恢复成功 `STATUS_YES`、`_refreshTexts()` 的默认状态（YES / PREVIEW / NO）。`open()` 与语言切换都会调用 `_refreshTexts()`，所以关闭后重开不会带出上一次的错误框。

### B3 · `src/ui/ConfideToYinUI.js`（P2）

- `innerMirrorChangeList`（修改失败时会覆盖列表文字）：保存失败 / 危机拦截时 `tone: 'error'`；`_renderInnerMirrorWeekly()` 恢复列表、`_hideInnerMirrorActions()` 清空时 `tone: 'none'`。
- `innerMirrorStatus`：Leave 保存失败 / 危机拦截、Forget 失败、Correct 危机拦截、Correct 保存失败时 `tone: 'error'`；LEFT / FORGOTTEN / CORRECTED 成功文案，以及 `_hideInnerMirrorActions()`（open / close 都会调用）和 `_syncInnerMirrorAfterReply()` 清空时 `tone: 'none'`。
- `journalConsentStatus`：Keep 写入失败（`!written.ok`）和 catch 分支 `tone: 'error'`；SAVED（自动写入与 Keep 成功）、SKIPPED、`_hideGrowthJournalAsk()`（open / close 都会调用）时 `tone: 'none'`。

危机拦截文案（`INNER_MIRROR_CRISIS_BLOCK`）属于阻断性提示，按错误框处理。

## 验证

- 新增 `src/ui/sanctuaryAndConfideNoticeBox.test.js`：14 条，使用 `edgeGuardDomHarness.helper.mjs` 的最小 DOM stub，纯 Node，不启动 Chromium。直接实例化真实组件并驱动各分支，断言 `.samatia-notice-box` / `.samatia-notice-error` 类与 `role="alert"` / `aria-live`。在基线代码上运行时 12 条失败，修复后 14/14 通过。
- 既有相关单测：`tipJarAndSanctuaryEdgeGuard.test.js`、`ConfideToYinUI.innerMirrorVoiceInput.test.js`、`ConfideToYinUI.consent.test.js`、`uiNoticeBox.test.js`。
- `npm run check:bundle-prepush -- --base 06e4f096a`。

未改 `PracticeStudyConsentPanelUI.js`、`OnboardingHintsUI.js`、任何 CSS、locale 文件或既有测试文件。
