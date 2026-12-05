---
ledger: 点「在场信号」报 onOpen：构造函数没存 handlers
kind: progress
status: 跟进中
updated: 2026-12-05
---

`PresenceSignalsPanelUI` 的 `open()` / `close()` 调用 `this.handlers.onOpen` / `onClose`，构造函数原先只留下 `storage`，没有 `this.handlers = handlers`。`main.js` 传入的 `withIdleOverlayOccupancySync({})` 因此被丢掉。

本支：构造函数保存 handlers；宽/窄点菜单行的 e2e 先红后绿；从 `app-console-guard` 允许名单删除该项。不改其它面板。
