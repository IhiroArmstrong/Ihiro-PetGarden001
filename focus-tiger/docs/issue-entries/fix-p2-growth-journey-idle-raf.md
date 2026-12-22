---
ledger: 挂机稳定性巡检 · P2 · Home v2 Where 卡滚动钉住循环在空闲时仍每帧 requestAnimationFrame（约 60fps 空转）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-growth-journey-idle-raf

状态：**跟进中**（未标已验；本刀只跑纯单测，未开 Vite / Chromium，单测 ≠ 人工验收）。基线 `origin/develop` `4b851ed4a`（已含 #2413 `feat/voice-input-batch3-journey-circle`）。未改 `ISSUE_LEDGER.md`，未动 `desktop/`、语音输入核心模块及在途 bundle 触碰的文件。

## 根因
- `ui/GrowthJourneyDetailUI.js` 的 `_startV2WhereScrollPinLoop()`（acbe739c7 引入，用于在 HUD / 热力图同步等布局刷新把 Home v2 Where 卡滚回顶部时钉住用户滚动位置）在每一帧末尾都会再次 `requestAnimationFrame(tick)`。
- 只要用户把 Where 卡滚过 2px，这个循环就一直以约 60fps 运行，直到卸载或 `open()` 重置；面板空闲、窗口隐藏到后台时也照跑，长时间挂机会持续掉帧、耗电。
- 循环原先也不检查宿主是否已脱离文档或被祖先 `hidden` 收起。

## 改法
- 把无限循环改成**有界钉住段**：
  - 宿主不存在、已脱离文档（`isConnected === false`）、自身或祖先 `hidden`、`document.hidden`，或钉住位置 `<= 2` 时，立即停止且不再排下一帧。
  - 可见且已滚动时，连续 `WHERE_SCROLL_PIN_STABLE_FRAMES = 10` 帧 `scrollTop` 都等于钉住位置（即已稳定、空闲）就停止；期间若发生回弹，照旧写回钉住位置并重新计数，所以布局刷新引起的回弹仍会被纠正。
- 重新启动的入口不变：`_restoreV2WhereScroll`（`_refresh` 末尾调用）和用户 `scroll` 事件（> 2px）。循环已在运行时再次触发只重置稳定帧计数，不会叠加 rAF 句柄。
- `_bindV2WhereScroll` 成对挂上一个 `document` 的 `visibilitychange` 监听：隐藏时立刻 `cancelAnimationFrame` 并保留钉住位置；重新可见时若钉住位置 > 2，先恢复滚动位置再重新启动有界钉住段。`_unbindV2WhereScroll`（`_unmountHomeV2Where` 调用）负责移除该监听，重复挂载不会叠加。

## 定向单测
- 新增 `src/ui/growthJourneyIdleRaf.test.js`（6 条，使用手动 rAF 调度器统计待执行帧）：
  1. 滚动 > 2px 后布局回弹仍被钉回，且空闲后 rAF 停止、不再排帧；
  2. 空闲后 `_restoreV2WhereScroll` 与新的用户滚动都能重新启动，重复触发不叠加句柄，之后再次停止；
  3. 宿主脱离文档、祖先 `hidden`、`document.hidden` 时停止且不再启动；
  4. `visibilitychange` 隐藏时立即取消待执行帧，重新可见时恢复位置并重新启动，挂载/卸载时监听成对；
  5. 卸载取消 rAF、移除 scroll 与 visibilitychange 监听，之后滚动旧宿主不会复活循环；
  6. 滚回顶部（<= 2）后没有钉住循环残留。
- 把基线版本的 `GrowthJourneyDetailUI.js` 代入运行，6 条中 4 条失败；修复后 6/6 通过。
- 相关既有单测一并运行：`voiceInputBatch3JourneyCircle.test.js`（#2413）、`GrowthJourneyDetailUI.restoreCopy.test.js`、`growthJourneyDetailRhythm.test.js`、`homeV2WhereScrollHold.test.js`、`homeV2WhereCardBottomClip.test.js`、`fix-5173-f17-k27-home-v2.test.js`、`fix-f137-notebook-buttons-style.test.js`、`lotusCrystalRingMount.test.js`、`core/yinAdaptationNotebook.test.js`、`core/wideSecondaryDockCss.test.js`、`scripts/check-glass-card-factory.test.js`、`homeLayoutV2Phase2.test.js`，合计 61/61 通过。

## 备注
- 取舍：钉住段稳定后停止，若之后出现**不经过** `_refresh` / restore 路径、也不触发 `scroll` 处理的延迟回弹，要等到下一次 restore 或滚动才会纠正；`homeLayoutV2Phase2.js` 与 `LotusPondChrome.js` 自身的 restore 仍会在同步时写回位置。建议后续在 `/?product=1` 宽屏下按 `e2e/home-layout-v2-where-scroll.spec.js` 的场景做一次模拟点击确认。
