---
ledger: Testie T28 P1-1：60 秒起手式自然结束后，起手式 Reflection 小卡与常规 Reflection 卡同时出现并重叠、盖住常规卡输入框
kind: progress
status: 待合入
updated: 2026-12-27
---

# 起手式 Reflection 小卡避让常规 Reflection 卡（T28 P1-1，2026-12-27，Asia/Shanghai）

分支 `fix/starter-reflection-overlap-t28-p1`，基线 `origin/develop` `dc14170fc`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

Testie T28 宽屏走查（R1-S11a 第 3 步）：60 秒起手式自然结束后，起手式 Reflection 小卡（`cold-start-sixty-starter-reflection`）与常规 Reflection 卡（`#tiger-reflection-moment`，「What did you notice today?」）同时出现并重叠，小卡盖住常规卡输入框。两次独立运行都复现。

## 常规 Reflection 卡的显隐契约（只读核对 `TigerReflectionMoment.js`）

- 根节点 `id="tiger-reflection-moment"`，在 `open()` 中创建并挂入容器；
- 结束时 `_finish()` 先把透明度降为 0，再在淡出后由 `_teardownDom()` 执行 `root.remove()`；
- 根节点不使用 `hidden` / `aria-hidden`。因此「节点仍在 DOM 中」即视为在屏（含短暂淡出阶段）。

## 改动

- `src/ui/coldStartSixtySecondStarter.js`
  - 新增 `isRegularReflectionVisible(doc)`：按上面的契约判断 `#tiger-reflection-moment` 是否在屏（`hidden` / `aria-hidden="true"` / `display:none` 视为不在屏）。
  - 起手式自然结束时：常规卡已在屏 → 不挂小卡，记为待弹出；否则照旧立即显示。
  - 小卡待弹出或已显示期间，用独立的 `MutationObserver` 观察 `body` 子树（childList + `hidden` / `aria-hidden` / `style`），回调用 microtask 合并。协调函数幂等，只在状态不一致时改 DOM，不会自触发循环。
  - 同帧竞态：小卡先显示、常规卡随后打开 → 小卡让位（从 DOM 移除并记为待弹出）；常规卡关闭/移除后再显示小卡，保留 R1-S11a / R1-S12a 的 Reflection 句与观察式回指。
  - 中途离开、开始新一轮起手式、`dispose()` 会清掉待弹出状态并断开观察，之后常规卡关闭也不会冒出残留小卡。
  - 语言切换重绘小卡时，若常规卡在屏则不重绘。
  - 没有常规卡时行为与原来完全一致。
- `src/ui/coldStartSixtySecondStarter.test.js`：新增 5 条定向单测（常规卡已开时不叠加、常规卡关闭后自动弹出且观察次数有界、同帧竞态让位后恢复、无常规卡立即显示、离开/新一轮/dispose 取消待弹出）。

## 范围

只改上述两个文件并新增本记录。未改 `TigerReflectionMoment.js`、`ConfideToYinUI.js`、`main.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`ConfideFreeLocalAiTrialNotice.js`、`localeSliceModules.js`。未做浏览器点击走查。
