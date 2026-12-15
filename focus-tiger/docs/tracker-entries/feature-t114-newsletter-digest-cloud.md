# feature/t114-newsletter-digest-cloud

| T114 Newsletter digest 运维发布 + latest API | 仅单元测试覆盖 | 待人工测试 | 运维 `POST /api/newsletter/digest/publish`（Bearer secret）写入 KV 并对名单逐封发信；同月第二次 429。`GET /api/newsletter/digest/latest` 返回同源 JSON。自动化：`newsletterDigestKv.test.ts` · `publishNewsletterDigest.test.ts`。 | — | — | — | Cloud Worker deploy 后 curl | 2026-12-08 |