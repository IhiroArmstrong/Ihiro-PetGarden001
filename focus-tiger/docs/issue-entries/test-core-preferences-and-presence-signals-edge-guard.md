---
ledger: 偏好状态解析与在线临在信号/同意/删除 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-preferences-and-presence-signals-edge-guard

基线：`origin/develop` `7d81d0aeb`。新增离线单测与本条目；修复 2 处真实 P2（`presenceSignalsGate.js`、`presenceSignalsDelete.js`）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/prefStateResolver.js` | 未发现需修的真实 P1/P2。损坏 JSON / 读抛错 / 缺存储回退空账本；非有限时间与负数计数归零；原型键不污染；平票或不足 3 次无 habitual。小观察 1：账本里 `minutes: null` 或非数字字符串会被 `normalizeFocusDurationMinutes` 归到默认档而不是丢弃（写入时已归一化，实际存储不会出现）。小观察 2：`noteFocusDurationChipChosen` 在账本写入配额失败时仍返回 `recordedQualifying: true`，`main.js` 据此设置 stable 待投票标记；影响限于偏好学习计数，未改。 |
| `src/core/preferencesCenterStatus.js` | 未发现真实 P1/P2。未知 / 原型键 proxy 返回空串；缺 ctx、非函数 `t`、读存储抛错均降级为 OFF / 默认语言，不抛错。 |
| `src/core/presenceFreeTextL3Consent.js` | 未发现需修的真实 P1/P2。默认 unset；损坏值读作 unset；配额失败的授权保持关闭；L3 读取开关为 false，授权后也不列出 freeText。小观察：撤回（granted → denied）若写入配额失败会静默保留 granted，但当前 L3 读取开关关闭，无实际泄露路径，未改。 |
| `src/core/presenceHumanTime.js` | 未发现真实 P1/P2。NaN / undefined / 非法字符串回退为空串或原串，不出现 NaN；数字毫秒（面板 `sortAt`）正常格式化；跨月、跨年、闰日的昨天判定正确；非法 reference / 原型键 locale 不抛错。 |
| `src/core/presenceSignalsDelete.js` | **真实 P2（已修）**：`deletePresenceSession` 与 `deleteLegacyReflectionSession` 依次写 signals 与 bundles 两个 key；其中一个写失败（配额）时返回 `storage_write_failed`，但另一半已经落盘，出现「只删了信号、bundle 还在」或「只删了 bundle、信号还在」的半删除状态，面板提示删除失败但数据已被部分删除。最小修法：删除前快照两个 key 的原始值，任一写失败时把已写成功的一半恢复为快照（原值缺失则 `removeItem`），返回值不变。 |
| `src/core/presenceSignalsGate.js` | **真实 P2（已修）**：`appendPresenceSignal` 忽略 `writePresenceSignals` 的返回值，存储缺失或配额写满时仍返回新行；`main.js` 以 `Boolean(row)` 判断 Arrival Notice 已记录并据此展示 / 标记披露，reflection / ritual 桥接也按返回行计数，形成假成功。最小修法：写入失败时返回 `null`。 |

## 修前 / 修后对比

- 修前：新增回归 7 条失败（session 删除两种半失败、失败后重试、legacy 删除半失败、缺失 key 恢复、append 配额失败、append 缺存储）。
- 修后：新增 48 条全部通过。

## 新增单测

- `src/core/preferencesAndPresenceSignalsEdgeGuard.test.js`（48 条，纯 Node 离线）

未标已验，待人工确认。
