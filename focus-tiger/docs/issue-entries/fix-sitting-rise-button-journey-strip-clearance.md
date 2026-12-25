# fix/sitting-rise-button-journey-strip-clearance

- **日期**：2026-12-26
- **分支**：`fix/sitting-rise-button-journey-strip-clearance`（基线 `origin/develop` `beb3313ae45aabbf5a8da9f70ecd5aeb6e5fdae8`）
- **现象**：Mac 宽屏 `1440×900` 坐禅进行中（参考 `/workspace/review-shots/2026-12-25-reflection-walkthrough/01-sitting-active.png`），底部 `Rise`（`#btn-focus`）底缘轻压 / 紧贴底部旅程条 `#ft-home-v2-journey` 的上边线。
- **根因**：`#btn-focus` 在 `#session-start-dock` 内为 static 流内元素；dock 的 `bottom` 为 `max(36px, …)`（`CompanionModePicker.js`），dock 底边落在 y=864。dock 是纵向 flex 且 `gap: 20px`，`Rise` 之后还有一个零高度的兄弟节点，gap 把 dock 底边撑到 `Rise` 底缘下方 20px，因此 `Rise` 底缘在 y=844。底部旅程条 `#ft-home-v2-journey` 顶边在 y=839，`Rise` 底缘反而低约 5px，压在旅程条上边线上。
- **修复**：在 `src/ui/homeLayoutV2ResponsiveZIndexFix.js` 追加两条仅桌面宽屏、仅坐禅中（`#focus-sit-adjust` 未 hidden）生效的规则：
  - `body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell):has(#focus-sit-adjust:not([hidden])) #session-start-dock { bottom: max(54px, calc(46px + env(safe-area-inset-bottom, 0px))) !important; }`（上抬 18px）。
  - 同步把 `.immersive-presence`（Fullscreen companion / Float Yin 行）由 `bottom: 114px` 上抬 18px 到 `132px`，保持它与 `Rise` 顶边原有的 ≥ 12px 间距。
- **不受影响**：窄屏 / phone 仍走 SC-04（坐禅中隐藏底部旅程条）与 `NarrowIdleShell` 自身规则；平板与首页待机（`#focus-sit-adjust` hidden）不命中新规则。未改 `index.html`、`ImmersivePresenceUI.js`、`CompanionModePicker.js`、`WideIdleMoreMenu.js`。
- **验证**：
  - 新增定向单测 `src/ui/sittingRiseJourneyStripClearance.test.js`：锁定 54px / 132px 两个值与选择器范围（不含 phone / tablet，且必须带坐禅中条件）。
  - Playwright `1440×900` `/?product=1` 坐禅中：修复前 `Rise` bottom 844、旅程条 top 839，间距 −5px；修复后 `Rise` top 781.8 / bottom 826，旅程条 top 839，间距 13px；上方 companion 行 bottom 768，与 `Rise` 顶边间距 13.8px；0 个 console error / page error。截图 `/workspace/review-shots/2026-12-26-rise-clearance/after-1440x900.png`。
- **状态**：代码已修复并本地验证；未标人工已验。
