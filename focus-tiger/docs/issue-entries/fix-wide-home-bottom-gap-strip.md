# fix/wide-home-bottom-gap-strip

- **日期**：2026-12-26
- **分支**：`fix/wide-home-bottom-gap-strip`（基线 `origin/develop` `beb3313ae`）
- **现象**：Mac 宽屏 `1440×900` 开场结束进入首页后，深夜变暗（`html[data-ft-night-dim='1']`，只给 `#app` 加 `brightness(0.9)`）时，底边 y=890–899 露出一道约 10px 的浅色细边。
- **根因**：`src/ui/WideIdleMoreMenu.js` 注入的宽屏 CTA 布局规则写成裸类选择器 `.ft-wide-home-ctas { display: flex; flex-direction: column; gap: 10px; ... }`。而 `WideIdleMoreMenu` 在宽屏首页同时给 `document.body` 切换了同名状态类 `ft-wide-home-ctas`，于是 `body` 也变成纵向 flex 容器并带 10px gap。`body` 的流内子节点里，`#app` 之后还有零高度的 `#ft-home-v2-center` 等节点，gap 夹在它们之间，`#app`（`height: 100%`）被压成 890px；`#app` 之外露出未变暗的 `body` 底色 `#e8e6e1`，形成浅色细边。
- **修复**：把该布局规则的选择器由 `.ft-wide-home-ctas` 收窄为 `#ft-wide-home-ctas`，只作用于 CTA 宿主本身；`body` 上的状态类保留，供 `body.ft-wide-home-ctas .ft-sanctuary-nav-compass-fab` 等既有规则继续使用。CTA 宿主自身的 flex 纵向、`gap: 10px` 与 v2 桌面/平板 `display: block !important` 覆盖均不变。
- **不受影响**：窄屏使用 `#ft-narrow-home-ctas` / `.ft-narrow-home-ctas`，不涉及此规则；`index.html`、`ColdStartOpeningStageUI.js` 未改。
- **验证**：
  - 新增定向单测 `src/ui/wideHomeBottomGapStrip.test.js`：锁定布局规则限定在 `#ft-wide-home-ctas`，且不存在会把 `body` 变成带 gap 的 flex 列的裸类规则。
  - Playwright `1440×900` `/?product=1&nightDim=1`：`#app` 高度 900px，`body` computed display `block`、gap `normal`；左右边距 y=850–899 均为变暗舞台色 `rgb(209,207,203)`，底边无浅色细边；0 个页面错误。
- **状态**：代码已修复并本地验证；未标人工已验。
