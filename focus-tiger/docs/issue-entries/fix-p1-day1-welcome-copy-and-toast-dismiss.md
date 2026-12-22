---
ledger: SCENARIO_TESTS Phase 1 · 第 1 批 / 第 4 批 P2 · Day1 吹花欢迎气泡文案与语种混排 · 方向选项更新提示不自动消失
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p1-day1-welcome-copy-and-toast-dismiss

状态：**跟进中**（未标已验；本刀只跑纯单测，未开 Vite / Chromium，模拟测试 ≠ 人工验收）。基线 `origin/develop` `d31dc5d94`。未改 `ISSUE_LEDGER.md`、`TEST_TRACKER.md`，未动 `src/main.js`。

## 1. Day1 首次造访吹花气泡：回归文案 + EN 夹日文副行（第 1 批 P2）

### 根因
- `core/flowerWelcomeGate.js` 的 `resolveFlowerWelcomeForce` 以 `bilingual = !firstBubbleDone` 标记「首次造访」，经 dispatcher 的 `flowerBilingual` 传到 `main.js`，再传给 `resolveFlowerBlowWelcomeMessage({ bilingual })`。
- `ui/flowerBlowWelcomeCopy.js` 在 `bilingual` 时按旧设计 `FLOWER_BLOW_WELCOME_DESIGN.md`「首次造访 EN + JA 双语叠显」追加对照语言副行，所以 EN 下出现日文副行「おかえりなさい。あなたの心に、静かな時間を。」。
- 文案从 `FLOWER_BLOW_WELCOME_1/2/3` 三句随机轮换，不区分初见 / 回归；其中 `_2` 是「Welcome back. …」，首次造访也可能抽到。

### 改法
- `resolveFlowerBlowWelcomeMessage`：始终只输出当前 locale 的一行，不再追加副行（locale 切换时的原位刷新同样只刷新这一行）。
- `bilingual === true`（首次造访）时只从初见池 `FLOWER_BLOW_WELCOME_FIRST_VISIT_COPY_KEYS`（`_1`、`_3`）抽；即使外部注入回归键 `_2` 也换成初见句。
- `bilingual === false`（已看过气泡的回归 / 久别）仍从完整池抽，可以出现回归句。
- 未新增文案键，未改 locale 文件。
- 注意：这取代了设计文档里旧的「首次造访双语叠显」策略，依据是 Phase 1 派单的修复要求；是否同步改设计文档待 Grokie / Armstrong 决定。

## 2. 「Today's direction options were updated」提示长时间不自动消失（第 4 批 P2）

### 根因
`ui/TodayDirectionOptionsBannerUI.js` 的 `show()` 没有任何自动收起计时；只有点 CTA / Dismiss（会记为已看版本）或 `syncTodayDirectionOptionsBanner` 判定 busy / 方向卡打开时才 `hide()`。打开 ⋯ 菜单等浮层不会触发收起。

### 改法（只改该 UI 模块，不改 CSS）
- `show()` 后启动 `TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS = 10000` 的自动收起计时；重复 `show()` 先清旧计时再重设；`hide()` / `dispose()` 清计时并断开观察器。
- 显示期间用 `MutationObserver` 观察 DOM：出现可见的 `[role="dialog"]` / `[aria-modal="true"]` / `[role="menu"]` / `#ft-wide-more-menu` / `#ft-wide-more-radial`，或窄屏抽屉打开（`#ft-narrow-idle-shell.is-sheet-open`）时立即静默收起。
- 自动收起或因浮层收起后，本页会话内 `show()` 不再弹出，避免 `syncOnboardingAutoHints` 反复调用 sync 又把它弹回来；下次冷启动仍按原有「版本未看」逻辑提示。未写入「已看版本」，所以不改变方向选项版本的记账。

## 验证
- 新增 `src/ui/p1Day1WelcomeCopyAndToastDismiss.test.js`：8/8 通过。
- 旧双语叠显断言按新口径改为「单语一行」：`flowerBlowWelcomeCopy.test.js`、`FlowerBlowWelcomeBubbleUI.liveLocale.test.js`（断言数未减少）。
