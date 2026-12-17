---
ledger: 5173 批量测试旁路 · 宽屏 Messages 面板打开时首页「Try touching…」提示气泡透出/叠压
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-messages-hide-hint-bubble · 宽屏 Messages 打开时隐藏摸头提示气泡

本支基于 `origin/develop` `b353c3a0`，修修复甲在 `#2135` 宽屏核图（`/workspace/verify-pr2135/02-wide-f109-inbox-labels.png`）里抓到的问题：**1280×800 打开 Messages（站内消息）面板时，首页中央「Try touching or tapping Yin's head」提示气泡从面板左缘探出，并透过半透明面板背景显示在后方**。一 PR 一事：只处理提示气泡与 Messages 面板的遮挡关系，不动顶栏、横屏提示卡、Reflection。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。

## 根因

- 提示气泡是 `IdleYinTapAnchorUI` 的 `.idle-yin-tap-anchor__hint`（`data-testid="idle-yin-tap-hint"`），居中在阿寅头顶上方；Messages 面板是 `#in-app-notification-center-panel`（`z-index` = `Z.GLASS_CARD` 18，背景 `rgba(252, 248, 240, 0.94)` 半透明）。面板在气泡之上，但气泡左右伸出面板左缘，且透过半透明底可见，所以单纯抬高 Messages 的 z-index 解决不了左缘探出。
- 气泡显隐由 `main.js` `maybeOfferIdleYinTapHint()` → `isIdleYinTapOverlayBusy()` → `deriveIdleYinTapOverlayBusy()` 决定。契约表 `overlaySlotContractRegistry.js` 中 `IN_APP_NOTIFICATIONS` 已写 `blocksIdleYinTap: true`、`snapshotField: 'inAppNotificationCenterOpen'`，但 `buildOverlaySnapshot()` 与 `main.js` `buildLiveOverlaySnapshot()` 从未写入 `inAppNotificationCenterOpen`，所以 Messages 打开时 overlay busy 仍为 false，气泡保持显示。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/IdleYinTapAnchorUI.js` | 在气泡自身样式里加一条 `body:has(#in-app-notification-center-panel.is-open:not([hidden])) .idle-yin-tap-anchor__hint { display: none !important; }`。Messages 打开（`open()` 去 hidden、加 `is-open`）时只隐藏气泡；`close()` 恢复 hidden、去掉 `is-open` 后 `:has()` 不再匹配，气泡按原逻辑恢复。沿用仓库已有的 `body:has(...)` 遮挡隐藏写法（如 `homeLayoutV2ResponsiveZIndexFix.js`）。不改 JS 显隐逻辑、不改快照/仲裁（避免牵动 blocksEnterSleep 等其他读者），不改摸头热区。 |
| `src/ui/fix-wide-messages-hide-hint-bubble.test.js` | 新增回归单测 3 条：规则存在；规则依赖的面板 id 与 open/close 状态切换存在；规则只作用于气泡，不动热区与锚点。 |

## 验证

- 相关单测：`IdleYinTapAnchorUI` / `idleYinTapGate` / `idleYinTapHintGate` / `overlaySlotArbitration` / `homeLayoutV2TopBar` 及新增回归测试共 162 通过（含新增 3 条，0 失败）
- `npm run audit:entry-signal-lint` OK
- `npm run docs:check` OK
- `npm run build` OK

### `/?product=1` Playwright 模拟鼠标点击（`vite preview` 5184）

- 1280×800：首页气泡可见（`01a-wide-home-before-messages.png`）→ 点顶栏 `‹` 展开 → 点铃铛打开 Messages：面板可见，气泡 `display: none`，左缘无探出、面板后无透出（`01-after-1280-messages-open.png`）→ 点 `×` 关闭：气泡恢复可见（`02-after-1280-messages-closed.png`）。0 console error / 0 pageerror，无 Lab 面板。
- 375×812：首页气泡可见但被 Calm 卡与 TODAY 卡夹住、文字被遮（既有窄屏排版问题，非本支引入）→ 拉起 `Sit options` 抽屉 → 点 `Messages`：面板打开，气泡 `display: none`，无叠压（`03-after-375-messages-open.png`）→ 点 `×`：回到首页，气泡恢复到打开前同样状态（`04-after-375-messages-closed.png`）。0 console error / 0 pageerror，无 Lab 面板。
- 修前对照：`00-before-1280-messages-bubble.png`。

#### 4 维度结论

截图目录 `/workspace/retest-wide-messages-hide-hint-bubble/`：`00-before-1280-messages-bubble.png`（修前）、`01-after-1280-messages-open.png`、`02-after-1280-messages-closed.png`、`03-after-375-messages-open.png`、`04-after-375-messages-closed.png`。

1. **Bug**：本单问题已修。修前 `00` 中宽屏 Messages 打开时气泡从面板左缘探出「Try touchi」、并透在半透明面板后方；修后 `01` 中气泡完全隐藏，左缘无探出、面板后无透出。`02` 关闭 Messages 后气泡正常恢复。`03` 中 375 打开 Messages 时气泡同样隐藏，无叠压；`04` 关闭后回到首页，气泡恢复到打开前同样状态。
2. **体验**：`01`→`02`、`03`→`04` 打开/关闭 Messages 路径顺畅，关闭后提示恢复，无新增体验问题。
3. **UI 排版与样式**：`01` 宽屏 Messages 面板干净。既有问题（非本支范围）：375 首页「Try touching…」气泡位于 Calm 卡与 TODAY 卡之间，被两卡遮住大半，几乎不可读（`04` 可见）；375 顶栏品牌「Samatia」被裁切（修复乙范围）。
4. **是否可接受**：就本单而言可接受。模拟测试不等于账本人工验收，待 Armstrong 人工确认。

## 未做

- 未标已验、未 push、未开 PR
- 未改 `ISSUE_LEDGER.md`
- 未补快照字段 `inAppNotificationCenterOpen`（会同时影响 blocksEnterSleep 等读者，超出本单视觉范围，仅记录）
