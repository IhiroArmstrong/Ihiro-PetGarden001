---
id: home-layout-v2-default-on
kind: note
status: 进行中 · feature/home-layout-v2-default-on
updated: 2026-12-12
---

PO 2026-12-12：首页 v2 产品默认开。`isHomeLayoutV2Enabled` 无 query/无盘时 true；`?homeLayout=off` 与 localStorage `'0'` 回旧 Idle。Electron/Web `?product=1` 与 `desktop:dev` 无需再挂 `homeLayout=v2`。

冒烟接续：共享 helper [`e2e/helpers/home-layout-v2-shell.js`](../../e2e/helpers/home-layout-v2-shell.js) — 开壳等 `#ft-home-begin-practice`、Sit 经顶栏展开 Support、宽屏 sign-in 断言顶栏钮。