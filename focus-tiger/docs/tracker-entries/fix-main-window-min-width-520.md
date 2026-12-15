# fix/main-window-min-width-520

| 主窗最窄 520（PR-2） | 用户可感知 | 待人工测试 | **终端已覆盖**：`windowLayoutPolicy.test.js`（主窗 min 520、伴侣计划仍 420）；`e2e/wide-min-window-520.spec.js`（520×640 宽屏 ⋯、组列表、Sign in）。**人只补**：本机 Electron 拖主窗到最窄，应停在约 520 且仍是 ⋯ 菜单不是抽屉；切伴侣窗仍约 420 窄屏 chrome。本地打包或 `npm run desktop` 测。 | — | — | — | Electron 主窗 · 伴侣窗 | 2026-12-06 |
