---
ledger: Focus Circle status 不向非成员返回邀请码，online_leave 增加成员校验
kind: progress
status: 跟进中
updated: 2026-12-26
branch: fix/focus-circle-status-code-privacy-and-online-leave-membership
---

# fix/focus-circle-status-code-privacy-and-online-leave-membership

- 日期：2026-12-26（Asia/Shanghai）
- 基线：origin/develop `775a85dcb`（含 #2679）
- 分支：`fix/focus-circle-status-code-privacy-and-online-leave-membership`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

不改 ISSUE_LEDGER.md 已有行。承接 `fix-focus-circle-offline-and-solo-resilience.md` 里记下、当时未改的两处观察。

## 改动

只改 `focus-tiger/cloud/src/routes/focusCircle.ts`，新增 `focus-tiger/cloud/src/routes/focusCircleMembershipBoundary.test.ts` 与本条。

圈子没有单独的 memberToken。成员身份就是请求里的 `memberId`（UUID）是否在该圈 `record.members` 里，与 `online_heartbeat`、`presence_*`、`witness_*` 等既有成员校验一致。

1. **status 邀请码**：调用方 `memberId` 不在该圈成员名单时，响应不再返回该圈真实 6 位邀请码。仍返回 200、`ok: true`、`isMember: false` 以及原有计数字段。`code` 改为占位 `AAAAAA`（若真实码恰好是 `AAAAAA` 则用 `BBBBBB`），保证符合客户端 `/^[A-HJ-NP-Z2-9]{6}$/`。原因：`parseCircleResponse` 要求合法 `code`，随后 `refreshFocusCircleStatus` 才根据 `isMember === false` 清掉本地已失效的成员关系。若省略或置空 `code`，客户端会把响应判成 `bad_payload`，被移出圈子的用户会一直留着本地成员状态。合法成员仍拿到原来的真实 `code`。
2. **online_leave 成员校验**：在清除该 `memberId` 的在线与在坐状态之前，要求 `memberId` 属于该圈。非成员返回与其它成员操作相同的 403 `not_member`，不写 KV。合法成员的 `online_leave` 行为不变。

缺少或非法 `memberId` 仍走原有 400 `bad_member_id`（在加载圈子之前），不会改在线状态，也不会返回邀请码。

## 边界说明

`memberId` 本身就是成员凭证。知道某成员 `memberId` 的请求，服务端无法把它和该成员本人区分开；本次只拦截名单外的 `memberId`（含其它圈子的成员）。

## 测试

- 新增 `cloud/src/routes/focusCircleMembershipBoundary.test.ts`。
- 云端单测 Node 24 / Node 20：630/630 通过，0 skip。
