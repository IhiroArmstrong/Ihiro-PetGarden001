---
ledger: 'Testie T13 · #2663 Inner Mirror 月回看展开卡死 P1-1 + 入口可见性 P2-1'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/inner-mirror-monthly-review-expand-freeze-p1 · 月回看展开卡死与入口可见性（2026-12-26，Asia/Shanghai）

基线：最新 `origin/develop` `ac62de000`（已含 #2663 月回看只读视图）。未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md`。

## 根因（P1-1）

`installInnerMirrorMonthlyReview` 用 `MutationObserver` 观察 `document.body`（`childList` + `subtree` + `hidden` 属性）。展开后 `open === true`，观察回调排入的 `sync()` → `refreshAll()` 会对已展开的视图调用 `view.render()`。`render()` 每次都会重写 `textContent`（替换子节点，属于 childList 变更）、切换 `panel.hidden` / `stats.hidden` 等，并清空重建主题 `<li>`。这些自身写入再次触发观察 → 再排 `sync()` → 再 `render()`，形成微任务死循环，主线程无法回到事件循环，页面失去响应。收起状态时 `refreshAll()` 不重绘，所以只有展开后才卡死，与 Testie T13 两次探针在点击「Look at this month」后挂到 210s watchdog 一致。

## 修复

| 文件 | 处理 |
|---|---|
| `src/ui/innerMirrorMonthlyReviewUI.js` | P1-1：观察回调忽略目标全部落在 `inner-mirror-monthly` 子树内的变更记录；`sync()` 期间先 `disconnect()`，结束后 `takeRecords()` 丢弃自身写入再重新观察（双保险）。外部变更（Inner Mirror 区块增删 / 显隐、周回看区域变化）仍会触发同步与刷新，未删除、未放宽任何断言。 |
| `src/ui/innerMirrorMonthlyReviewUI.js` | P2-1：Inner Mirror 区块从隐藏变为可见时，把「Look at this month」按钮 `scrollIntoView({ block: 'nearest', behavior: 'smooth' })` 一次（之后的变更不重复滚动，不抢用户滚动位置）；点击展开时把月回看区块滚入可视区。`scrollIntoView` 缺失或抛错时静默跳过。不改 Thought Drop 卡片布局与样式。 |
| `src/ui/innerMirrorMonthlyReviewUi.test.js` | 新增 6 条回归：模拟浏览器式 MutationObserver（textContent / 子节点 / hidden 变更在微任务投递），EN / ZH / JA 展开后 render 次数有界（≤ 2，原代码实测冲到 40 次上限）、内容渲染、可收起、0 console.error；外部变更仍刷新已展开视图；显示时按钮滚入一次、展开时区块滚入、收起不滚动；`scrollIntoView` 缺失或抛错不报错。 |
| `docs/issue-entries/fix-inner-mirror-monthly-review-expand-freeze-p1.md` | 本记录。 |

未改 `ConfideToYinUI.js`、`innerMirrorMonthlyReviewBootstrap.js`、locale 文件、`localeSliceModules.js`。

## 验证

- 回归测试在修复前的 `innerMirrorMonthlyReviewUI.js` 上：EN / ZH / JA 展开用例 render 计数达到 40 次上限而失败，滚动用例失败；修复后全部通过。
- Node 24.24.0 与 Node 20.20.2：月回看 UI + Inner Mirror 核心 + Thought Drop / Confide 相关 12 个测试文件，115/115 通过，0 skip。
- 门禁：`docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check`。
- 未跑 Playwright / 模拟点击；真机复测 EN / JA 展开待跑，不标已验。
