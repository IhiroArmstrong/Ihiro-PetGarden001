---
ledger: T120-刀 1 首页 Mac 宽屏 Idle 周边温柔退隐状态机
kind: progress
status: 跟进中
updated: 2026-12-20
---

按 `T120` 5 条硬红线完成 Mac 宽屏（`≥900px` 且 `body.ft-home-layout-v2`）Idle 周边温柔退隐状态机独立实现（零新增配置开关，未改 `src/main.js`，保持 7654 行）：

- 新增 `focus-tiger/src/styles/home-idle-recede.css`：仅作用于 `@media (min-width: 900px)` 下的 `#ft-home-v2-left`、`#ft-home-v2-right`、`#ft-home-v2-journey`（及骨架占位），只使用 `opacity` 过渡（静止 5s 后 700ms 柔淡至 `0.25`，唤醒 160ms 回到 `1`），永不使用 `display: none` / `visibility: hidden` / `pointer-events: none`，不动中央舞台、`Begin Practice` 与顶栏逃生舱 `⋯`，并遵循 `prefers-reduced-motion: reduce`。
- 新增 `focus-tiger/src/ui/homeLayoutV2IdleRecede.js`：自包含可测试状态机，实现首帧全显、5000ms 静止淡出、指针/键盘瞬时唤醒，以及 5 类硬锁（overlay/菜单/模态窗打开、周边控件键盘焦点、周边悬停、首帧 5s 展示窗、非 Idle 态）与 `prefers-reduced-motion` 停用；通过 `if (import.meta.env)` 按需导入样式，兼顾 Vite 构建与 Node 单测。
- 在 `focus-tiger/src/ui/homeLayoutV2.js` 的 `applyHomeLayoutV2Chrome` 中以 2 行极薄接入 `syncHomeLayoutV2IdleRecede(enabled)`。
- 新增 `focus-tiger/src/ui/homeLayoutV2IdleRecede.test.js` 覆盖全部状态机路径与 CSS 契约。
