# feat: T154-K1 Small Circle · Shared Practice 同步共修 + 4 态静默 presence_heartbeat（云端 Worker 与客户端协议底座）

- 分支：`feat/t154-k1-circle-sit-together-presence`
- 基线：`origin/develop` `dbaa3861d0b80110fb3033fae556b3297ebf1288`
- 状态：已实现，待验收（不标已验）

## 云端（POST /api/focus-circle 新 action）

- `sit_start`：成员发起同步共修。`durationMin` 严格白名单 `5 | 10 | 20`（非整数或非白名单 → 400 `bad_duration`）；`countdownSec` 省略默认 10，数值夹紧到 0..60，非数值 → 400 `bad_countdown`。服务端写入权威 `startsAtMs = now + countdownSec*1000`、`endsAtMs = startsAtMs + durationMin*60000`。
  - 若圈内已有未结束（`now < endsAtMs`）的共修：不重启，幂等加入该场并返回 `created: false`。
  - 若上一场已结束（`now >= endsAtMs`）：清理并新建，返回 `created: true`。
- `sit_join`：幂等加入进行中的共修；无进行中或已结束 → `{ ok: true, active: false, sit: null }`。
- `sit_leave`：移除本人，幂等；最后一位参与者离开则清除该场。
- `sit_peek`：返回 `{ serverNowMs, active, sit }`，`sit` 含 `startsAtMs / durationMin / endsAtMs / phase ('countdown'|'sitting'|'finished') / participants / participantCount`。结束后保留 60 秒宽限供客户端展示统一温和结束（此时 `active: false`、`phase: 'finished'`），宽限后自动清除。
- 参与者只含既有公开白名单字段：`memberId`、`joinedAtMs`、可选 `nickname` / `badgeKey`（来自身份记录）。请求中的排名、累计时长、连续天数、私人文字一律忽略、不存储、不返回。
- 所有新 action 均要求 `memberId` 在圈内名单（否则 403 `not_member`）；沿用 `/api/focus-circle` 既有限流。圈子删除时同步删除共修 KV（`circle:v1:shared-sit:<circleId>`）。
- `presence_heartbeat` 新增可选 `state`：白名单 `sitting | breathing | reflecting | finished`，非法 → 400 `bad_presence_state`；省略时保持旧行为（沿用此前状态，默认 `sitting`），旧调用方完全兼容。状态随 sitting 会话 TTL（120 秒）过期。`presence_peek` 与 `presence_heartbeat` 响应新增 `presenceStates: [{ memberId, presenceState }]`；既有 `sittingPeers` 形状不变。

## 客户端（`src/core/focusCircleSitTogether.js`）

- `startCircleSit` / `joinCircleSit` / `leaveCircleSit` / `peekCircleSit`
- `sendCirclePresenceHeartbeat({ state? })`
- `computeCircleSitPhase(sit, serverNowMs, localNowMs, nowLocalMs?)`：按服务器时钟对齐，返回 `phase`、`remainingMs`、`startsInMs`、`endsInMs`，供 T154-K2 UI 接入。
- 不新增 localStorage 键；不引入 UI 模块。UI 留给 T154-K2。
