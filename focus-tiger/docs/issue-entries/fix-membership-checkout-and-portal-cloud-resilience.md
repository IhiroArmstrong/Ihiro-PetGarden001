---
ledger: Membership 订阅结账 / 确认 / 验证 / 账单门户 / 权益刷新 云端路由健壮性审计与最小加固
kind: progress
status: 待合入
updated: 2026-12-26
---

# Membership 云端结账与门户路由健壮性加固（2026-12-26，Asia/Shanghai）

分支 `fix/membership-checkout-and-portal-cloud-resilience`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md` 已有行。纯云端代码 + 离线单测，零 Playwright / 零浏览器。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/routes/createMembershipCheckoutSession.ts` | 修改 | Stripe 失败不再把上游 `err.message` 放进 `detail`，改为固定文案；仍为 502 `stripe_error` |
| `focus-tiger/cloud/src/routes/confirmMembershipSession.ts` | 修改 | `sessionId` / 订阅 id 格式收紧；Stripe 失败固定文案；`payment_status === "unpaid"` 不解锁；KV 失败返回受控 503；铸 deviceToken 时 OTP_KV 失败返回 `deviceToken: null` |
| `focus-tiger/cloud/src/routes/verifyMembership.ts` | 修改 | 先读会员记录再消费一次性验证码；KV 失败返回受控 503；铸 token 失败返回 `deviceToken: null` |
| `focus-tiger/cloud/src/routes/createMembershipPortalSession.ts` | 修改 | Stripe 失败固定文案；存储的订阅 id 与 Stripe 返回的 customer id 字符集校验；KV 失败返回受控 503 |
| `focus-tiger/cloud/src/routes/membershipEntitlement.ts` | 修改 | KV 失败返回受控 503，不再冒泡为未处理异常 |
| `focus-tiger/cloud/src/routes/membershipCheckoutAndPortalResilience.test.ts` | 新增 | 防回归单测 21 条（内存 KV + 桩 fetch，离线） |
| `focus-tiger/cloud/src/routes/checkoutPortalRoutesUnit.test.ts` | 修改 | 仅 1 处断言：门户 Stripe 失败的 `detail` 由上游原文 `"portal not configured"` 改为新的固定文案（锁定不再透传） |
| `focus-tiger/docs/issue-entries/fix-membership-checkout-and-portal-cloud-resilience.md` | 新增 | 本记录 |

公开契约不变：成功响应结构、错误码 `stripe_error` / `invalid_session` / `invalid_email` / `invalid_json` / `invalid_token` / `not_found` / `misconfigured` 与对应状态码、Price ID 均未改。新增错误码仅 `storage_unavailable`（503），只在 KV 抛错时出现。

## 发现与修复的真实漏点

1. **Stripe 原始报错透传（create / confirm / portal）**：5 处 catch 把 `err.message` 原样写入响应 `detail`。Stripe 密钥无效时的报错会带密钥片段（如 `Invalid API Key provided: sk_live_…`），价格错误会带 price id，网络错误会带主机名。改为固定文案，状态码与错误码不变。
2. **confirm `sessionId` 只校验 `cs_` 前缀**：`cs_../x`、含 `/` `?` `#` 空格或超长字符串都会被转发（虽经 `encodeURIComponent`，仍属非法输入）。收紧为 `^cs_[A-Za-z0-9_]{1,252}$`，不合法仍返回原 400 `invalid_session`。
3. **订阅 id / customer id 未校验字符集**：confirm 从 Stripe 会话取到的订阅 id、portal 从 KV 取到的订阅 id、portal 从 Stripe 取到的 customer id 只看前缀。收紧为 `sub_` / `cus_` + `[A-Za-z0-9_]`（≤ 255）。confirm 中不合法订阅 id 按既有 `missing_subscription` 返回；portal 中存储订阅 id 不合法按原 `invalid_subscription_id` 路径的 502 `stripe_error` 返回；customer id 不合法按既有 `"subscription missing customer"` 502 返回。
4. **confirm 在 `payment_status === "unpaid"` 时仍可能解锁**：原逻辑只看订阅状态 active|trialing。新增：会话明确为 `unpaid` 时返回既有 `{ active: false, unlocked: false, reason: "not_active" }`，不写 KV。试用期 `no_payment_required` 与字段缺失仍按订阅状态判断（既有单测的 trialing 用例不带 `payment_status`，保持通过）。订阅状态缺失 / incomplete / unpaid / past_due / canceled 原本就不解锁。
5. **KV 抛错未收敛（confirm / verify / portal / entitlement）**：KV get/put 抛错会冒泡成 Worker 未处理异常（500），没有受控错误码。四处均捕获并返回 503 `storage_unavailable`，响应不含 KV key、邮箱或内部错误文本。confirm / verify 在会员已确认后铸 deviceToken 失败时，按既有「无 OTP_KV」路径返回 `deviceToken: null`，不把已成功的确认变成 500。
6. **verify 在 KV 故障时烧掉一次性验证码**：原顺序先消费 OTP 再读会员记录；读记录抛错时验证码已被删除，用户须重新申请。改为先读记录，读失败直接 503，不消费验证码；记录不存在时验证码仍照旧被消费（单次使用契约不变）。

## 核查后无需修改

- Stripe 路径拼接：`lib/stripe.ts` 对 session / subscription / customer id 均已 `encodeURIComponent`，本次再加字符集与长度上限做纵深防御。
- 邮箱：`isPlausibleEmail` 长度上限 254；查询前均经 `normalizeEmail`。
- 空 body / 非对象 JSON：create 按既有契约允许空 body；confirm / verify / portal / entitlement 坏 JSON 返回 400 `invalid_json`，均为受控 400。
- OTP 前导零：verify 仍接受 JSON 数字并补足 6 位。
- confirm 重放：同一有效会话重复确认不重复改写记录（幂等）。
- 日志：5 个路由文件内没有 `console.*` 调用。
- 旧价格：5 个路由文件中没有任何 `$89.99` / `$29.99` / companion add-on 文案。

## 验证

- `cloud/scripts/run-cloud-unit-tests.mjs`：Node 24.24.0 与 Node 20.20.2 均 460/460 通过（64 个测试文件，含新增 21 条）。
- 仓库门禁：`docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check` 见交付回报。

## 待验收

- 部署后在 Electron 端实测 Membership 结账 → 确认 → 邮箱 OTP 恢复 → 账单门户主路径。本记录不标已验。
