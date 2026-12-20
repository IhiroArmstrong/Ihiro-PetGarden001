---
ledger: D5 底栏菜单 2 处极小体验轻修（无印记反馈 / 观察纸滚动）
kind: progress
status: 待人工测试
updated: 2026-12-20
---

# fix/d5-journey-menu-empty-imprint-and-paper-scroll

Relates to #1520

## 本支

- 菜单第 2 项「莲花与练习印记」：正式构建的 `window.__practiceImprint.open({ mode: 'menu' })` 在没有任何已获印记时直接 return，不展示空态卡；原先回退为滚到 lifetime，画面零变化。现改为复用底栏轻说明卡，显示一句温和提示 `JOURNEY_MENU_IMPRINT_EMPTY`（EN/ZH/JA）并带 Close。已获印记时仍打开印记卡。
- 菜单第 4 项「观察纸」：改为 `scrollIntoView({ block: 'start', behavior: 'auto' })`。只改 `block: 'start'` 不够：左栏滚动保持（scroll hold / pin loop）会把平滑滚动的第一步（约 12px）钉住并取消后续动画，所以改为瞬时滚动。
- 单测：`homeLayoutV2JourneyMenu.test.js` 新增 3 条（正式钩子无印记提示 EN/ZH/JA、钩子缺席与已获印记分支、观察纸 `block: 'start'` + `behavior: 'auto'`）。

## 仍须

- 人工：Mac 宽屏 `/?product=1` 复核两项菜单行为。ISSUE_LEDGER 已有行不改写。
