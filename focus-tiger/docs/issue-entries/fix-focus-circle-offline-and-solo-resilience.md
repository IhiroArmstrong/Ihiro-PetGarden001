---
ledger: Focus Circle / Quiet Together 灯笼：离线、单人态与云端 was-here 时间戳边界加固
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/focus-circle-offline-and-solo-resilience

- 日期：2026-12-26（Asia/Shanghai）
- 基线：origin/develop `839f6e0d8`
- 分支：`fix/focus-circle-offline-and-solo-resilience`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

不改 ISSUE_LEDGER.md 已有行。

## 审计范围

- 云端：`cloud/src/routes/focusCircle.ts`、`cloud/src/routes/lanternPresence.ts`、`cloud/src/lib/focusCircle*Kv.ts`、`cloud/src/lib/lanternPresenceKv.ts`、`cloud/src/index.ts` 路由分发与限流。
- 前端纯 core：`focusCircleMembership.js`、`focusCirclePresence.js`、`focusCircleOnline.js`、`focusCircleWitness.js`、`focusCircleBeside.js`、`focusCircleWasHere.js`、`focusCircleIdentity.js`、`quietTogetherPresence.js`、`cloudApiClient.js`、`cloudPresenceDegradedHint.js`。
- `src/ui/` 调用方只读核对：失败时按 `result.reason` 映射到本地化文案，不直接展示原始错误。

## 发现的真实漏点（已修）

- `was_here_mark` 只校验 `markedAtMs` 是有限数字，没有校验是否落在 Date 可表示范围（±8.64e15）。传入 `1e20` / `-1e20` 会被写入 KV；之后同圈其他成员的 `presence_peek` 在 `countHereTodayOthers` → `toLocalDayKey` 的 UTC 兜底里调用 `new Date(ms).toISOString()` 抛 RangeError，被路由兜底成 500 `kv_failed`，直到该成员重新上报正常时间。`status` 的 beside「邀请的人今天来过」路径同样会受影响。
- 修复：
  - `cloud/src/lib/focusCircleWasHereKv.ts` 新增 `isFocusCircleEpochMs`；`toLocalDayKey` 对非有限 / 超范围时间戳返回 `""`（永不等于任何 viewerDayKey，相当于忽略该条记录），因此修复前已写入的脏数据也不会再让 peek / status 变成 500。
  - `cloud/src/routes/focusCircle.ts` `was_here_mark`：超范围 `markedAtMs` 与缺失一样回退为服务端当前时间，不再落盘。

## 已稳健、用回归单测锁定的部分

- 前端 core 请求：离线 `TypeError: Failed to fetch`、`AbortError`、408 超时、500/502/503/504、429、空响应 / 204 null / HTML 502 页 / 畸形 JSON，全部收敛为受控 `reason`（network / timeout / rate_limited / bad_payload / bad_response），不向外抛、不携带原始 HTTP / TypeError 文本；`postCloudJson` 默认 12s 超时并 abort，membership / witness / beside / was-here / identity 另有 `withFocusCircleRequestTimeout`。
- 单人 / 零在线：`memberCount` / `onlineCount` 负数钳到 ≥ 0；presence `sittingOthers` 负数或非数判为 bad_payload、上限 7；灯笼 `sitting = 0` 合法、上限 9999。
- 轮询：status 轮询有 in-flight 锁、429 退避 20s、membership 清空即停；presence / witness / 灯笼 Idle 观察轮询与心跳有 in-flight 锁、间隔 ≤ 0 回退默认值（不会 tight-loop）、stop 后不再发请求；在线心跳吞掉注入的 rejection，dispose 后停止；失败期间不产生 unhandled rejection。
- 云端入参：非法 JSON、非对象 body、错误 schemaVersion、`__proto__` / `constructor` 等 action 与 id、超长字段均返回受控 400，且不写 KV、不回显输入；成员 id / 会话 id 必须是 UUID，KV 解析时过滤非 UUID 键。
- 云端单人 / 空房间：单人圈 memberCount / onlineCount 为 1、sittingOthers / hereTodayOthers 为 0；最后一人离开删除圈子及附属 KV；过期 presence 不计入；灯笼空房间 sitting 为 0，未知会话 leave 幂等，损坏 KV 记录按空房间处理。
- 零 PII：路由不打日志；KV 缺失 / KV 抛错统一返回 `kv_missing` / `kv_failed`，不带 IP、邮箱、内部错误或堆栈；非法昵称不回显。

## 观察（本刀未改）

- `status` 对非成员（只要知道 circleId）仍返回圈子邀请码 `code`。circleId 为随机 UUID，且只发给成员，风险低；是否收紧属于产品/契约决定，留给后续。
- `online_leave` 不校验成员身份，知道 circleId + memberId 的请求可清掉该成员的在线 / 在坐状态；两者都是 UUID，风险低。

## 测试

- 新增 `src/core/focusCircleOfflineAndSoloResilience.test.js`（11 条）。
- 新增 `cloud/src/routes/focusCircleOfflineSoloResilience.test.ts`（8 条）。
- 相关前端 core 单测 Node 24 / Node 20 均 286/286 通过（0 skip）；cloud 单测 Node 24 / Node 20 均 447/447 通过（0 skip）。
