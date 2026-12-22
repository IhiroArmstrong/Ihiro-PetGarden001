---
ledger: 知识库条目注册、闲置外壳编排、场景动画分发、共修并肩、提醒偏好与 ICS 导出 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 知识库条目注册、闲置外壳编排、场景动画分发、共修并肩、提醒偏好与 ICS 导出 6 模块边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `7d81d0aeb`，分支 `test/core-kb-idle-chrome-scene-dispatch-and-reminder-ics-edge-guard`。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `src/core/kbLiveEntryRegistry.js` | 稳健。静态行与嵌套数组均 `Object.freeze`，改写行或追加会抛 TypeError；全部行 id 唯一；衍生的典藏印章 / RitualFlow 行冻结且都带 `KB-FUNC-xxxx` 目录 id；菜单代理行只含 menu / ritual 两类，多次调用结果一致，返回的是新数组。注册表不接受外部键查询，无原型键入口。 |
| `src/core/idleChromeOrchestration.js` | 稳健。`__proto__` / `constructor` / `toString` 等原型键、未知或非字符串 proxy 一律返回 null（用 `Object.hasOwn`）；hint 反查忽略原型键；缺失 handler 在严格模式抛错、非严格只记日志，且不会先关闭菜单；锁定行转交温和提示，提示函数抛错被隔离；空 DOM 目标（锁装饰、提示点）直接返回；阶段优先级 focusing > arrival > overlay-suppress > bridge > idle。 |
| `src/core/sceneAnimationDispatcher.js` | 稳健。未知 / 原型键事件返回 `unknown-event` 且不播放；加权抽取处理空池、非数组、NaN / 负权重与 random 返回 NaN / 1；冷却表丢弃非有限值，`__proto__` 不污染原型；时钟回拨仍视为冷却中，到边界即解除；配额失败时冷却保留在内存；每日欢迎每天只播一次、被门控时不消耗额度、跨日重置；损坏每日状态与空 / 抛错存储均安全。 |
| `src/core/focusCircleBeside.js` | **发现 1 个真实 P2，已最小修复**（见下）：生成 / 撤销并肩座位码后，本地快照丢失 `besideSeatedCount`，已入座人数被重置为 0。其余边界稳健：损坏 JSON / 非对象回退 null；非法码被过滤；非有限 remaining 回退默认额度，负数入座数归 0；座位图形把 NaN / Infinity / 负数归 0、总数封顶 8、入座数不超过总数；快照写入在配额失败或静默不落盘时返回 false；网络失败、非法响应码、无圈子时不改快照。 |
| `src/core/reminderPreference.js` | 稳健。字符串 / 数组 / 非数字 / 小数 / 越界时分一律归一为 null；损坏存储读成关闭；写入与清除在抛错存储下返回 false，不假报成功；非法值不写入；到达判定含等于边界，00:00 与 23:59 正确，非法日期返回 false；横幅可见性辅助函数对缺失 DOM 与 querySelector 抛错安全。 |
| `src/core/icsReminderExport.js` | 稳健。缺失 / 非整数偏好抛 `ics_missing_preference`，越界抛 `ics_invalid_preference`；SUMMARY / DESCRIPTION 的 CR / LF 转义为 `\\n`，UID / URL 去掉 CR / LF，注入无法新增属性或组件；输出全部为 CRLF；折行不超过 75 个 UTF-8 字节且不拆开代理对；23:58 + 20 分钟的 DTEND 正确跨日；非 Date 的 now 回退当前时间；序号在损坏存储下回 0，配额失败仍返回递增值。 |

## 真实 bug：生成 / 撤销并肩座位码后已入座人数被清零（P2）

- **根因**：`issueBesideSeat` 与 `revokeBesideSeat` 成功后重写本地并肩快照，只写 `unused` / `remaining` / `invitedWasHere` / `invitedWasHereName`，没有写 `besideSeatedCount`。云端 `beside_issue` / `beside_revoke` 响应（`besideFieldsForMember`）其实带有 `besideSeatedCount`，但客户端丢弃了它。`readBesideSnapshot` 对缺失字段回退为 0。状态轮询走 `focusCircleMembership.js` 的 sink，那里在字段缺失时会保留旧值，所以只有这两条写路径有问题。
- **影响**：圈子里已有人用座位码入座（首页并肩图形中有淡金色人形）时，发起人生成或撤销一个座位码，`FocusCircleControlsUI` 随后 `refresh()`，淡金色人形会立刻变回普通描边，直到下一次状态轮询才恢复。
- **最小修法**：新增 `resolveBesideSeatedCountForWrite(body, storage)`：响应给出有限的 `besideSeatedCount` 时采用服务端值（含显式 0）；缺失或非法时保留本地已存的入座数。issue 与 revoke 写快照时都带上该字段。
- **修前 / 修后**：
  - 本地入座数 3，issue 响应 `besideSeatedCount: 3`：修前快照入座数变为 0；修后保持 3。
  - 本地入座数 3，revoke 响应 `besideSeatedCount: 3`：修前变为 0；修后保持 3。
  - 3 条回归用例在基线 `focusCircleBeside.js` 上失败（新增 50 条中 47 通过 / 3 失败），修复后 50 / 50 通过。

## 观察项（非真实 bug 或需拍板，未改代码）

- `focusCircleBeside.js`：issue / revoke 响应若缺少 `besideRemaining`，`Number(undefined)` 为 NaN，序列化成 null，读回时 `Number(null)` 为 0，剩余额度显示 0 并禁用生成按钮。当前云端响应始终带 `besideRemaining`，正常链路不会出现，仅记录。
- `focusCircleBeside.js`：issue 成功但本地快照因配额写失败时仍返回 `ok: true`。座位码已在云端生成，返回码本身可用，下次状态轮询会补齐列表；不算假报成功。
- `icsReminderExport.js`：调用方显式传入 Invalid Date 作为 `now` 时，DTSTAMP / DTSTART / DTEND 会写成 `NaN...`。唯一调用方 `ReminderPreferenceUI.js` 不传 `now`，不可达。
- `idleChromeOrchestration.js`：`invokeHandler(handlers, 'toString')` 会取到 `Object.prototype.toString` 并调用。handler 名全部来自内部静态表，外部无法指定，仅记录。
- `sceneAnimationDispatcher.js`：损坏存储把 `welcome` 写成字符串 `'false'` 时，`Boolean('false')` 为 true，当天欢迎不再播放。应用自身只写布尔值，仅记录。

## 新增测试

- `src/core/kbIdleChromeSceneDispatchAndReminderIcsEdgeGuard.test.js`：6 个模块的边界护栏，共 50 条（含 3 条 P2 回归）。

未使用 `mock.module`，未新增 skip，测试中的存储键均引用模块导出常量。
