---
ledger: 安静共修与圣殿勋章/权益门控 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 安静共修与圣殿勋章/权益门控 6 模块边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `7d81d0aeb`，分支 `test/core-quiet-together-and-sanctuary-badges-entitlement-edge-guard`。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `src/core/quietTogetherIdleSchedule.js` | **2 处真实边界缺陷，已最小修复**：`opts` 为 `null` 时读 `opts.storage` 抛 TypeError；`delayMs` 为 NaN / 负数 / `Infinity` 时原样传给 `setTimeout`（`Infinity` 被钳成 1ms 立即触发）。修法与上一批 `focusCircleWitnessIdleSchedule.js` 一致：`null` opts 视作 `{}`，非法 `delayMs` 回退 `LANTERN_PEEK_IDLE_MS`。离开 IDLE 停止观察者、重复同步均正常。 |
| `src/core/quietTogetherLanternLayout.js` | 稳健。模块只导出 CSS 常量（宽/窄锚点、问候语上方间距、下限），没有依赖视口数值或灯笼数量的计算，不存在 NaN 坐标或重叠计算路径。 |
| `src/core/quietTogetherPreference.js` | **1 处边界缺陷，已最小修复**：`setQuietTogetherEnabled(storage, enabled, null)` 在写入之后读 `opts.dispatch` 抛 TypeError。修法：`null` opts 视作 `{}`。损坏 JSON、非对象、`enabled: 'false'` / `0`、`__proto__` 键、存储抛错均回退为默认开启；配额写入失败不抛错。 |
| `src/core/quietTogetherPresence.js` | **7 处真实 P2，已最小修复**（见下）。 |
| `src/core/sanctuaryBadges.js` | **2 处边界缺陷，已最小修复**：`computeSanctuaryBadgeTargetCount(null)` 抛 TypeError；`lifetimeMinutes` / `scoreEligibleLifetimeMinutes` 为 `Infinity` 时目标数直接到上限 17。修法：非对象 summary 视作 `{}`，非有限数值按 0 处理。原型键 id 由 Map / 目录比对天然拒绝；损坏练习日存储回退空列表。 |
| `src/core/sanctuaryEntitlementGate.js` | **2 处真实缺陷，已最小修复**：持久化里 `unlocked` 为字符串 `"false"` / `"true"` 或数字 `1` 时 `Boolean()` 判定为已解锁 Lifetime；注入的 `now` 返回非法 Date 时 `toISOString()` 抛 `Invalid time value`，已由服务端确认的付款解锁不会落盘。修法：仅 `unlocked === true` 视为解锁；新增 `safeUnlockedAtIso`，非法时钟回退当前时间。损坏 JSON、存储抛错、配额失败内存兜底、回跳确认异常响应均稳健。 |

## quietTogetherPresence 修复明细

1. **慢心跳重叠 / 乱序覆盖**：心跳间隔到点时上一次请求未返回会再发一次，较早请求晚到会把较新的在坐人数覆盖（实测旧响应把 9 改回 2）。修法：同一会话内心跳在途锁（按会话 id 记锁，旧会话挂起的请求不阻塞新会话）。
2. **`heartbeatMs` 为 0 / 负数**：`setInterval` 紧循环（200ms 内 186 次请求）。修法：非有限或 ≤ 0 的间隔回退默认值。
3. **空闲观察者 `intervalMs` 为 0 / 负数 / NaN**：紧循环（300ms 内 277 次 peek）。修法同上。
4. **非法延迟**：`scheduleLanternPeek` / 观察者首次延迟遇 NaN / 负数 / `Infinity` 原样传入。修法：回退默认延迟。
5. **上一段会话的 leave 晚到**：离开后马上再次坐下，旧 leave 响应会把新会话的在坐人数覆盖（5 → 1）。修法：仅当当前没有活跃会话（`sessionId === null`）时才采用 leave 响应。
6. **关闭 Quiet Together 后在途 peek 晚到**：在途 peek 期间关闭开关，peek 返回后仍写回在坐人数。修法：peek 返回后若已被停用（期间出现过 disabled，或此刻已不满足启用条件），清空快照并返回 `disabled`。
7. **非数字 sitting 与 busyProbe 抛错**：`sitting` 为 `null` / `true` / `[]` / 空串时被 `Number()` 强转成 0 或 1 当作有效人数；busyProbe 抛错会让 peek 直接 reject。修法：只接受数字或非空数字字符串；busyProbe 抛错按不忙处理。

## 观察项（未改代码）

- `quietTogetherPreference.js`：配额写入失败时返回请求的 `{ enabled }`，但存储仍是旧值，界面开关与下次读取可能不一致。调用方未使用返回值，属于存储不可写时的固有限制，仅记录。
- `quietTogetherLanternLayout.js`：纯常量模块，本次只做常量合法性断言。

## 新增测试

- `src/core/quietTogetherSanctuaryBadgesEntitlementEdgeGuard.test.js`：49 条，其中 15 条回归用例在基线 `7d81d0aeb` 上失败、修复后通过。
- 未使用 `mock.module`，未新增 skip，测试与本文档不含未注册的本地存储键字面量。
