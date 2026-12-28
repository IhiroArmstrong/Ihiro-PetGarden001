# fix/focus-circle-offline-panel-empty-reconnecting-copy

- **日期**：2026-12-28
- **分支**：`fix/focus-circle-offline-panel-empty-reconnecting-copy`（基线 `origin/develop` `9f6eef9b914655d72ae18c9e888076565d078388`）
- **背景**：Testie T37 P2-1。Focus Circle（My circle）面板在断网 / 弱网且没有本地缓存 traces 时，同时显示空态文案 `tracesEmpty`（EN「No companion traces in the last day yet.」）和状态文案 `tracesStatus`（「Reconnecting quietly to your circle…」）。既然还没连上、没能确认列表，就不该像成功拉取到空列表一样断定过去一天没有同伴留痕，两句并排语义冲突。
- **根因**：`_showPeerTracesFromCacheOrEmpty()` 在拉取失败时先用缓存（无缓存则为空数组）调用 `_renderPeerTracesList()`，再显示重连状态。`_renderPeerTracesList()` 只要 `rows` 为空就无条件 `tracesEmpty.hidden = false`，不区分「在线且确实为空」与「离线 / 重连且无法确认」。限流（`rate_limited`）且无缓存时同理。
- **改动**（仅 `src/ui/FocusCirclePanelUI.js`）：
  - 新增 `_syncPeerTracesEmptyVisibility()`：列表有行时空态隐藏；列表为空时，若 `tracesStatus` 正在显示（重连 / 更新较慢等未能确认列表的状态）则隐藏空态，否则照常显示空态。
  - `_renderPeerTracesList()` 在空列表分支改为调用该方法，因此语言切换触发的 `_refreshTexts()` 重绘在重连期间也不会把空态带回来。
  - `_showPeerTracesStatus()` 显示状态后调用该方法，覆盖「先渲染空列表、后显示状态」的顺序。
  - 余温提示 `tracesAfterglow` 的判定只看列表是否为空，不受影响，离线无缓存且今天有同伴来过时仍保留。
- **行为**：
  - 断网 / 重连且无缓存：只柔和显示 `tracesStatus`（有余温则连同余温），`tracesEmpty` 隐藏。
  - 在线且确实为空：`tracesStatus` 隐藏，`tracesEmpty` 照常显示。
  - 断网且有缓存：显示缓存 traces + 重连提示，`tracesEmpty` 照常隐藏。
  - 从离线空态恢复到在线空态：状态清除后 `tracesEmpty` 恢复显示。
- **测试**：新增 `src/ui/focusCirclePanelOfflineEmptyCopy.test.js`（5 条，最小假 DOM + 桌面壳 `cloudPostJson` 桩）：离线无缓存隐藏空态只显重连、离线无缓存保留余温、在线空列表显示空态且无状态、离线有缓存显示缓存 + 重连且空态隐藏、离线空态 → 语言重绘仍隐藏 → 在线空态恢复空态 → 再次离线重新隐藏。既有 Focus Circle 单测全部通过。
- **边界**：未改 `preload.js`、`index.html`、`OnboardingHintsUI.js`、`AmbientSoundscapeUI.js`、`ThreeBreathsHotkeyPreferenceUI.js`、`Z_INDEX.md`、`en/zh/ja.json`、`ISSUE_LEDGER.md`、`localeSliceModules.js`、文案键与 `desktop/*`。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
