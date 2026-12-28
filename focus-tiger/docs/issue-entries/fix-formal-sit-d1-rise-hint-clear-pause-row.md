---
ledger: 'Testie T45 P2-1 · 正式静坐 d1-rise 提示条被 Pause / Add 5 min 下方状态行叠盖'
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/formal-sit-d1-rise-hint-clear-pause-row

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `9f6eef9b9`。只改 `ColdStartSteppedHintStrip.js`、`coldStartSteppedHintStripWideClearance.test.js`，新增本记单；未动 `ISSUE_LEDGER.md` 与其它 UI 文件。

## 根因
- 1440×900 复现（`/?product=1`，Sit with Yin → Calm → Meditation → Here & Now → 10 min）：进入 Focusing 时 `d1-rise` 已被既有宽屏避让放到 `Pause` / `Add 5 min` 按钮行下方 `[350, 104, 1090, 141]`，按钮行 `[638, 64, 802, 96]`，本身不重叠。
- 点 `Pause` 后，`#focus-sit-adjust` 在按钮下方显示状态行「Paused. The clock is holding.」`[632, 102, 808, 119]`，整列底边由 96 增至 119；`Resume` 后「Sitting again.」、`Add 5 min` 后「Added 5 minutes…」同样保留状态行。
- `applyWideClearance` 的坐禅控件矩形只取 `[data-testid="focus-sit-pause"]` 与 `[data-testid="focus-sit-add-five"]` 两个按钮的并集（底边 96），不含状态行；且只在挂载后的 microtask / 双 rAF / 150ms / 700ms、resize 与语言切换时重算，暂停发生在这些时机之后也不会重算。于是提示条停在 y=104，状态行（102–119）压在提示句中段。T45 截图 `01-formal-sit-paused.png` 中压住文字中段的正是这行状态文案（按钮本身在提示条上方）。

## 改动
- 坐禅控件矩形改为按钮并集与整个 `#focus-sit-adjust` 列（含可见状态行）的并集；状态行隐藏时列底边仍为按钮底边，Focusing 初始位置不变。
- `bindWideClearance` 对 `#focus-sit-adjust` 与 `#ft-home-v2-skeleton-topbar` 挂 `MutationObserver`（hidden / class / style / 子节点 / 文本）与 `ResizeObserver`，列出现、状态行显示或隐藏、尺寸变化时按一帧合并重算；忽略提示条自身的内联样式变更，避免循环；`destroy()` 断开观察器、取消帧与计时器、移除 resize 监听。
- 间距沿用既有 8px：暂停态提示条顶边 127、底边 164，阿寅耳朵顶端约在 156–158 以下仍有空隙；若加大到 12–16px 会压到耳朵顶端，故未加大。
- 提示条仍为普通流 + `translate`，不引入 fixed / absolute / z-index。

## 验证
- 定向单测 `coldStartSteppedHintStrip*.test.js`：新增 5 条（Focusing 不变、暂停状态行、Resume / Add 5 min 状态行与状态行消失回位、列晚出现 + 变更触发重算 + 销毁断开、自身变更不触发）。
- 1440×900 与 1280×800 浏览器实测：Focusing 提示条顶 104；Pause / Add 5 min / Resume 后顶 127，状态行底 119，间距 8px，重叠 0。
- 备注：Focusing 开场约 1–3 秒的 `moment-whisper`「Sitting quietly together.」仍会短暂落在提示条同一高度（既有已知现象，非本单按钮列问题；下移会压到阿寅耳朵）。
