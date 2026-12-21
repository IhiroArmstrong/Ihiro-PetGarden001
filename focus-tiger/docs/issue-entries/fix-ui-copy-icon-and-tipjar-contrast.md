---
ledger: P2 走查批次 E/G · 偏好保存提示与 Tip Jar 灰字对比度
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/ui-copy-icon-and-tipjar-contrast · 偏好保存提示核对、Tip Jar 空态灰字对比度、Focus Coins 5 分钟口径核对

本支基于 `origin/develop` `16e75567f`。三项走查发现逐条按代码事实核对：仅第 2 项改动产品代码；第 1、3 项核对后确认现行实现/文案正确，不改。不改 `ISSUE_LEDGER.md` 已有行，未 push、未开 PR、未标已验。

## 逐项结论

1. **提醒偏好 / 收工时间保存提示 vs 确认图标 — 不改。**
   - `ReminderPreferenceUI.js` 与 `WorkEndPreferenceUI.js` 的确认按钮常态显示 `→`（初始 `this.confirmBtn.textContent = '→'`，渲染时 `showSaved ? '✓' : '→'`）；`✓` 只在保存成功后的 2.2 秒闪现（`SAVED_FLASH_MS = 2200`，提交 a9eb666c3「confirm flash turns the arrow into a green checkmark」）。
   - 提示文案 en `Tap → or press Enter to save.` / `Press → to save`、zh `点右箭头，或按回车保存。` / `按 → 保存`、ja `→ をタップ、または Enter で保存。` / `→ で保存` 描述的正是常态的 `→` 按钮，与图标一致。若改成 `✓`，反而会在用户准备保存时指向一个尚未出现的图标。
2. **Tip Jar 顶行灰字对比度 — 已改。** `src/ui/TipJarUI.js` 的 `.yin-tip-jar__badge-empty`（`TIP_BADGES_EMPTY`「Kindness badges appear here after you tip.」）文字色由 `rgba(92, 67, 48, 0.72)`（浅底上约 4.0–4.2:1）改为 `var(--ft-ink-secondary, #52473b)`（约 8:1），与 Guided Meditation 播放页辅助按钮调整后的次级墨色同级。同文件 `.yin-tip-jar__badge-note` 未在本次范围内，未改。
3. **时长选择页 Focus Coins 5 分钟口径 — 不改。** `src/core/focusCoinsLedger.js`：`STAY_MINUTES_PER_POINT = 5`，Stay 档 `durationPointsForTimedSession` 为 `floor(minutes / 5)`，实测 4 分钟 0 点、5 分钟 1 点。Breath（MicroRitual）可选 1/3/5/10/20 分钟，坐满后按时长点 + 每日微仪式 +1 发放（`applyBreathPracticeFocusCoinsGrant`）。Sit with Yin 预设从 10 分钟起（`FOCUS_DURATION_OPTIONS_MINUTES = [10, 15, 25, 45]`），但规则门槛确为 5 分钟，且该提示同时挂在 Breath 选择页。`focusCoinsDurationHint.test.js` 也锁定三语提示须写出 5 分钟。故文案不属过时或误导。

## 改动文件

- `src/ui/TipJarUI.js`：空态善意徽章提示文字色加深。
- `src/ui/uiCopyIconAndTipJarContrast.test.js`：新增定向单测，锁定第 1 项提示与常态 `→` 一致、第 2 项新色值、第 3 项 5 分钟门槛。

## 未做

- 未改提醒/收工提示文案、未改 Focus Coins 提示文案。
- 未 push、未开 PR、未标已验。
