---
kind: feature
updated: 2026-12-09
id: t117-system-maint-publish
status: 实现中（feature/t117-system-maint-publish）
---

T117：SYSTEM-MAINT 运营发布（Brief [#2023](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2023) / [task-t116-system-maint-brief.md](../task-briefs/task-t116-system-maint-brief.md)）。

- **Cloud**：`POST /api/system-maint/publish`（`Bearer $SYSTEM_MAINT_PUBLISH_SECRET`）· `GET /api/system-maint/latest` · KV `system-maint:v1:*`（`NEWSLETTER_KV`）
- **客户端**：启动后延迟拉取入站；`important` 置顶 + 轻标记「重要」；同 `noteId` 7 日 dedupe（服务层）
- **不经**邮件；**不**改 Support/付款路径