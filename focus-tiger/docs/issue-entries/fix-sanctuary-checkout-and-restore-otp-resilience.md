---
ledger: Sanctuary Lifetime 云端结账 / 确认 / 验证 / 恢复 OTP 健壮性审计与最小加固
kind: progress
status: 待合入
updated: 2026-12-26
---

# Sanctuary Lifetime 云端结账与恢复 OTP 健壮性加固（2026-12-26，Asia/Shanghai）

分支 `fix/sanctuary-checkout-and-restore-otp-resilience`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md` 已有行。纯云端代码 + 离线单测，零 Playwright / 零浏览器。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/routes/createSanctuaryCheckoutSession.ts` | 修改 | Stripe 失败不再把上游 `err.message` 放进 `detail`，改为固定文案；仍为 502 `stripe_error` |
| `focus-tiger/cloud/src/routes/confirmSanctuarySession.ts` | 修改 | `sessionId` 格式收紧；Stripe 失败固定文案；缺 `payment_status` 不再解锁；KV 读写失败返回受控 503 |
| `focus-tiger/cloud/src/routes/verifySanctuary.ts` | 修改 | KV 失败返回受控 503；先读权益再消费一次性验证码，KV 故障不会烧掉有效验证码 |
| `focus-tiger/cloud/src/routes/requestRestoreOtp.ts` | 修改 | KV 失败返回受控 503；Resend 失败日志只记 purpose，不再记上游 detail |
| `focus-tiger/cloud/src/routes/sanctuaryCheckoutAndRestoreOtpResilience.test.ts` | 新增 | 防回归单测（内存 KV + 桩 fetch，离线） |
| `focus-tiger/docs/issue-entries/fix-sanctuary-checkout-and-restore-otp-resilience.md` | 新增 | 本记录 |

公开契约不变：成功响应结构、错误码 `stripe_error` / `invalid_session` / `invalid_email` / `invalid_json` / `misconfigured` 与对应状态码、Price ID、`{ ok: true }` 防枚举响应均未改。新增错误码仅 `storage_unavailable`（503），只在 KV 抛错时出现。

## 发现与修复的真实漏点

1. **Stripe 原始报错透传（create / confirm）**：两处 catch 把 `err.message` 原样写入响应 `detail`。Stripe 在密钥无效时的报错会带密钥片段（如 `Invalid API Key provided: sk_live_…`），网络错误会带主机名。改为固定文案 `Checkout is temporarily unavailable` / `Could not confirm the purchase right now`，状态码与错误码不变。
2. **confirm 缺 `payment_status` 仍解锁**：原判断 `session.payment_status && session.payment_status !== "paid"`，字段缺失时直接当作已付款解锁并写 KV。文件头注释写明「只在 payment_status === paid 时解锁」。改为 `!== "paid"` 即返回 `{ unlocked: false, reason: "not_paid" }`。Stripe 正常响应总带该字段，正常付款路径不受影响。
3. **confirm `sessionId` 只校验 `cs_` 前缀**：`cs_../x`、含斜杠 / 空格 / 超长字符串都会被转发到 Stripe。收紧为 `^cs_[A-Za-z0-9_]{1,252}$`，不合法仍返回原 400 `invalid_session`。
4. **KV 抛错未收敛（confirm / verify / request-otp）**：KV get/put 抛错会冒泡成 Worker 未处理异常（500），没有受控错误码。三处均捕获并返回 503 `storage_unavailable`，响应不含 KV key、邮箱或内部错误文本。
5. **verify 在 KV 故障时烧掉一次性验证码**：原顺序先消费 OTP 再读 Sanctuary 记录；读记录抛错时验证码已被删除，用户须重新申请。改为先读记录，读失败直接 503，不消费验证码。
6. **request-otp 日志可能带收件邮箱**：Resend 失败日志记录 `r.detail`，上游报错文本可能回显收件地址。改为只记 `purpose`，并补 rejection 分支避免未处理的 Promise 拒绝。

## 核查后无需修改

- 邮箱：`isPlausibleEmail` 先 trim + lowercase 再校验，长度上限 254；各路由查询前都经 `normalizeEmail`。
- 空 body / 非对象 JSON：create 按既有契约允许空 body；confirm 对 `null` 返回 400 `invalid_session`；verify / request-otp 对 `null` / `[]` / 字符串返回 400 `invalid_email`；坏 JSON 返回 400 `invalid_json`。均为受控 400，未改。
- OTP 前导零（#2576）：verify 仍把 0–999999 的 JSON 数字补足 6 位，字符串原样保留；新增单测锁定 `"012345"` 与数字 `12345` 两种形式。
- confirm 重放：同一已付款 session 重复确认只写一次 KV，保留首次记录（幂等）。
- request-otp 防枚举：已购与未购邮箱仍同样返回 `{ ok: true }`；冷却 / 每小时上限也返回 `{ ok: true }`。
- 旧价格：4 个路由文件中没有任何 `$89.99` / `$29.99` / companion add-on 价格文案，无需对齐。

## 验证

- `cloud/scripts/run-cloud-unit-tests.mjs`：Node 24 与 Node 20.20.2 均 456/456 通过（含新增用例）。
- 仓库门禁：`docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate` 见交付回报。

## 待验收

- 部署后在 Electron 端实测 Sanctuary 结账 → 确认 → 邮箱 OTP 恢复主路径。本记录不标已验。
