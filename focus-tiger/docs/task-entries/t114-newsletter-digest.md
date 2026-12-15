---
kind: feature
updated: 2026-12-08
id: t114-newsletter-digest
status: 进行中 — Cloud PR + 客户端叠 PR
---

T114：Newsletter **同源**偶发邮件 + 站内 **NEWSLETTER-DIGEST** 双写；**每月最多 1 次**发布。Brief [`task-t114-newsletter-digest-brief.md`](../task-briefs/task-t114-newsletter-digest-brief.md)。

- **Cloud**：`POST /api/newsletter/digest/publish` · `GET /api/newsletter/digest/latest`
- **客户端**：`newsletterDigestInboxSync` 延迟拉取并入站

依赖 T113 收件箱（develop）。