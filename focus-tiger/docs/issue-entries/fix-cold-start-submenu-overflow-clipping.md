---
kind: progress
status: 跟进中
updated: 2026-12-25
---

# fix/cold-start-submenu-overflow-clipping · 冷启动取向二级菜单底部裁切与页码圆点贴近

基线：`origin/develop` `7d11c3b1d`。来源：方案 A 取向引导 `1440×900` 模拟点击走查发现 D5（Your Focus）流程版二级菜单第 4 项超出卡片可视区底边、贴近底部页码圆点。未 push、未开 PR、未合，不标已验。

## 根因

- 冷启动首卡实际由 `WhySamatiaDeckUI` 的第 5 页承载取向菜单。卡片 `max-height: min(72vh, 540px)`、`overflow: hidden`，内容视口 `.why-samatia-deck__viewport` 已是 `overflow: auto` 且底边在圆点上方（`1440×900`：视口底 769、圆点 779–791）。
- 第 5 页在进入二级菜单后仍保留书页标题与正文，加上「← Back」、方向标题和 4–5 个带副标题的选项，内容高于视口约 80–116px。D5 第 4 项（底 831）被视口底边裁掉，只露出上沿，紧贴下方圆点；D2 / D3 的 5 项菜单同样裁掉最后一两项。进入 D5 时视口还被焦点滚动带下 18px。
- 独立的 `ColdStartGoalCardUI`（手动重选今日方向）在 `1440×900` / `1280×800` 下本身能放下 D5 / D3，但整卡 `overflow: auto`，内容超高时会连同 Back 与标题一起滚动。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/WhySamatiaDeckUI.js` | 第 5 页打开某个方向的二级菜单时给卡片加 `is-p5-submenu`：`max-height` 放宽到 `min(88vh, 680px)`，卡片间距 10→6px、上下内边距略收、正文下边距与选项间距略收；回到一级菜单或离开第 5 页时移除。`_renderP5Options()` 的二级与一级出口都调用 `_syncP5SubmenuLayout()`，进入二级时把视口 `scrollTop` 归零。视口显式 `flex: 1 1 auto; min-height: 0; overflow-y: auto`；圆点区 `flex-shrink: 0`，保持独立底部区。 |
| `focus-tiger/src/ui/ColdStartGoalCardUI.js` | 卡片改为纵向 flex 且 `overflow: hidden`，选项列表 `flex: 1 1 auto; min-height: 0; overflow-y: auto`，超高时只滚动选项、Back 不收缩；二级态 `max-height: min(88vh, 680px)`。 |
| `focus-tiger/src/ui/coldStartSubmenuOverflowClipping.test.js` | 新增定向单测 5 条：视口滚动约束、二级态高度放宽、二级态 class 只在第 5 页且已选方向时生效并归零滚动、圆点区不收缩、独立卡片 flex 内滚动。 |
| `focus-tiger/docs/issue-entries/fix-cold-start-submenu-overflow-clipping.md` | 本记录。 |

未改 `index.html`、`main.js`、`OnboardingHintsUI.js`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 浏览器复验（生产构建静态服务，`/?product=1`，预置 3 条 journey-log 解锁 D5）

| 视口 | 场景 | 卡片 | 视口底 | 圆点 | 最后一项底 | 结果 |
|---|---|---|---|---|---|---|
| 1440×900 | D5 4 项 | 210.3–804 | 777 | 783–795 | 777 | 4 项全部完整可见，距圆点 6px |
| 1440×900 | D3 5 项 | 176.3–804 | 777 | 783–795 | 777 | 5 项全部完整可见 |
| 1440×900 | D2 5 项 | 176.3–804 | 777 | 783–795 | 777 | 5 项全部完整可见 |
| 1280×800 | D5 4 项 | 110.3–704 | 677 | 683–695 | 677 | 4 项全部完整可见，距圆点 6px |
| 1280×800 | D3 5 项 | 76.3–704 | 677 | 683–695 | 677 | 5 项全部完整可见 |
| 1280×800 | D2 5 项 | 76.3–704 | 677 | 683–695 | 677 | 5 项全部完整可见 |

独立 `ColdStartGoalCardUI` 手动打开：两种视口下 D5 4 项、D3 5 项均完整可见。全程 0 个 `console.error` / `pageerror`。截图：`/workspace/review-shots/marketing-p0-and-orientation/01-d5-flow-submenu-fixed.png`。
