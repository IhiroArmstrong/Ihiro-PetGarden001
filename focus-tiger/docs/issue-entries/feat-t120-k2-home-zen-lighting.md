---
ledger: T120-刀 2 首页昼夜 4 时段禅室轻光影氛围层
kind: progress
status: 跟进中
updated: 2026-12-20
---

# feat/t120-k2-home-zen-lighting · T120-刀 2 首页昼夜 4 时段禅室轻光影氛围层

状态 `跟进中`。Relates to #1520。不改 ISSUE_LEDGER.md 已有行。**未标已验**，待 Armstrong 人工确认。未 push、未开 PR。

基线：`origin/develop` `5bbb49192`。

## 实现

- 新建 `src/ui/homeLayoutV2ZenLighting.js` + `src/styles/home-zen-lighting.css`（CSS 由该模块以 Vite `?inline` 动态引入并注入 `<style id="ft-home-v2-zen-lighting-styles">`；动态引入是为了不破坏既有在 `node --test` 下加载宿主模块的单测）。
- 氛围层 `[data-testid="ft-home-v2-zen-lighting"]`，`aria-hidden="true"`，`pointer-events: none`，作为 `.ft-home-v2-center-stage__face` 的首个子节点；`#ft-home-v2-center-stage` 在 `#app` 中位于 `#sprite-overlay` 之前，因此光影在禅室背板之上、阿寅之下。不改 `Z_INDEX.md`，不设 z-index。
- 时段复用既有 4 段本地时钟 `practiceTimeSlotForLocalDate`（`src/core/coPracticeResearchIsoWeek.js`）：morning 05–11 → `morning`，afternoon 12–16 → `day`，evening 17–21 → `evening`，lateNight 22–04 → `night`。仓内没有名为 morning/day/evening/night 的既有昼夜判定，这是最接近的既有 4 段判定。
- 仅 `@media (min-width: 900px)` 且 `body.ft-home-layout-v2` 下显示；窄屏 `display: none`。`prefers-reduced-motion: reduce` 停掉呼吸微光动画，保留静态色温渐变。
- 每 60s 同步一次时段；MutationObserver 在舞台/背板重建后补回氛围层；`unmountHomeLayoutV2ZenLighting` 清理层、样式、观察器与定时器。无新开关、无交互监听。

## 真实挂载入口（非 DEV）

`homeLayoutV2.js#applyHomeLayoutV2Chrome` 在 v2 启用时调用 `injectHomeLayoutV2ResponsiveZIndexFix()`；在 `src/ui/homeLayoutV2ResponsiveZIndexFix.js` 该函数开头加 1 行 `mountHomeLayoutV2ZenLighting()`（另加 1 行 import）。`main.js` 零改动（7654 行不变）。未触碰 `homeLayoutV2IdleRecede*` / `home-idle-recede*` / `index.html` / `styles.css`。

## 验证

- 定向单测 `homeLayoutV2ZenLighting.test.js` + `homeLayoutV2ResponsiveZIndexFix.test.js` + `homeLayoutV2.test.js`：23/23 通过。
- `npm run docs:check`、`npm run audit:entry-signal-lint` 通过；`vite build` 通过且产物含光影 CSS。
- `1280×800` `/?product=1` 模拟截图：4 时段 `data-zen-lighting-period` 分别为 morning/day/evening/night，`pointer-events: none`、`aria-hidden="true"`，无 console error / pageerror。晨/暮/夜截图首页干净；昼（13:00）截图被「Five moments with Yin」弹窗遮住，昼间视觉未核对。模拟测试 ≠ 人工验收。
