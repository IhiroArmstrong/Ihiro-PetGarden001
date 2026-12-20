---
id: feat-confide-right-dock-clear-yin
kind: feature
status: 进行中 · PR 待合
updated: 2026-12-21
---

PO 2026-12-21：Yin Lip Sync 正式版已落地，废除 2026-10-29「倾诉框临时居中可挡小老虎」旧规矩，改为倾诉框不得遮挡阿寅。`confidePanelDockPlacement` 恢复复用 T41 `confideDockPlacement`（≥900 `right` / 480–899 `bottom` / ≤479 `center`）；新增 `src/ui/confideRightDockClearYinCss.js` 由 `ConfideToYinUI#_injectStyles` 注入：宽屏右停靠卡片约 390px、右缘 22px，宽屏 `#confide-to-yin-backdrop` 透明无 blur（仍覆盖视口）；同步 `SCENARIO_TESTS.md` AE-1b 与 `confideDockPlacement.test.js`。倾诉卡仍不可拖。未改 `main.js`。模拟测试 ≠ 人工验收。
