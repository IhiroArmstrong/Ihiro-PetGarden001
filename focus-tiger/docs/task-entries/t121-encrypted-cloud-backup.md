---
id: t121-encrypted-cloud-backup
kind: feature
status: 刀 1 客户端加密信封与面板接线（待合）
updated: 2026-12-21
---

F-170 加密云备份（零知识客户端端到端加密），正式编号 T121，Relates to #642。Brief [`task-t121-encrypted-cloud-backup.md`](../task-briefs/task-t121-encrypted-cloud-backup.md)。Armstrong 已拍板三项口径：① 用户自设口令（≥8 字符、二次确认，旁置「帮我生成一个」）；② 忘记口令允许走邮箱验证清空云端旧备份并重绑新口令，明示旧云端数据不可找回；③ 面板、帮助中心、隐私声明与官网隐私页全量同步。首包无老用户，不做旧明文快照迁移。

T121-刀 1（Slice A，2026-12-21）：纯客户端零知识加密信封（`practiceBackupCryptoEnvelope.js`，Web Crypto AES-256-GCM + PBKDF2-SHA256 600,000 次迭代，16B salt + 12B iv + AAD，v2 信封上限 96 KiB 按 UTF-8 字节计）、纯内存密钥会话（`practiceBackupKeySession.js`，绝不写 localStorage）、同步与面板接线（`practiceBackupSync.js`、`EmailJourneyRestorePanelUI.js`）及全量三语/隐私文案同步已完成，不改 Worker 与 `main.js`。后续入口：T121-刀 2（Slice B，Worker v2 信封校验与部署）。
