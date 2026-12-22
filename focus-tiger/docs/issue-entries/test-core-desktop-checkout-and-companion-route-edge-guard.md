---
ledger: Desktop 结账回流与 Local AI Companion 路由六个核心模块（desktopCheckoutConfirm / Pending / Return、desktopCompanionGate / L2Route / UnloadSchedule）边界审计与最小修复
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-desktop-checkout-and-companion-route-edge-guard

基线：`origin/develop` `7d81d0aeb`。改动仅限下列 3 个目标源码、1 个新增测试文件与本条目；未改 `ISSUE_LEDGER.md`。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/desktopCheckoutConfirm.js` | **修复 1 个 P2（取消回流）**：pending 带 `sessionId` 时，`resumeConfirmableKind` 先用合成的 `?<kind>_session=<id>` 去确认，根本看不到回流 URL 上的取消标记。结果是：(a) 用户取消结账后 pending 标记不清除，桌面壳每 2.5s 的 resume 轮询会一直重新确认这个已取消的会话（每次 1–2 个请求），直到 2h 过期；(b) 若服务端对该 session 返回已生效（例如同一会话此前已支付 / 已解锁），取消回流会被报成 `success` 并播放感谢（实测 Pro、Sanctuary 在服务端返回 active 时 `?pro=cancel` / `?sanctuary=cancel` 得到 `success`）。最小修复：在解析出 kind 之后、任何「已解锁」短路与按 sessionId 确认之前，若回流 query 带该 kind 的取消标记（`pro` / `companion_addon` / `sanctuary` / `membership` / `art` / `tip`或`tea` = `cancel`），直接清除 pending 并返回 `cancel`，不发任何确认请求；同时 `resumeConfirmableKind` 与 tea 分支在 confirm 返回 `cancel` 时也清除 pending。其它 kind 的取消标记不会误取消当前 pending。其余：网络失败 / 非 JSON / postJson 同步抛错均返回 `idle` 并保留 pending 供重试；成功后清除 pending，重复 resume 为 `idle` 且不再请求；重复并发 resume 由 `main.js` 的 `resumeDesktopCheckoutInFlight` 串行化；`storage: null` 不抛错；`checkoutKindFromSearch` / `paymentThanksKindFromDesktopPending` 对原型键与非字符串入参返回 null。 |
| `src/core/desktopCheckoutPending.js` | 未发现真实 P2。损坏 JSON、非对象、原型键 kind、非法 / 非字符串 `startedAt` 均读为 null 并清除；2h 过期边界：恰好 2h 保留，超过 1ms 清除；非 Stripe `sessionId` 丢弃但保留 kind。`sessionStorage` getter 抛错（SecurityError）时 mark / read / clear / note 均不抛；配额写失败或静默不写入时由内存副本兜底，清除失败时也不会复活旧标记；非桌面壳不写入；`noteDesktopCheckoutOpened` 忽略未知 kind，优先取 body `sessionId`，异常 payload 不抛。观察（不可达，未改）：`markDesktopCheckoutPending` 注入的时钟返回 Invalid Date 时 `toISOString()` 会抛 RangeError，生产调用不注入时钟。 |
| `src/core/desktopCheckoutReturn.js` | 未发现真实 P2。桌面壳写入 `returnSurface: 'desktop'` 且不带 origin；Web 壳写入去掉尾部斜杠的 `pageOrigin`；不修改入参对象；`extra` 为 null、全局对象为 null、`desktopShell` getter 抛错均安全回退。 |
| `src/core/desktopCompanionGate.js` | **修复 1 个 P2 + 1 个防御项**：(1) P2：`desktopCompanionModelLabel` 用普通对象查表，`modelId` 为 `constructor` / `__proto__` / `toString` / `hasOwnProperty` / `valueOf` 时返回原型链上的函数或对象，Confide 状态条 `modelEl.textContent` 会显示 `function Object() { [native code] }` 之类内容；改为只接受自有键（`Object.hasOwn`），其余返回空串。(2) 防御：`shell.companion` getter 抛错时 `getDesktopCompanionBridge` / `hasDesktopCompanionBridge` 会向外抛，改为捕获并返回 null。其余：无 bridge、bridge 为原始值、`desktopShell` getter 抛错均返回 null / false；视口门禁拒绝 NaN / ±Infinity / 非数字，480px 边界允许；状态文案 key 对未知 / 原型 phase 回退 PREPARING；下载百分比夹在 [0,100]，total ≤ 0 或非有限返回 null。 |
| `src/core/desktopCompanionL2Route.js` | 未发现真实 P2。只有 fallback 路由且三个开关全开才允许生成；安全转向、攻击他人、语言未开放、五个情绪桶、空 / 原型键路由一律不生成；`companionGenerateEnabled` 仅在 ready、未 focusing 且 allowed 时为 true，`focusing` 为真值字符串也视为 focusing。 |
| `src/core/desktopCompanionUnloadSchedule.js` | **修复 1 个防御项组（加固，不计 P2）**：(1) `graceMs` 为 NaN / 非数字 / 负数时 `setTimeout` 会立刻触发（没有宽限），改为回退到产品锁定的 60s；0 仍按 0 处理。(2) `unload()` 同步抛错会从 `Promise.resolve(unload())` 之外漏出到定时器回调，改为 try/catch 隔离，unload 仍同步调用，时序不变。(3) 注入的定时器若同步触发，回调先把 `timerId` 置空、随后又被赋成已触发的 id，调度器永远显示已调度、之后不再调度；改为同步触发后不再记录 id。生产只走默认 60s `setTimeout` 与返回 Promise 的 IPC `unload`，以上三条在生产路径不可达。重复 schedule 不叠加定时器、cancel 幂等、取消后可重新调度；绑定在无 scheduler / 无可见性 bridge 时返回空 disposer；实时可见性事件优先于迟到的异步快照，dispose 后事件与快照都不再动作，快照 reject 被吞掉。 |

## 新增单测

- `src/core/desktopCheckoutCompanionRouteEdgeGuard.test.js`（38 项：Pending 8、Confirm 10、Return 3、Gate 5、L2Route 2、UnloadSchedule 10）。存储键一律通过 `DESKTOP_CHECKOUT_PENDING_STORAGE_KEY` 常量引用，不写产品键字面量。

未标已验，待人工确认。
