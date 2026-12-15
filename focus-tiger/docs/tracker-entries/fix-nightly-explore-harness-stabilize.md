# fix/nightly-explore-harness-stabilize

| 夜间探索 harness 稳定化 + 窄屏降级 | 纯后端 | 仅单元测试覆盖 | **不是产品功能。** 默认宽屏 1280×900；窄屏 / 全菜单窄屏段须 `FT_EXPLORE_INCLUDE_NARROW=1`。develop `menu-full-reachability` 只跑 12/8 gate。伴侣窗 420 不加宽；`companion-window-narrow-scroll.spec.js` 滚轮进视口后须见 honesty `#honesty-check-in`、companion `.session-start-dock__panel`（含 420×560）。companion/honesty E5 **待证实**。**E6、E7 第二期，当前未实现。** `results.json` 不进 git。 | — | — | `scripts/nightly-explore-harness.js` · `e2e/menu-full-reachability.spec.js` | 2026-12-05 |
