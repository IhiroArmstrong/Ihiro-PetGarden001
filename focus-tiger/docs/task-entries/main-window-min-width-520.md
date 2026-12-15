---
id: main-window-min-width-520
kind: feature
status: 进行中 · PR-2 旁支
updated: 2026-12-06
---

Mac 主窗最窄宽度 520（高于 480 宽屏断点）。伴侣窗仍 420，切伴侣布局时同一扇窗先把最小宽度降到 390，避免 Electron 把 420 撑开。e2e：`wide-min-window-520.spec.js` 锁 520×640 径向 / 组列表 / Sign in。不是窄屏产品修复，不是热力图双 sit。
