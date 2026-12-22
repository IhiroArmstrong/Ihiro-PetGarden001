---
ledger: 共修续接槽位、赠画曝光/发放与研究周报序列化/载荷/调度 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-copractice-gift-art-and-research-schedule-edge-guard

基线：`origin/develop` `7d81d0aeb`。新增离线护栏单测与本条目，并对 2 个模块做最小修复。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/coPracticeContinueSlot.js` | 未发现真实 P1/P2。损坏 / 非对象存储、storage getter 抛错、null storage 均返回 null；晚间模板与抑制期内隐藏；非有限 now 不抛错。小观察：存储中 `templateId` 为 `constructor` / `__proto__` / `toString` 等原型键时，`OFFICIAL_TEMPLATE_LABEL_KEYS[templateId]` 取到继承属性，`templateLabelKey` 变成函数或对象；UI 侧 `t()` 对非字符串返回空串，只是文案缺失、不崩溃，且需存储被异常改写才触发，未改。 |
| `src/core/coPracticeGiftArtExposure.js` | 未发现真实 P1/P2。负数 / NaN / 非数字输入被夹到 0；Infinity 速率在达到条件后提前返回；重复调用结果一致。小观察：`maxWeeks: Infinity` 且永远达不到条件（如速率为 0）时循环不会结束；该函数是测试夹具模型，生产代码无调用方，未改。 |
| `src/core/coPracticeGiftArtGrant.js` | **真实 P2（已修）**：B 日写入成功、随后赠画写入因配额失败时，`persistCoPracticeGiftArtGrant` 返回 false 但被忽略，`noteCoPracticeGiftArtAfterTimedComplete` 仍返回 `evaluation.grant: true`，`main.js` 据此把赠画放进待展示队列，用户看到赠画仪式，但藏品并未入库；同一会话再次完成时 B 日已记录，`bDayAddedThisSession` 为 false，不会补发。修前复现：B 日写入成功、赠画写入抛 `QuotaExceededError` → 返回 `grant: true, pieceId: mountain-boat-tray`，存储 `grants: []`。最小修法：接住 persist 返回值，失败时返回 `{ grant: false, reason: 'persist_failed', pieceId }`。修后同一复现返回 `grant: false, reason: 'persist_failed'`；正常路径仍发放一次且重复完成不重复发放。B 日写入本身配额失败时原本就返回 `bDayAdded: false`，配额恢复后重试可正常发放。 |
| `src/core/coPracticeResearchSerialize.js` | 未发现真实 P1/P2。键深层排序、与键顺序无关的相等比较；NaN / Infinity 序列化为 null；`__proto__` 键不污染 `Object.prototype`（该键会从输出中丢失，研究载荷由内部构建、不含此键）；循环引用抛错而非卡死，载荷来源均为 JSON 存储，不会出现循环。 |
| `src/core/coPracticeResearchWeeklyPayload.js` | 未发现真实 P1/P2。空账本输出零计数与 7 位 dayMask；损坏日志 JSON / 畸形行忽略；越界 / 非有限分钟被夹紧；非法 consent.v 回退 1；非法 week 覆盖值原样回传但按锚点周计算边界，不崩溃。 |
| `src/core/coPracticeResearchWeeklySchedule.js` | **真实 P2（已修）**：调度器在 `runUpload()` 进行中不防重入。`main.js` 在启动时 `start()`，并在 `ft:co-practice-research-consent-granted`（退出研究后重新加入会再次触发）时再次 `start()`；若此时上传仍在进行，会并发第二次 POST，两次完成后各自排一个定时器，形成两条永久并行的调度链（重复上传 + 定时器叠加）。另外 `stop()` 只清当前定时器，上传进行中调用 `stop()` 后，上传返回仍会重新排定时器；`runUpload()` 抛错时 tick 产生未处理的 Promise 拒绝且不再续排。修前复现：上传挂起时连续两次 `start()` → `runUpload` 被调用 2 次，完成后定时器 2 个；上传中 `stop()` → 完成后定时器 1 个。最小修法：增加 in-flight 标记，进行中的 `start()`/`tick()` 只登记「结束后重跑一次」，结束后先记录已发布周再重跑；增加代次计数，`stop()` 后代次变化则不再续排（若 stop 之后又 start 过则重跑）；`runUpload()` 用 try/catch 包住，抛错按失败处理并照常续排。修后：并发 start 只上传 1 次、完成后定时器 1 个；上传中 stop 后定时器 0 个；上传抛错后仍续排 1 个定时器。损坏调度状态、配额失败标记、跨年 ISO 周（2026-W53 / 2027 年初）延迟均为正且有限。小观察：`msUntilNextWeeklyUploadWindow(Invalid Date)` 会在 `localWeekBoundsFromKey` 中无限递归导致栈溢出；生产调用均传 `new Date()`，且根因在 `coPracticeResearchIsoWeek.js`（不在本刀范围），未改。 |

## 新增单测

- `src/core/coPracticeGiftArtResearchScheduleEdgeGuard.test.js`（34 条）

未标已验，待人工确认。
