# feature/t114-newsletter-digest-client

| T114 站内拉取 Newsletter digest 入收件箱 | UI可见 | 待人工测试 | 有 Cloud 时 Idle 约 12s 后拉 latest；新 digest id 进消息列表 NEWSLETTER-DIGEST，文案含 subject/preview。未收邮件设备也能看。自动化：`newsletterDigestInboxSync.test.js`。 | — | — | — | Vite + Worker | 2026-12-08 |