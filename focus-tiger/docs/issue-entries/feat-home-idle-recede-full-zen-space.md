---
ledger: T120-K2 首页静置彻底淡隐成极简禅修空间
kind: progress
status: 待合入
updated: 2026-12-26
---

# feat/home-idle-recede-full-zen-space

分支 `feat/home-idle-recede-full-zen-space`，基线 `origin/develop` @ `11391cbb5`。Armstrong 已拍板 T120-K2。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 拍板规格与落地

1. 静置时长：`HOME_IDLE_RECEDE_DELAY_MS` 由 `5000` 改为 `20000`。首帧完全可见；`pointermove` / `keydown` 立即移除 `ft-home-idle-receded`，以 `160ms ease-out` 唤回。
2. 彻底淡隐：`body.ft-home-layout-v2.ft-home-idle-receded` 下相关 chrome 以 `850ms ease-out` 淡出至 `opacity: 0`，去掉原先 `0.25` 半虚残影。只改 opacity，不用 `display: none` / `visibility: hidden` / `pointer-events: none`。
3. 保留 `prefers-reduced-motion: reduce`（禁用自动淡隐，CSS 强制 `opacity: 1`）与 5 类硬锁（弹窗/菜单、周边 focus、周边 hover、初始展示窗、非 Idle）。hover / focus-within 立即 `opacity: 1`（`160ms ease-out`）。

## DOM 选择器核对

- 顶栏真实节点是 `<header id="ft-home-v2-skeleton-topbar" data-testid="ft-home-v2-skeleton-topbar">`。`[data-testid="home-v2-topbar"]` 与 `.ft-home-v2-topbar` 当前 DOM 未挂，作为兼容选择器一并写入，不会误伤。
- 中央 `Begin Practice` 实际在 `#session-start-dock` 内的 `#ft-wide-home-ctas`，同容器还有 `#ft-home-idle-greeting` 与宽屏 CTA 行。`#ft-home-begin-practice` 是按钮本身。
- `.ft-home-v2-center-stage__dock` 是中央舞台里的空槽（桌面/平板 `height: 0`），不承载 Begin Practice；写入淡隐列表只为完整，不会藏阿寅。
- `[data-testid="home-v2-bottom-dock"]` 当前 DOM 未挂，保留为兼容选择器。
- 阿寅在 `#sprite-overlay` / `#sprite-stage`，禅室背板是 `.ft-home-v2-center-stage__face`。规则不选 `#ft-home-v2-center-stage`、face、sprite、`#app`、`#scene-canvas`。
- 外围浮件真实 class：`.ft-wide-more`（不是 `.ft-wide-more-wrap`）、`.ambient-soundscape__fab`（不是 `.ambient-sound-fab`）、`#in-app-reminder-banner`（首页阿寅问候横幅）、`.onboarding-hint-bubble`。规格里的别名一并保留。

左右栏 `#ft-home-v2-left` / `#ft-home-v2-right`，底栏 `#ft-home-v2-journey` / `#ft-home-v2-skeleton-journey-ghost` 同样淡到 `opacity: 0`。

JS 周边硬锁 `PERIPHERAL_ZONE_SELECTORS` 原本已含顶栏 `#ft-home-v2-skeleton-topbar`。本次补上 `#ft-wide-home-ctas`、`.ambient-soundscape__fab`、`#in-app-reminder-banner`、`.onboarding-hint-bubble`，使悬停或键盘焦点落在新淡隐控件上时不进入淡隐。

## 改动文件

- `focus-tiger/src/ui/homeLayoutV2IdleRecede.js`
- `focus-tiger/src/styles/home-idle-recede.css`
- `focus-tiger/src/ui/homeLayoutV2IdleRecede.test.js`
- `focus-tiger/docs/issue-entries/feat-home-idle-recede-full-zen-space.md`

未改 `en.json` / `zh.json` / `ja.json` / `localeSliceModules.js` / `ISSUE_LEDGER.md`。

## 本地验证

- `homeLayoutV2IdleRecede.test.js`：Node 24 与 Node 20.20.2 均 13/13。
- 首页布局相关 `src/ui/homeLayoutV2*.test.js`：Node 24 与 Node 20.20.2 均 171/171。
- 未做浏览器模拟点击；单测不等于人工已验。
