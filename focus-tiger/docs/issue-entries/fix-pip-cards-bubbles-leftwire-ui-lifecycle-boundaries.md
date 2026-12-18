---
ledger: Wave 12-E 画中画 / 每日禅语卡 / 冷启动目标卡 / 唤醒签到 / 首页 v2 左栏接线 / 自适应下次练习 / 输入节律偏好 / 今日方向横幅 / 茶歇提示与花吹欢迎气泡 UI 运行时生命周期与交互边界
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 12-E · PiP / 卡片 / 气泡 / 首页 v2 左栏接线 UI 生命周期与交互边界

分支 `fix/pip-cards-bubbles-leftwire-ui-lifecycle-boundaries`，基线 `87faf838`。状态「跟进中」，**未标已验**，待 Armstrong 人工验收。

## 先红后绿

新增 `src/ui/pipCardsBubblesLeftwireUiLifecycleBoundaries.test.js`（10 条）：修复前 8 条失败、2 条（显式注入 storage 不变、正常打开后关闭再打开）通过；修复后 10/10 通过。

- 受限存储（`localStorage` / `sessionStorage` getter 抛 `SecurityError`）：`DailyZenQuoteCardUI`、`ColdStartGoalCardUI`、`ContextualTeaTipBubbleUI` 构造时抛错；`AdaptiveNextPracticeUI.afterEndCheckIn` 抛错。
- Idle Document PiP：`requestWindow` 未返回时连点会请求两次并留下一个无法从按钮关闭的浮窗；等待期间 `destroy()` 或离开 Idle 后，迟到的浮窗仍会打开并启动 200ms 刷新定时器；受限存储下 `markIdleCompanionPipUsed()` 默认参数抛 `SecurityError`，浮窗停在已打开但未渲染、未启动刷新的半状态。

## 本支做了什么

- `DailyZenQuoteCardUI.js` / `ContextualTeaTipBubbleUI.js`：默认 `localStorage` 改为经 `readDefaultLocalStorage()` 安全读取，受限环境回落 `null`；显式传入的 storage 不变。
- `ColdStartGoalCardUI.js`：默认 `localStorage` 与 `sessionStorage` 经 `readDefaultStorage(kind)` 安全读取，受限环境回落 `null`。
- `AdaptiveNextPracticeUI.js`：`afterEndCheckIn` 读取 `localStorage` 改为安全读取，受限环境按 `null` 继续挑选建议。
- `IdleCompanionPipUI.js`：
  - 增加进行中标记，`requestWindow` 未返回时忽略重复打开请求；
  - 用 epoch 记录等待期间的 `destroy()` / 离开 Idle（`syncVisibility` 隐藏），返回后若已失效或已不在 Idle，关闭迟到的浮窗并不再接管；
  - `markIdleCompanionPipUsed()` 包进 `try/catch`，受限存储下浮窗仍正常渲染并启动刷新。
  - `src/ui/IdleCompanionPipUI.js:234` 的 `enterBtn.title` 基线锚点行号未漂移（前文两处多行表达式合并为更紧凑写法以抵消新增行）。

## 体检后无需修改

- `AwakenCheckInUI.js`、`homeLayoutV2LeftWire.js`、`InputRhythmPreferenceUI.js`、`TodayDirectionOptionsBannerUI.js`、`FlowerBlowWelcomeBubbleUI.js`：未发现明确 P0/P1，未改动。`FlowerBlowWelcomeBubbleUI` 延迟挂外部 pointerdown 监听在隐藏后读到的是 `null`，浏览器忽略 `null` 监听，不会泄漏。
- `ContextualTeaTipBubbleUI` 延迟 1800ms 的展示在 `dispose()` 后仍可能弹出，但产品代码未调用该 `dispose()`，未作为 P1 修改。
- `TodayDirectionOptionsBannerUI` 的 `requestAnimationFrame` 在 `hide`/`dispose` 后仍可能补上 `is-visible` class，但元素已 `hidden` 或已移除，无可见影响，未修改。

## 还剩什么

- 未 push、未开 PR、未标已验。
