---
ledger: 首页 v2 底部旅程菜单「A quiet note」背景偏透叠字
kind: progress
status: 待人工测试
updated: 2026-12-21
---

# fix/home-v2-journey-menu-opaque-bg

## 本支

- 现象：1280×800 `/?product=1`，练习满 3 天后点开底部旅程条右侧「A quiet note」，展开的菜单浮层 `.ft-home-v2-journey-menu` 压在右栏 `Practice log / Your minutes and days` 卡片上；浮层沿用毛玻璃 `strong` 底色 `rgba(255,252,245,.78)`，背后卡片标题透出，与菜单项叠字。
- 改法：在 `src/ui/homeLayoutV2JourneyMenu.js` 的注入样式里，共享毛玻璃规则之后追加仅作用于 `.ft-home-v2-journey-menu` 的规则 `background: rgba(255, 252, 245, 0.98)`；保留原边框、圆角、阴影与 `backdrop-filter`。「About these marks」说明卡 `.ft-home-v2-journey-explain` 不改，仍用共享毛玻璃。未改 `main.js`，未改 ISSUE_LEDGER / TEST_TRACKER 已有行。
- 说明卡：与菜单同位置弹出，可能同样偏透；本次未在范围内，未截图核实。
- 单测：`homeLayoutV2JourneyMenu.test.js` 新增 1 条，锁定菜单专用底色 alpha ≥ 0.96 且规则位于共享毛玻璃规则之后。

## 仍须

- 人工：Mac 宽屏 `/?product=1` 复核菜单展开时背后文字不再透出。ISSUE_LEDGER 已有行不改写。
