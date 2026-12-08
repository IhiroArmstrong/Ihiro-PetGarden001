# T114 · Newsletter 同源偶发邮件 + 站内 NEWSLETTER-DIGEST 双写

> **状态**：实现中（Cloud 刀 1 + 客户端刀 2）。原则继承 [`task-t112-notifications-brief.md`](task-t112-notifications-brief.md) §4.2 / §5 **NEWSLETTER-DIGEST**。

## 范围

1. **同源 JSON**：`id` + `locales.{en,ja,zh}`（`subject` + `text`），写入 `NEWSLETTER_KV`。
2. **邮件**：对 `newsletter:v1:{email}` 活跃订阅者逐封 Resend 事务信；`List-Unsubscribe` + 正文退订链（与欢迎信同域 `hello@`）。
3. **站内**：客户端拉 `GET /api/newsletter/digest/latest`，入站 `NEWSLETTER-DIGEST`（未订邮件的人也能看）。
4. **频控**：**每自然月最多 1 次发布**（邮件与站内共享，KV `newsletter-digest-meta:v1`）。
5. **运维**：`POST /api/newsletter/digest/publish`，`Authorization: Bearer $NEWSLETTER_DIGEST_PUBLISH_SECRET`（wrangler secret）。

## 非目标

- Resend Audiences / 营销自动化 UI
- 未订阅者发信
- 突破任务九焦虑语气（无 streak / FOMO / 购买 CTA）

## 验收

- [ ] Cloud 单测绿；publish dry-run + monthly cap 测到
- [ ] 客户端：有新 digest 时收件箱 1 条，dedupe 同 `digestId`
- [ ] 文档：[`NEWSLETTER_CAPTURE.md`](../NEWSLETTER_CAPTURE.md) 更新群发段