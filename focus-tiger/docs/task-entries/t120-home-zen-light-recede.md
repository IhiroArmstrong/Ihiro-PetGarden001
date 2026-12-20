---
id: t120-home-zen-light-recede
kind: feature
status: 文档刀 0 Brief 旁支中 · 刀 1 退隐 / 刀 2 光影待开工
updated: 2026-12-20
---

T120：首页「禅室光影 + 周边退隐」（宽屏 Idle）。Brief 见 [`task-t120-home-zen-light-recede.md`](../task-briefs/task-t120-home-zen-light-recede.md)。Relates to #1520。

范围：首包仅 Mac 宽屏（≥900px）与新用户；不加配置开关。PO Armstrong 2026-12-20 批准 5 条硬红线：① 首帧全显，静止 5–6 秒（4–6 秒）后温柔退隐，交互时 ≤150–200ms 浮现；② 5 类交互态硬锁禁退隐（悬停周边/底条、焦点在周边内、D5 菜单/刻度说明/补登/Why Samatia/D1–D4/登录/设置/Support/Confide/⋯ 任一浮层打开、首帧展示窗、非 Idle）；③ 只做 `opacity` 淡出，永不 `display:none` / `visibility:hidden`，保 `⋯` 逃生舱、`visibilityContractRegistry` 与 Tab 无障碍；④ 光影不抢阿寅与 Begin Practice 对比度、不掉帧、遵循 `prefers-reduced-motion`；⑤ `main.js` 现 7654 行，新代码放独立 `src/ui/` 模块，退隐与光影不混同一 PR。

三刀：刀 0 纯文档 Brief（本片）；刀 1 宽屏 Idle 周边温柔退隐状态机（零新美术依赖）；刀 2 昼夜 4 时段纯 CSS/SVG 轻光影。季节变化与复杂粒子后置首包后。T47 仍管 Focusing 收控件。本片不改 TASKS 总表。
