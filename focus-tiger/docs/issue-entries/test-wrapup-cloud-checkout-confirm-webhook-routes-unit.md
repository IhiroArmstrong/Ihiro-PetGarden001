# 云端结账 / 确认 / Portal / Stripe Webhook 路由定点单测收尾（包 2）

- 日期：2026-12-22
- 分支：test/wrapup-cloud-checkout-confirm-webhook-routes-unit
- 基线：origin/develop 06e4f096a
- 范围：新增离线纯逻辑单测 + 1 处 stripeWebhook tip 重复投递修复 + 本记录。不改 cloud/package.json（沿用前序云端边界补测做法，新文件单独用 node --test 运行）、ISSUE_LEDGER.md、TEST_TRACKER.md；不触碰包 3 的 entitlement / OTP / verify / backup 路由与测试。

## 覆盖路由与结论

| 路由 | 审计点 | 结论 |
| --- | --- | --- |
| create-tip / create-sanctuary / create-pro / create-companion-addon checkout-session | 任一必需 env 缺失或空白 503 且不调 Stripe；空 / 坏 / null / 数组 body 仍可建会话；各自 price、mode、metadata（Pro 含 subscription_data metadata）、回跳 URL 与 Bearer 密钥；邮箱规范化、非法邮箱 400、空白或非字符串忽略；desktop returnSurface 改写为 Worker bridge、loopback pageOrigin 生效、外部 origin 不改写（防开放重定向）；Stripe 非 2xx / 网络失败 / 非 JSON / 缺 url 均 502 | 未发现 bug |
| create-art-collection-checkout-session | 503、坏 JSON 400、邮箱 400、非套装 / 旧单张 / 未知 artId 400、限量售罄 409、服务端 price_data（995 usd、数量 1）、客户端伪造金额 / 币种 / 数量无效、Stripe 失败 502 | 未发现 bug |
| create-membership-portal-session | 密钥 / MEMBERSHIP_KV / OTP_KV 缺失 503；坏 JSON、非法邮箱、缺 token；pepper 缺失 503；未知 token / 他人 token 401；无会员 / 无 subscriptionId / 损坏记录 404；成功返回 portal URL 与回跳 URL；回跳 URL 逐级回退；订阅无 customer、订阅拉取失败、portal 创建失败、网络失败 502 | 未发现 bug |
| confirm-sanctuary-session | 503、坏 JSON / 非法 sessionId 400、Stripe 拒绝 / 网络 / 非 JSON 502、非 Sanctuary 403、订阅模式 403、未支付 unlocked:false、已支付按规范化邮箱只写一次且重复确认幂等、customer_email 回退、无邮箱不写 | 未发现 bug |
| confirm-membership-session / confirm-companion-addon-session | 只补既有 membershipCompanionAddonRoutesEdge 未覆盖的缺口：会员会话拉取失败 502、活跃订阅缺 period 502、Basil 版 item 级 period、从 Stripe customer 回退邮箱、扣款失败标记后重新确认清除标记；加购网络失败 502、同邮箱已有记录不被覆盖 | 未发现 bug |
| stripe-webhook（顶层） | 先核对 stripeWebhookOneTimeImports / membershipStripeWebhook / artCollectionStripeWebhook / customRitualShareMembershipWebhookEdge 已有覆盖，只补缺口：secret 缺失 503；签名缺失 / 畸形 / 错密钥 / 过期 / 篡改正文 400；已签名但非 JSON 400；未处理事件类型忽略；completed 缺对象 / 不支持 mode / 未支付 / 缺邮箱忽略；payment 模式带 membership metadata 不误写 tip；各产品 KV 缺失 503；tip 计数递增与损坏旧记录重置；art-collection 未知作品忽略、授权套装与单张、重复投递不重复计限量、售罄不写、已退款收据重放不重新授权；订阅事件分发到 membership handler；charge.refunded 分发 | 发现 1 处真实 bug（见下），已修并锁定 |

## 发现并修复的 bug

- stripeWebhook.ts tip 分支：同一 Checkout Session 的 checkout.session.completed 被 Stripe 以新 event id 重复投递时，tipCount 每次 +1（实测重复投递后 2，应为 1）。tip 路径没有 membership 那样的事件幂等。修复：已存记录的 receiptId 与本次 session id 相同时直接返回 duplicate，不再累加、不改写记录；不同 session 的新打赏仍正常 +1。残余：若旧收据在更新的一次打赏之后才被重投，仍会多计一次（需要保存历史收据列表，超出本刀最小修复范围）。

## 新增 / 修改文件

- focus-tiger/cloud/src/routes/checkoutPortalRoutesUnit.test.ts：5 个结账路由 + Portal（39 例）
- focus-tiger/cloud/src/routes/confirmSessionRoutesUnit.test.ts：confirm-sanctuary 全量 + membership / companion-addon 缺口（14 例）
- focus-tiger/cloud/src/routes/stripeWebhookGapUnit.test.ts：stripe-webhook 顶层缺口（17 例）
- focus-tiger/cloud/src/routes/stripeWebhook.ts：tip 重复投递幂等修复
- 本记录

## 验证

- 新增 70 例全部通过；focus-tiger/cloud npm test 228/228 通过；既有云端边界测试文件单独运行通过。
- cloud typecheck（tsc --noEmit）通过。
- npm run check:bundle-prepush 8/8 全绿。

## 状态

待 CI 与人工确认；未标已验。
