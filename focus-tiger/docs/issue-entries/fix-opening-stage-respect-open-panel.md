# fix/opening-stage-respect-open-panel

- **日期**：2026-12-26
- **分支**：`fix/opening-stage-respect-open-panel`（叠在 `fix/opening-stage-no-retrigger-after-ritual` 的 `7c8cbe090` 之上，推送时必须先应用父包 `fix-opening-stage-no-retrigger-after-ritual.bundle`）
- **问题（P2）**：顶栏 `?` → Why Samatia 走查发现：新用户进入首页后 6–8 秒内主动打开 Why Samatia（或 Help Center、Preferences、Sign in、Support 等面板），延迟的冷启动开场舞台到点后仍会弹出，并冲掉 / 盖住用户刚打开的面板。
- **根因**：`main.js` 的 `maybeOfferColdStartGoalCard()` 在调用 `coldStartOpeningStageUI.open()` 之前先执行 `closeGrowthOverlayCards()`，把所有已打开的玻璃卡（含 Why Samatia、Help Center、Sign in、Support）关掉；而首卡仲裁 `canAttemptFirstCard(COLD_START_GOAL)` 不会把「Why Samatia 已打开」（`coldStartGoalOpen`）视为自身的阻塞项，所以用户打开的面板会先被关掉，再被开场舞台取代。
- **修复**：只改 `src/ui/coldStartOpeningStageBootstrap.js`（不改 `main.js`、`ColdStartOpeningStageUI.js`、`WhySamatiaDeckUI.js`、overlay 仲裁）：
  - 首次开场仍待出（`shouldOfferColdStartGoalCard`）期间，包装用户可打开面板 window 实例的 `close()` / `closePanel()`：面板处于打开状态时的关闭先暂存，放到微任务再执行。Support 等在 bootstrap 之后才创建的面板，通过微任务补装包装。
  - 包装后的 `open()`：非手动打开时，先保留 `7c8cbe090` 的「仪式 / 练习已开始则不再出开场」判断；然后若本轮有被暂存的面板关闭，或当前有可见的用户面板（`[role="dialog"]`、`[aria-modal="true"]`、`#why-samatia-deck-card`、`#help-center`、`#yin-support-modal`、`#email-journey-restore-panel`、`#ft-wide-more-menu`，以及 `body.ft-wide-more-open` / `ft-pref-sheet-embed`），则本次让位：不开开场舞台、不写已看标记、丢弃暂存的关闭，用户面板保持打开。用户之后关掉该面板时，面板自身的 `onClose` 会重新排程首卡，开场舞台仍可按原流程出现。
  - 没有面板打开时，暂存的关闭在微任务中照常执行，开场舞台照常出现。
  - `?` 菜单手动重播（`{ manual: true }`）不受守卫影响，暂存的关闭照常执行。
  - 已看过开场后，面板关闭不再暂存，行为与原来完全一致。
  - 可见性判定：未连接、自身或祖先带 `hidden` / `aria-hidden="true"`、`display:none` / `visibility:hidden` / `opacity:0` 的元素不算打开；开场舞台自身不算；除只靠 `hidden` 显隐的 Help Center / Sign in / Backup / ⋯ 菜单外，需带 `.is-visible` 或 `.open`，避免已关闭但仍挂载的对话框误挡开场。
- **测试**：新增 `src/ui/coldStartOpeningStageRespectOpenPanel.test.js`（8 例）：干净首次访问照常出开场；Why Samatia 打开时延迟出卡既不出开场也不关 deck，之后用户关掉 deck 再出卡可正常出开场；Help Center、Sign in（`closePanel`）、bootstrap 之后创建的 Support、Preferences ⋯ 菜单同理；其它可见 dialog 会挡、`hidden` / `aria-hidden` / `display:none` / 祖先隐藏 / 缺少 `.is-visible` 的已关闭 dialog 不误挡；手动重播仍可打开且关闭照常；已看过后关闭立即生效。`7c8cbe090` 的 `coldStartOpeningStageNoRetriggerAfterRitual.test.js` 继续通过。
- **状态**：未推远端、未开 PR、未标已验。
