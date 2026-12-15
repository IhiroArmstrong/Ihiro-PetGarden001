---
id: fix-confide-mount-off-first-ship
kind: note
status: 已更新 · PO 2026-12-12 翻票 · 旁支 fix/confide-mount-platform-po-2026-12-12
updated: 2026-12-12
---

FIX-CONFIDE

- **PO 2026-12-07 / #1997（已 supersede）**：全平台 `CONFIDE_USER_MOUNT_ENABLED=false`。
- **PO 2026-12-12**：Electron 首包 **必须有** Thought Drop（倾诉）；Web `?product=1` 正式路径 **不挂**；`?confide=1` 仍语料 harness。首包仅关 **Local AI 自动生成**（`noticingOneLineAllowsDesktopGenerate()` 保持 false）。代码：`resolveConfideProductMountEnabled` + `isDesktopShellRuntime()`。**12/8 首包日期已取消**（手测账本 §6）。