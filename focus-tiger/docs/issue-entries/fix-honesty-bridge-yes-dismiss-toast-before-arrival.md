---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/honesty-bridge-yes-dismiss-toast-before-arrival · Honesty 桥接点 Yes 进 Arrival 时「Quiet time elsewhere counts, too.」压住心情首排

P2 叠层。基线 `origin/develop` `06e4f096a`。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` 已有行。

## 根因
- Honesty 补登记账后 `notifyRecorded` 以中置样式显示 `HONESTY_CHECKIN_RECORDED`（「Quiet time elsewhere counts, too.」）约 4.5s，随后 Honesty 桥接卡出现。
- 用户点桥接 Yes → `onAccept` → `startArrivalPracticeFromChrome()` → `arrivalPractice.start()` 挂载 `#arrival-practice`。这一路没有任何地方收起中置确认胶囊，胶囊继续停留到计时结束，压在 Arrival 的「What is present right now?」和第一排心情按钮上。
- 现有 `MINDFUL_TOAST_PANEL_YIELD_CSS` 只处理 bottom 位置；F-144 的中置避让只针对 `#tiger-reflection-moment`。

## 改动
- `src/ui/MindfulAcknowledgeToast.js`：构造时用 `MutationObserver` 监听 `#arrival-practice` 挂载（Arrival 关闭时该节点会被移除，再次进入会重新挂载）。挂载时若中置确认胶囊仍可见，立即 `hide()` 并 `clearTimeout` 取消自动隐藏计时，避免残留计时影响之后的提示。bottom 提示不变。`dispose()` 断开观察。
- 不改 `src/main.js`（B1 行数上限；且 `main.js` 与在途 PR #2513 同文件）。桥接 No / 关闭不挂载 Arrival，胶囊照常显示到自动隐藏。
- 新增定向单测 `src/ui/honestyBridgeArrivalToastDismiss.test.js`（6 条）。

## 验证
- 新增单测 6/6 通过；`MindfulAcknowledgeToast.panelYield.test.js` + `f144ReflectionDurationAndToastOverlap.test.js` 共 13/13 通过。
- `npm run check:bundle-prepush` 结果见汇报。
- 未做浏览器模拟点击复测。
