---
ledger: 'E2 桌面测试 · 宽屏首页 Begin Practice 进入呼吸时长卡时「Restore from email」浮标叠在标题上'
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/hide-restore-chip-on-duration-card

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `794d6505f`。只改邮箱空库浮标的显隐判定与 D4 接线；未动 `main.js`、避让文件与 `ISSUE_LEDGER.md`。仅覆盖 Mac 宽屏。

## 根因
`evaluateEmailJourneyEmptyLibraryChip` 只看桌面壳、首幕、欢迎序列、focusing/celebrate、是否已绑定与库是否为空，不知道呼吸时长卡（`#micro-ritual`，`micro_ritual.pick_duration`）等练习选择面板已打开；`emailJourneyD4Chrome.sync()` 因此在时长卡打开时仍把浮标设为可见，浮标（宽屏 bottom 定位）正好压在「How long shall we sit with the breath?」标题上。

## 改动
- `src/core/practiceBackup/emailJourneyEmptyLibrary.js`：新增 `practiceFlowOpen` 输入，为 true 时返回 `shouldShow: false, reason: 'practice-flow-open'`。
- `src/ui/emailJourneyD4Chrome.js`：`isPracticeFlowOpen(snapshot)` 汇总 `microRitualOpen` / `companionPickerOpen` / `focusDurationPickerOpen` / `arrivalOpen` / `ritualFlowOpen`，并以 `#micro-ritual` 是否挂载兜底；另用 `MutationObserver` 监听 `#micro-ritual` 挂载/卸载并重新 `sync()`，保证打开时长卡即隐藏、Leave 回到空记录首页即恢复。
- 新增定向单测 `src/ui/hideRestoreChipOnDurationCard.test.js`。

## 验证
- 定向单测：新单测 + `emailJourneyEmptyLibrary.test.js` + `EmailJourneyEmptyLibraryChipUI.test.js` + `lotusRitualsRightwireSwitchBoundaries.test.js` + `homeLayoutV2ChromeAndPromptsClearance.test.js`：24/24 通过；`audit:entry-signal-lint` OK。
- 1280×800 `/?product=1`（模拟 `window.desktopShell.isDesktop`，新用户，跳过首幕 deck）：首页浮标显示 → Begin Practice 时长卡标题完整、浮标隐藏 → Leave 回首页浮标恢复 → 点浮标仍打开邮箱登录/恢复面板。模拟测试 ≠ 人工已验。
