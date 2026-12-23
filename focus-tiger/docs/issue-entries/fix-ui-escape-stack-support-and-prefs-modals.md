---
ledger: 'Mac 桌面端 Esc 叠层仲裁 · 包 A：Support 弹窗与两个偏好卡片、见证离开条/短语选择器接入 overlayEscapeStack'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/ui-escape-stack-support-and-prefs-modals

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `0de9ff31a`（派单时预期 `06e4f096a`，开工时 develop 已前进，4 个目标文件在两者之间无改动）。未动 `ISSUE_LEDGER.md` 已有行。

## 背景
Mac 桌面端 Esc / 叠层审计（2026-12-22）发现：
- P1 #3 `SupportYinModalUI` 只在 `document` 冒泡阶段监听 Esc，未入 `overlayEscapeStack`；叠在已入栈面板上时，栈在捕获阶段先关掉底层，或与未入栈面板双层同关。
- P2 #4 `AlwaysOnTopPreferenceUI`、#5 `GlobalSitHotkeyPreferenceUI`、#7 `FocusCircleWitnessLeaveUI` 按 Esc 关不掉。

## 改动
- `src/ui/SupportYinModalUI.js`：删除构造时注册的 document 冒泡 Esc 监听（该监听只处理 Escape）；`open()` 压入 `yin-support-modal` 层，`close()` 与 `destroy()` 对称出栈。
- `src/ui/AlwaysOnTopPreferenceUI.js`：`openPanel()` 压栈，`closePanel()`（含关闭按钮、点外部）出栈；Esc 关闭面板。
- `src/ui/GlobalSitHotkeyPreferenceUI.js`：`openPanel()` 压栈，`closePanel()` 出栈。栈回调里若 `_capturing` 为真，只 `_stopCapture()` 并重绘，面板保持打开、层留在栈内（`dispatchOverlayEscape` 调用 dismiss 前不会先 pop）；非录制态 Esc 关闭面板。另在录制用的捕获阶段 keydown 里对 Esc 调 `stopImmediatePropagation()`，防止录制监听先于栈监听执行时同一次 Esc 继续传到栈而关掉面板。
- `src/ui/FocusCircleWitnessLeaveUI.js`：离开条与短语选择器分两层。离开条挂载时压 `focus-circle-witness-leave`，`hideLeave()` 出栈，Esc 等同 Skip；选择器显示时压 `focus-circle-witness-picker`，`_removePickerDom()`（取消 / 提交成功 / 跳过 / 替换）出栈，Esc 等同 Cancel（离开模式会恢复离开条，下一次 Esc 才收起离开条）。
- 新增定向单测 `src/ui/supportAndPrefsEscapeStack.test.js`（12 条，纯 Node DOM 替身，零 Chromium）。

## 未改
- 包 B / 包 C 涉及的面板、共享 CSS、locale、既有测试文件均未改。

## 验证
- 新增单测 12/12；相关既有单测（Support / AlwaysOnTop / GlobalSitHotkey / 见证离开 / overlayEscapeStack 等）全绿。
- `npm run check:bundle-prepush -- --base 06e4f096a` 见回报。
