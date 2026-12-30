---
ledger: T160-K1 轻量统一账号中心后端 · 邮箱 OTP 与 Focus Circle 成员身份绑定与恢复
kind: progress
status: 跟进中
updated: 2026-12-30
branch: feat/t160-k1-account-focus-circle-binding
---

# feat/t160-k1-account-focus-circle-binding

- 日期：2026-12-30（Asia/Shanghai）
- 基线：origin/develop `07ca2e834d67a536869f44d02c41b20e943b1ac4`
- 分支：`feat/t160-k1-account-focus-circle-binding`（仅本地 bundle，未 push、未开 PR、未合入、未 wrangler deploy）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

不改 ISSUE_LEDGER.md 已有行。

## 改动

只改 `focus-tiger/cloud/`，另加本条。零前端文件。

- 新增 `cloud/src/lib/accountFocusCircleBindingKv.ts`：绑定记录键、邮箱 HMAC、成员凭据 HMAC、Bearer 会话解析。
- 新增 `cloud/src/routes/accountFocusCircleBinding.ts`：状态查询、绑定、换机恢复。
- 新增 `cloud/src/routes/accountFocusCircleBinding.test.ts`。
- `cloud/src/index.ts`：注册三条路径与 OPTIONS 预检，限流沿用 VERIFY_TIP 每分钟 10 次。

## 契约摘要

鉴权：`Authorization: Bearer <deviceToken>`。deviceToken 为邮箱 OTP 之后签发的 membership device token 或 practice-backup device token。邮箱只从 OTP_KV 中的 token 记录读取，不信任请求里的 email。

- `GET /api/account/focus-circle`
- `POST /api/account/focus-circle/bind`，body 仅 `{ circleId, memberId, code }`
- `POST /api/account/focus-circle/restore`，body 为空或 `{}`

TIP_KV 只存 HMAC：`account-circle:v1:email:<emailHash>`、`account-circle:v1:member:<memberId>`、`account-circle:v1:cred:<credHash>`。不存明文邮箱，不存凭据明文。

## 安全边界说明

圈子没有单独的 memberToken。既有成员凭证是 `memberId` 在该圈名单内。同圈成员可以从 witness / sitting peers 看到别人的 `memberId`，邀请码也是成员共享的。因此绑定额外要求本机保存的 6 位邀请码与该圈一致，并且：

- 同一邮箱已绑定另一成员身份 → 409 `email_bound_to_other_member`，不覆盖；
- 同一 `memberId` 已绑定另一邮箱 → 409 `member_bound_to_other_email`，不覆盖；
- 同一对重复绑定 → 200 幂等，不轮换凭据。

这能防止静默覆盖，但不能在密码学上区分「知道同圈另一成员 memberId 与邀请码的人」和本人。要彻底防冒绑，需要在 create/join 时签发仅本机持有的成员密钥，这会改 `focusCircle.ts` 与前端存储，超出本刀只做绑定协议的范围，留给后续拍板。

恢复只对当前已认证邮箱名下的绑定生效，返回原 `circleId` / `memberId` / `code`，并轮换账号侧 `memberCredential`（旧凭据删除）。不改圈子成员名单，原小圈子关系保持不变。

请求体白名单校验，未知字段（含 confide / journal / diary 等）返回 400 `unknown_field`，不回显字段名，不落库。不接收、不存储私人倾诉或本地日记。

## 测试

- 新增定向单测 14 条。
- `cloud` 全量单测：Node 24 与 Node 20 均为 732/732 通过。
- cloud `typecheck` 未能运行：本机与主仓均无 cloud `node_modules`（缺 typescript 与 workers-types），按轻量 worktree 纪律未执行 npm install。
