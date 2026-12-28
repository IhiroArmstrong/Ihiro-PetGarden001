---
ledger: Testie T41 观察项：Honesty Check-in 补登面板补显式关闭按钮
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/honesty-checkin-explicit-close-button

基线：`origin/develop` `9f6eef9b9`。

## 背景

Testie T41 实测：从 ⋯ 打开 Honesty Check-in 面板后，面板内没有显式关闭按钮；鼠标用户只能按 Escape 或点面板外关闭。记为观察项，不计 bug。

## 本支做了什么

- `src/ui/HonestyCheckInUI.js`：在 prompt / 时长选择 / 呼吸引导 / 完成文案四个阶段，于面板右上角追加一颗克制的 `×` 关闭按钮（`type="button"`，`data-testid="honesty-check-in-close"`）。
  - 绝对定位（`top:6px; right:8px`），脱离文档流，不改变既有排版；根节点本身是 `position:absolute`，作为定位参照。
  - `aria-label` 取既有共享关闭文案 `TIP_CLOSE`（Close / 关闭 / 閉じる）；没有通用 `CLOSE` key，未新增或修改任何 locale 文件。语言切换触发 `_refreshTexts` → `_render`，按钮随之重建并刷新标签。未设原生 `title`（`audit:entry-signal-lint` 禁止新增 native title）。
  - 点击调用 `this.hide()`，与点面板外 / Escape 走同一清理路径：清掉呼吸定时器、淡出、移除根节点与 backdrop；`main.js` 对实例 `hide` 的包装（resyncSessionChrome / syncHonestyIdleEntry）同样生效。淡出中重复点击忽略。
  - 关闭按钮追加在最后，既有「第一个按钮 = 提示 / 第一档时长」的查询顺序不变。
- 新增 `src/ui/honestyCheckInCloseButton.test.js`。

## 边界

- 改 `HonestyCheckInUI.js` 与 `sanctuaryRitualConsentPanelsEdgeGuard.test.js`（Grokie 放行：时长阶段按钮数断言由 3 改为 4，并明确 3 个时长按钮 + 1 个 `[data-testid="honesty-check-in-close"]` 关闭按钮，非弱化），新增上述单测与本条目。未碰 `index.html`、`main.js`、locale、`Z_INDEX.md`。
- 未标已验，待人工确认。
