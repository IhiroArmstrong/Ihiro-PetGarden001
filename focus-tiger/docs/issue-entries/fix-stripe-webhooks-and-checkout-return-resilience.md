---
ledger: Stripe Webhook / 桌面结账回跳 / Pro 结账与确认 云端健壮性审计与最小加固
kind: progress
status: 待合入
updated: 2026-12-26
---

# Stripe Webhook、桌面结账回跳与 Pro 结账 / 确认 云端健壮性加固（2026-12-26，Asia/Shanghai）

分支 `fix/stripe-webhooks-and-checkout-return-resilience`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md` 已有行。纯云端代码 + 离线单测，零 Playwright / 零浏览器。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/routes/stripeWebhook.ts` | 修改 | 签名后的 `null` / 非对象 JSON 返回 400；超大 body 返回 413；处理过程中 KV 抛错收敛为 503 `storage_unavailable`；一次性付款缺 `payment_status` 不再发放；订阅 Checkout 明确 `unpaid` 不再激活会员 |
| `focus-tiger/cloud/src/routes/membershipStripeWebhook.ts` | 修改 | 订阅查询失败不再把上游 `err.message` 写进响应或日志 |
| `focus-tiger/cloud/src/routes/createProCheckoutSession.ts` | 修改 | Stripe 失败改为固定 502 文案 |
| `focus-tiger/cloud/src/routes/confirmProSession.ts` | 修改 | `sessionId` 格式收紧；缺 / `unpaid` 的 `payment_status` 不再解锁；Stripe 失败固定文案；KV 失败返回 503 |
| `focus-tiger/cloud/src/routes/stripeWebhooksAndCheckoutReturnResilience.test.ts` | 新增 | 防回归单测（内存 KV + 桩 fetch，离线） |
| `focus-tiger/docs/issue-entries/fix-stripe-webhooks-and-checkout-return-resilience.md` | 新增 | 本记录 |

`desktopCheckoutReturn.ts` 审计后未发现真实漏点，未改。

公开契约不变：成功响应结构、既有错误码与状态码、Price ID、会员事件幂等标记逻辑均未改。新增仅 413 `payload_too_large`（超大 webhook body）与 503 `storage_unavailable`（KV 抛错）。

## 发现与修复的真实漏点

1. **webhook 签名通过后 body 为 `null` 会抛未处理异常**：`JSON.parse("null")` 成功，随后读 `event.type` 抛 TypeError，变成 Worker 500。改为非对象（含 `null` / 数组 / 标量）统一 400 `invalid_json`。`data.object` 不是普通对象时按「无对象」忽略。
2. **webhook 无 body 大小上限**：超大 body 会先整体读入并做 HMAC。超过 1,000,000 字符（声明的 Content-Length 或实际长度）返回 413 `payload_too_large`。
3. **webhook KV 抛错未收敛**：tip / sanctuary / 会员各分支的 KV get/put 抛错会冒泡成未处理异常，错误文本可能带 KV key 或邮箱。统一捕获为 503 `storage_unavailable`，响应与日志不含内部文本；Stripe 会稍后重试。
4. **一次性付款缺 `payment_status` 仍发放**：原判断 `session.payment_status && session.payment_status !== "paid"`，字段缺失时照写 tip / sanctuary / companion-addon / art。改为必须 `=== "paid"`，否则 `ignored: not_paid`。
5. **订阅 Checkout 明确 `unpaid` 仍激活会员**：只要订阅在 Stripe 侧为 active/trialing 就写入会员。改为 `payment_status === "unpaid"` 时忽略。缺 `payment_status` 的订阅 Checkout 保持原行为（仍要求订阅 active/trialing），因为既有用例以缺字段的订阅事件断言无 `MEMBERSHIP_KV` 时返回 503，且订阅状态本身是权益依据。
6. **会员 webhook 透传 Stripe 原始报错**：订阅 Checkout 与 `invoice.paid` 查询订阅失败时把 `err.message` 放进 502 `detail` 并写日志；`invoice.payment_failed` 也把上游错误写日志。改为固定文案，日志只记事件名。
7. **create-pro / confirm-pro 透传 Stripe 原始报错**：catch 把 `err.message` 写入 `detail`（密钥无效时可能带密钥片段）。改为固定文案，仍为 502 `stripe_error`。
8. **confirm-pro `sessionId` 只校验 `cs_` 前缀**：`cs_../x`、含斜杠 / 空格 / 超长字符串都会转发给 Stripe。收紧为 `^cs_[A-Za-z0-9_]{1,252}$`，不合法仍 400 `invalid_session`。
9. **confirm-pro 完全不看 `payment_status`**：缺字段或 `unpaid` 时，只要订阅 active/trialing 就解锁并写会员。改为只接受 `paid`，以及 `no_payment_required`（订阅试用或全额折扣时 Stripe 给出的已结清状态）；其余返回 `{ active: false, unlocked: false, reason: "not_paid" }`，不写 KV。
10. **confirm-pro KV 抛错未收敛**：读 / 写会员或签发设备令牌时 KV 抛错会冒泡。改为 503 `storage_unavailable`。

## 核查后无需修改

- 签名校验：缺 / 畸形 / 错误密钥 / 过期时间戳均 400 `invalid_signature`，既有 `stripeWebhookGapUnit.test.ts` 已覆盖。
- 会员事件幂等：`withMembershipWebhookIdempotency` 只在处理成功后记事件 id，失败可重试；tip 同一 receipt 重投记为 duplicate。
- `desktopCheckoutReturn.ts`：深链固定为 `focus-tiger://app/`，`next` / `url` / `redirect` 等参数只能落在 query 上，不构成开放重定向；query 经 `URLSearchParams` 重新序列化后 `<` `>` `"` `'` 均被百分号编码，属性与内联脚本无法被突破；页面文案为 Samatia，无旧品牌或旧价。已补锁定单测。
- 旧价格：5 个路由文件中没有 `$89.99` / `$29.99` 文案。
- create-pro：空 body / `null` body 按既有契约允许；非法 email 仍 400 `invalid_email`。

## 验证

- `cloud/scripts/run-cloud-unit-tests.mjs`：Node 24 与 Node 20.20.2 均 461/461 通过（含新增用例）。
- 仓库门禁：`docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate` 见交付回报。

## 待验收

- 部署后实测桌面端 Pro 结账 → 回跳 → 确认，以及 Stripe webhook 发放 tip / sanctuary / 会员。本记录不标已验。
