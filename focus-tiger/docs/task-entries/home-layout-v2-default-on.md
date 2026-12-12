---
id: home-layout-v2-default-on
kind: note
status: 进行中 · feature/home-layout-v2-default-on
updated: 2026-12-12
---

PO 2026-12-12：首页 v2 产品默认开。`isHomeLayoutV2Enabled` 无 query/无盘时 true；`?homeLayout=off` 与 localStorage `'0'` 回旧 Idle。Electron/Web `?product=1` 与 `desktop:dev` 无需再挂 `homeLayout=v2`。