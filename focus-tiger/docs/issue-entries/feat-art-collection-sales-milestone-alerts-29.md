---
ledger: 首包 · #29 Yin's Art Collections 销量里程碑自动提醒 + YIN_ART_COLLECTION.md 旧口径清理
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/art-collection-sales-milestone-alerts-29（2026-12-27，Asia/Shanghai）

分支 `feat/art-collection-sales-milestone-alerts-29`，基线 `origin/develop` `95ad500f5`。未 push、未开 PR、未部署 Cloudflare、未标已验。

## 改动

- `focus-tiger/cloud/src/lib/artEditionMilestoneNotify.ts`（新增）：默认阈值 `[1, 10, 80]`；按 `previousSoldCount < threshold && nextSoldCount >= threshold` 判断跨过的阈值；发送前写 KV 幂等键 `art-edition-milestone-sent:{setId}:{threshold}`，同一套同一阈值最多提醒一次。通道沿用 #28a：`ADMIN_NOTIFY_WEBHOOK_URL` POST 精简 JSON（`setId`、`threshold`、`soldCount`、`editionCap`、`remaining`、`timestamp`，无买家信息或密钥）；`ADMIN_FEEDBACK_EMAIL` + `RESEND_API_KEY` + `RESEND_FROM` 经 Resend 发邮件。两条通道各带 5 秒超时。用局部类型 `MilestoneNotifyEnv = Env & { ADMIN_NOTIFY_WEBHOOK_URL?: string; ADMIN_FEEDBACK_EMAIL?: string }`，不改 `types.ts`。未配置、网络错误、超时、非 2xx、KV 出错全部吞掉，不抛出。未配置任何通道时不写幂等键。
- `focus-tiger/cloud/src/routes/stripeWebhook.ts`、`focus-tiger/cloud/src/routes/confirmArtCollectionSession.ts`：在 `noteEditionSale` 返回 `"ok"`（`art-edition-sold:{setId}` 已加一）之后，用 try/catch 调用 `notifyArtEditionMilestoneAfterSale`。
- 派单写的接线点 `artCollectionStripeWebhook.ts` 实际只处理 `charge.refunded`（退款撤销，并会把已售数减一），确认购买后给已售数加一的是 Stripe webhook 的 `checkout.session.completed` 与 `/api/confirm-art-collection-session`。因此接线放在这两处真实加一的位置；`artCollectionStripeWebhook.ts` 本身未改，只在其测试里补了一条「退款不触发里程碑提醒」。
- `focus-tiger/cloud/src/lib/artEditionMilestoneNotify.test.ts`（新增）：阈值判断、1/10/80 各一次且重复调用不再发、2/9/11/79/81 不发、双通道、未配置静默、fetch 拒绝 / 500 / KV 抛错不抛出；Stripe webhook 连卖 82 套只在 1/10/80 提醒且重投不重复；确认接口路径提醒后 webhook 重投同一单不重复。
- `focus-tiger/cloud/src/routes/artCollectionStripeWebhook.test.ts`：补退款不触发提醒。
- `focus-tiger/docs/YIN_ART_COLLECTION.md`：废止「不限量、不售罄」旧口径，写明 4 套 × 100 份 = 400 份与 1/10/80 销量里程碑提醒。

## 未改动

`focus-tiger/cloud/src/types.ts`、`index.ts`、`routes/feedback.ts`、`routes/focusCircle.ts`、`routes/artCollectionStripeWebhook.ts`、`focus-tiger/src/`、`marketing-site/`、`ISSUE_LEDGER.md`、`localeSliceModules.js`。
