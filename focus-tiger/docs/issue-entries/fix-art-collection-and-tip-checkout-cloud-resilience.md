---
ledger: 画作收藏与打赏 云端路由（结账 / 确认 / OTP 恢复 / 高清下载 / 退款 webhook / 打赏校验）健壮性审计与最小加固
kind: progress
status: 待合入
updated: 2026-12-26
---

# 画作收藏与打赏云端路由健壮性加固（2026-12-26，Asia/Shanghai）

分支 `fix/art-collection-and-tip-checkout-cloud-resilience`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md` 已有行。纯云端代码 + 离线单测，零 Playwright / 零浏览器。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/routes/createArtCollectionCheckoutSession.ts` | 修改 | Stripe 失败不再透传 `err.message`；限量版计数 KV 读取失败返回受控 503 |
| `focus-tiger/cloud/src/routes/confirmArtCollectionSession.ts` | 修改 | `sessionId` 收紧为 `^cs_[A-Za-z0-9_]{1,252}$`；Stripe 失败固定文案；只有 `payment_status === "paid"` 才解锁；KV 失败返回受控 503 |
| `focus-tiger/cloud/src/routes/verifyArtCollection.ts` | 修改 | 先读收藏记录再消费一次性验证码；KV / OTP 存储失败返回受控 503；发下载链接失败时返回已拥有条目与空 downloads |
| `focus-tiger/cloud/src/routes/getArtCollectionHd.ts` | 修改 | 下载 token 先校验 43 位 base64url 形状；KV / R2 失败返回受控 503；下载后删除 grant 失败不再变成 500 |
| `focus-tiger/cloud/src/routes/artCollectionStripeWebhook.ts` | 修改 | charge id 字符集校验；KV / Stripe 回查失败返回 503 让 Stripe 重试；不再把 charge id 与上游错误文本写日志 |
| `focus-tiger/cloud/src/routes/createTipCheckoutSession.ts` | 修改 | Stripe 失败不再透传 `err.message` |
| `focus-tiger/cloud/src/routes/verifyTip.ts` | 修改 | TIP_KV 读取失败返回受控 503；茶礼下载链接签发失败按 `hd: null` 返回 |
| `focus-tiger/cloud/src/routes/artCollectionAndTipCloudResilience.test.ts` | 新增 | 防回归单测 23 条（内存 KV / R2 + 桩 fetch，离线） |
| `focus-tiger/docs/issue-entries/fix-art-collection-and-tip-checkout-cloud-resilience.md` | 新增 | 本记录 |

公开契约不变：成功响应结构、既有错误码与状态码、Price ID 均未改。新增错误码仅 `storage_unavailable`（503），只在 KV / R2 抛错时出现。

## 发现与修复的真实漏点

1. **Stripe 原始报错透传（create art checkout / confirm / create tip checkout）**：3 处 catch 把 `err.message` 原样写入响应 `detail`，可能带密钥片段、价格 id 或网络主机名。改为固定文案，仍为 502 `stripe_error`。
2. **confirm 在 `payment_status` 缺失时解锁**：原判断 `session.payment_status && session.payment_status !== "paid"`，字段缺失时继续发放所有权与高清下载。改为只有 `payment_status === "paid"` 才解锁；缺失或其它状态沿用既有 `{ owned: false, pending: true, artId }`，不写 KV。
3. **confirm `sessionId` 只校验 `cs_` 前缀**：`cs_../x`、含 `/` `?` 空格或超长字符串都会转发给 Stripe。收紧为 `^cs_[A-Za-z0-9_]{1,252}$`，不合法仍返回原 400 `invalid_session`。
4. **verify-art-collection 在 KV 故障时烧掉一次性验证码**：原顺序先消费 OTP 再读收藏记录。改为先读记录，读失败直接 503，不消费验证码。
5. **KV / R2 抛错未收敛**：confirm、verify-art-collection、get-art-collection-hd、verify-tip、create art checkout 的限量计数读取、退款 webhook 的 KV 读写，抛错都会冒泡成未处理异常（500）。统一捕获并返回 503 `storage_unavailable`，响应不含 KV key、邮箱或内部错误文本。已验证成功的后续附属步骤（verify 发下载链接、verify-tip 发茶礼链接、下载后删除 grant）失败时按既有「无链接」形态返回，不把成功结果变成 500。
6. **退款 webhook 回查失败被吞成 200 ignored**：Stripe 回查或 KV 写入抛错时记录 charge id 与 `err.message`，然后返回 200 `art_collection_refund_not_matched`，Stripe 不会重试，退款可能永远不撤销权益。改为不写日志并返回 503，让 Stripe 重试；重复投递仍幂等（已撤销时返回 ignored）。
7. **退款 webhook charge id 只校验 `ch_` 前缀**：收紧为 `^ch_[A-Za-z0-9_]{1,252}$`，不合法沿用既有 `no_charge` ignored 响应。

## 核查后无需修改

- `getArtCollectionHd` 的 R2 对象 key 只由 grant 内的 `hdId` 生成，`artHdObjectKey` 已限定 `^hd-[a-z][a-z0-9]-\d{2}$`，不存在路径穿越；token 本身只做 HMAC，不拼路径。本次另加 token 形状校验作为纵深防御。
- Webhook 验签在调用方 `stripeWebhook.ts` 完成（该文件不在本刀范围），本处理器只在验签通过后被调用。
- 旧价格 / 旧命名：7 个路由文件中没有 `$89.99` / `$29.99` / companion add-on / Focus Tiger Pro 文案。

## 验证

- `cloud/scripts/run-cloud-unit-tests.mjs`：Node 24.24.0 与 Node 20.20.2 均 462/462 通过（64 个测试文件，含新增 23 条）。
- 仓库门禁见交付回报。

## 待验收

- 部署后实测画作结账 → 确认 → 邮箱 OTP 恢复 → 高清下载，以及打赏结账 → verify-tip 主路径；退款 webhook 需在 Stripe 测试模式确认重试行为。本记录不标已验。
