# 云端分享 / 练习备份 / OTP / Newsletter / Membership Webhook 边界审计补测

- 日期：2026-12-22
- 分支：`test/cloud-webhook-and-backup-share-edge-guard`
- 基线：`origin/develop` `205b6b402`
- 范围：仅新增离线纯逻辑单测 + 本记录；零产品运行时代码改动。不改 `cloud/package.json`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 审计模块与结论

| 模块 | 审计点 | 结论 |
| --- | --- | --- |
| `cloud/src/routes/customRitualShare.ts`（POST/GET/DELETE `/api/custom-ritual-shares`） | 方法 405、KV 未绑定 503、空/坏/非对象 JSON 400、8KB 上限（含伪造 content-length）413、kind/版本/标题/locale/steps 形状与 recipe `moments` 拒绝、嵌套音频字节键、标题/提示语 HTML 剥离与长度截断、数字归一、`user-*` 环境音置空、畸形 id 404、损坏 KV 记录 404、存储多余字段与 editTokenHash 不外泄、DELETE 缺 token 401 / 坏 JSON 400 / 他人 token 403 / 正确 token 删除、DELETE 限流 429 | 未发现真实 P1/P2 边界 bug |
| `cloud/src/routes/{requestPracticeBackupOtp,verifyPracticeBackup,putPracticeBackup,getPracticeBackup,deletePracticeBackup}.ts` | 503（OTP_KV / pepper 缺失）、坏 JSON / null / 数组 / 非字符串 email 400、发码响应不回显验证码、KV 只存哈希、冷却重发仍 `{ ok: true }` 且不重复发信、验证码一次性、错误码 5 次锁定、跨 purpose 验证码不可用、deviceToken 跨账号读写删 401 且对方数据不变、过期 token 401 并清除、损坏 token 记录 401、delete 无凭证 400 `auth_required`、OTP / token 删除路径与 token 吊销 | 未发现真实 P1/P2 边界 bug |
| `cloud/src/routes/requestRestoreOtp.ts` | 坏 JSON / null 400、非法 purpose 400、OTP_KV / pepper / 对应权益 KV 缺失 503、非权益邮箱与权益邮箱响应一致 `{ ok: true }` 且前者不写 OTP 不发信、损坏权益记录视为无权益、会员过宽限期不发码 | 未发现真实 P1/P2 边界 bug（`purpose: "practice-backup"` 会被接受但落入无权益分支，仅返回 `{ ok: true }`，无副作用） |
| `cloud/src/routes/unsubscribeNewsletter.ts` | 有效 token 退订并清理映射、按订阅者 locale 渲染、重复退订 200、缺失/过短/未知/恶意 token 仍 200 且不动名单、POST 一键退订恒 `{ ok: true }`、恶意 locale 不回显、KV 缺失 503 | 未发现真实 P1/P2 边界 bug |
| `cloud/src/routes/membershipStripeWebhook.ts` | 各 handler KV / Stripe 密钥缺失 503、非会员产品 / 缺邮箱 / 缺订阅忽略、Stripe 拉取失败 502、非活跃订阅忽略、成功写入规范化邮箱与反向索引、非订阅发票忽略、缺 period 502、按 sub 索引 / Stripe customer 邮箱回退、payment_failed 未知订阅忽略 / 无记录忽略、updated canceled 撤销 / past_due 保留 / 保留 receipt、deleted 无关产品忽略 / 仅凭索引撤销 | 未发现真实 P1/P2 边界 bug |

`routes/stripeWebhook.ts`、`cloud/src/index.ts`、`cloud/package.json` 已被其他待推 bundle 占用，本刀不触碰；顶层 `stripeWebhook` 签名校验不在本刀范围。

## 新增文件

- `focus-tiger/cloud/src/practiceBackupOtpRestoreNewsletterEdge.test.ts`：练习备份 OTP / verify / 设备 token / delete、restore request-otp、newsletter unsubscribe 边界（26 例）。
- `focus-tiger/cloud/src/customRitualShareMembershipWebhookEdge.test.ts`：自定义仪式分享路由与 Membership Stripe webhook 处理器边界（21 例）。
- `focus-tiger/docs/issue-entries/test-cloud-webhook-and-backup-share-edge-guard.md`：本记录。

测试全部离线：KV 用内存 Map 模拟，Resend / Stripe 通过替换 `globalThis.fetch` 桩掉，零网络、零 Chromium。两个新文件未加入 `cloud/package.json` 的 `test` 列表（该文件被其他 bundle 占用），需用 `node --experimental-strip-types --experimental-json-modules --test <file>` 单独运行。

## 验证

- 新增 47 例全部通过；既有相关 cloud 单测（customRitualShare、practiceBackupEnvelope、practiceBackupKv、restoreOtp、subscribeNewsletter、membershipStripeWebhook）一并定向运行通过。
- `npm run check:bundle-prepush` 全绿。

## 状态

待 CI 与人工确认；未标已验。
