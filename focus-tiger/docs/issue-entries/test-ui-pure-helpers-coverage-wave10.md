---
ledger: UI 纯辅助逻辑补测 Wave 10（src/ui 专注时长选择、专注 HUD、站内消息中心、软件更新温和提示、邮箱订阅卡、下一步练习推荐）+ 2 处最小修复
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 10（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave10`，基线 `origin/develop` @ `0830bd915`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/uiPureHelpersWave10EdgeGuard.test.js` | 新增 | 6 个模块的执行型边界单测（文件内极简 DOM 桩 + 小型 innerHTML 解析，不引入 jsdom）。文件名与 Wave 7 的 `softUpdatePromptExecutable.test.js` 区分 |
| `focus-tiger/src/ui/SoftUpdatePromptUI.js` | 修改（最小修复） | `setDesktopState` 带 `revealed` 时不重绘文案 |
| `focus-tiger/src/ui/NewsletterCaptureUI.js` | 修改（最小修复） | 提交中关闭再打开会清掉 in-flight 锁，可重复提交 |
| `focus-tiger/docs/issue-entries/test-ui-pure-helpers-coverage-wave10.md` | 新增 | 本记录 |

`FocusDurationPickerUI.js` 已被 `test-desktop-l1-capability-and-confide-log-guard.bundle` 与 `test-first-pack-core-coverage-wave9.bundle` 改动，本刀只测不改。

## 审计结论与修复

### 1. SoftUpdatePromptUI — 真实 P2（桌面端，首发平台）
- 现象：`desktopUpdaterAttach.js` 每次同步都调用 `setDesktopState({ phase, versionLabel, progressPercent, revealed })`。`setDesktopState` 在 patch 含 `revealed` 时只走 `setRevealed()`，而 `setRevealed()` 不重绘文案，所以桌面更新条的阶段文案不会刷新：一直停在初始的「Update to Ver …」，下载进度、可安装重启、失败后的 Retry / Not now 都不会出现。
- 修复：`setDesktopState` 在处理完 `revealed` 后始终调用 `_refreshCopy()`。web 路径行为不变。
- 回归：新增 2 条按生产调用形态（带 `revealed`）的桌面阶段流转测试；Wave 7 的 `softUpdatePromptExecutable.test.js` 12/12 仍通过。

### 2. NewsletterCaptureUI — 边界 P2
- 现象：提交进行中按 Escape / Cancel 关闭，再打开时 `open()` 把 `_busy` 重置为 false。用户重新输入邮箱即可再次提交，造成重复订阅；若第一次请求随后失败，还会把提示改回错误并重新解锁按钮。
- 修复：`open()` 不再清除 `_busy`；仅在没有进行中的请求时恢复按钮和输入框可用。成功路径补 `_busy = false`，避免本地存储写入失败、用户之后能再次打开时表单被锁死。
- 回归：新增「提交中关闭再打开不会重复提交」「成功后释放 busy」测试。
- 失败提示本身合格：网络异常 / 非 ok 结果 / 无 provider 都显示 `NEWSLETTER_ERROR_GENERIC`，不泄露 `err.message`、HTTP 状态或堆栈（en / ja 均验证）。

### 3. 其余模块 — 未发现需修的真实 P2
- `FocusDurationPickerUI`：没有自定义时长输入框，只有 10/15/25/45 档位；非法、负数、0、NaN、超大值经 `normalizeFocusDurationMinutes` 回落到默认 10 分钟。重复打开不会叠加节点或 Esc 层；Esc / Leave / 选择 / hide / dispose 都会弹出 Esc 层。观察：`dispose()` 不会清空 `getActiveFocusDurationPicker()`，仍指向已销毁实例（目前只在启动时构造一次，不影响用户）。
- `FocusHUD`：0、负数显示 00:00；分钟 / 小时进位正确；目标分钟非正或非有限时隐藏；练习环夹在 [0, total]。观察：若 session elapsed 为 Infinity 会显示「Infinity:NaN:NaN」，但 `FocusSession.getElapsedSeconds()` 有有限性保护，且 liveElapsedSeconds 覆盖值也要求有限，实际不可达。`_stateLabel('constructor')` 这类原型链键会得到空文案，状态值来自内部状态机，不可达。没有 `destroy()`，语言监听不解绑，但全局只构造一次。
- `InAppNotificationCenterUI`：空列表显示空态；点击单条标记已读；全部已读；重复打开不叠加 Esc 层；destroy 弹出 Esc 层并取消语言订阅。存储层 `normalizeInAppNotificationState` 会过滤 null / 缺字段行，损坏数据到不了 UI。
- `AdaptiveNextPracticeUI`：Reflection 不在 DOM 或非 end 阶段时不显示；未知 practiceId 回落到默认文案，不露原始 key；分钟缺失 / 非法时接受不抛错；Not now 立即移除；淡出后移除；destroy 立即移除并取消语言订阅；localStorage 抛 SecurityError 时安全回落。

## 覆盖点
- FocusDurationPickerUI：重复打开、Esc、chip / Leave、非法时长、非法偏好、开放式档位、hide / dispose 清理、ja 文案、缺省 handlers、same-as-last 提示、语音结果转发。
- FocusHUD：时间格式边界、未知状态、专注度夹取、目标提示边界、练习环夹取、重复渲染与语言切换幂等、null root。
- InAppNotificationCenterUI：初始隐藏、空态、未读 / 已读、全部已读、异常 bodyKey / 参数、Esc、refresh 边界、缺省回调、静音开关、ja、destroy。
- SoftUpdatePromptUI：桌面生产形态阶段流转、失败态 Retry / Not now、ja、重复显示、web 显示 / 隐藏、dispose、handlers 为空。
- NewsletterCaptureUI：非法邮箱、网络异常、非 ok、无 provider、提交中重复点击、提交中关闭再打开、成功后 busy、ja、destroy 移除 keydown。
- AdaptiveNextPracticeUI：无 Reflection、非 end、重复 end、异常事件、全部 practiceId、非法分钟、Not now、ja、footer 后挂载、淡出、destroy、各练习代理点击、存储异常。

## 结果
- 新增定向单测：42/42 通过。
- 连同现有相关测试（16 个引用这些模块的测试文件）以及 Wave 7 `softUpdatePromptExecutable.test.js`：Node 24 与 Node 20 均 172/172 通过，0 skipped。
- 详见回报中的覆盖率与门禁结果。
