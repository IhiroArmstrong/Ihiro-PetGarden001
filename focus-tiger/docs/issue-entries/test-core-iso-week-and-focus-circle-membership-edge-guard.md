# test/core-iso-week-and-focus-circle-membership-edge-guard — ISO 周与 Focus Circle 6 个核心模块边界审计补测

- 日期：2026-12-22（Asia/Shanghai）
- 基线：origin/develop `7d81d0aeb`
- 分支：`test/core-iso-week-and-focus-circle-membership-edge-guard`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

## 审计模块

| 模块 | 结论 |
| --- | --- |
| `src/core/coPracticeResearchIsoWeek.js` | **真实 P2**：`localWeekBoundsFromKey(非法 weekKey, Invalid Date)` 时 anchor 被格式化成不匹配的周标签，递归永不终止 → `RangeError: Maximum call stack size exceeded`。已最小修复。跨年 ISO 周（2025-12-29 → 2026-W01、2027-01-03 → 2026-W53）边界正确。 |
| `src/core/focusCircleBeside.js` | 无真实 P1/P2。损坏快照回退；非有限 remaining 回退配额；写入失败返回 false 且保留旧快照；无成员/非法码不发请求；图形数夹在 [0, 8] 无 NaN。 |
| `src/core/focusCircleDayKey.js` | 无真实 P1/P2。非有限/超范围 ms 抛 RangeError，但既有 `focusCircleDayKey.test.js` 已将其锁定为「observation, current behavior」，且生产调用方均使用默认 `Date.now()`，故不改。未知时区回退不抛错。 |
| `src/core/focusCircleIdentity.js` | **真实 P2（低影响）**：`rememberFocusCircleIdentityPeekMap` 收到云端 JSON 中的 `"__proto__"` 成员 id 时，`next[memberId] = {...}` 会替换结果对象的原型（实测 `Object.getPrototypeOf(map)` 变成 `{nickname:'evil', badgeKey:'tiger'}`）；Object.prototype 未被污染，显示名查找暂不受影响。已最小修复：跳过 `__proto__` / `constructor` / `prototype` 键。损坏草稿/隐藏列表回退正常；配额失败不抛错；隐藏列表写入已过滤原型键。 |
| `src/core/focusCircleIdleSchedule.js` | 无真实 P1/P2。重复 start 先 stop，始终最多 1 个定时器；离开 IDLE 或 stop 后清零；NaN / Infinity / 负数延迟被当作 1ms（仅提前一次探测），不泄漏；无成员关系时不排定时器。 |
| `src/core/focusCircleMembership.js` | 无真实 P1/P2。损坏存储读为 null；配额失败与静默写入均经回读检测返回 null（join 报 `storage_failed`，无假成功）；离开后迟到的 status 响应标记 stale 且不复活成员关系；状态轮询 start 幂等、stop 清 interval。 |

## 修复

1. `coPracticeResearchIsoWeek.js`：递归前若 anchor 不是有效 Date，则改用当前时间，保证生成的周标签可匹配，递归只进行一层。合法输入行为不变。
2. `focusCircleIdentity.js`：构建 peek map 时跳过原型相关键。

## 测试

- 新增 `src/core/isoWeekAndFocusCircleMembershipEdgeGuard.test.js`：31 项，纯 Node 离线，无 `.skip`，无未注册 `focus-tiger.*.v1` 字面量。
- 连同既有相关单测与 `localStateKeyLiteralScan.test.js`：Node 24 与 Node 20 均 139/139 通过。
