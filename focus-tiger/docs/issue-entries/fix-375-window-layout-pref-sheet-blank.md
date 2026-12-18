---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-window-layout-pref-sheet-blank · 375 窄屏 Sit options → Window 二级页整页空白

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。不能标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：origin/develop `87faf838`。Wave 9-C（偏好设置、音效与功能卡片族三端摸底）。

## 现象

`375×812` `/?product=1` 打开 Sit options，在 Preferences 里点「Window / Companion window and full-screen sit」，进入 `← Sit options ×` 二级页后内容区整页空白，看不到 Companion window / Sit fullscreen 按钮与状态。`768×1024` 与 `1280×800` 的 Preferences → Window 正常显示。

Window / Input rhythm 等入口只在桌面壳（`window.desktopShell.isDesktop`）下出现，浏览器实测用 Playwright `addInitScript` 注入最小 `desktopShell` 桩来显示这些行。

## 根因

- `focus-tiger/src/main.js` L1710 与 L1717 连续 `new WindowLayoutPreferenceUI(document.body, …)` 两次，DOM 中存在两个 `#window-layout-preference` 根节点和两个 `#window-layout-preference-panel`。菜单代理 `onWindowLayout` 打开的是第二个（live）实例。
- `preferenceSheetEmbed.js` 中 `'window-layout': '#window-layout-preference-panel'` 用 `querySelector` 取**第一个**同 id 面板。375 窄抽屉因此把第一个实例（从未打开、`hidden`）的面板搬进 `.ft-pref-sheet-page` 槽位；live 面板仍留在自己的根节点里，`position: fixed`，被 Sit options 抽屉盖住（elementFromPoint 命中 `ft-pref-sheet-page`）→ 二级页空白。
- 实测 DOM（修复前，375）：槽位 children = `[window-layout-preference-panel[hidden]]`；live 面板 parent = `window-layout-preference`，rect 39,486,359,796，被遮挡。768 / 1280 宽屏菜单的槽位里两个面板都在，live 面板可见，所以不受影响。
- 根因之一在 `main.js` 的重复构造（不在本刀允许文件内，未改）；本刀在 `WindowLayoutPreferenceUI.js` 内兜底。

## 最小修复

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/WindowLayoutPreferenceUI.js` | 新增 document `click` 监听：命中 `#ft-narrow-options-drawer [data-proxy="window-layout"]`（排除收藏星标）后，在 0 / 120 / 400 / 900 ms 用 `setTimeout` 调用 `_ensureNarrowWindowSheetPanel()`。该方法只在 `body.ft-pref-sheet-embed`、窄抽屉槽位可见、且**本实例已展开**（live 实例）时生效；若槽位里是另一个同 id 的隐藏重复面板，把它的 id 改为 `window-layout-preference-panel-duplicate`、移回本实例根节点，再把本实例面板 `adoptPreferencePanelIntoSheet` 进槽位。槽位被其它偏好面板占用时不动。外点关闭判定把 `this.panel` 也算作内部，避免面板搬出 `this.root` 后按下即被关闭。 |
| `focus-tiger/src/ui/windowLayoutPrefSheetDuplicatePanel.test.js` | 新增定向单测（源码契约）5 条。 |

未触碰 `main.js`、`NarrowIdleShell.js`、`WideIdleMoreMenu.js`、`preferenceSheetEmbed.js`、`ISSUE_LEDGER.md` 及其它在途文件。

## 测试与门禁

见交付回报（单测、z-index、entry-signal、docs:check、build）。

## 模拟点击测试（`http://127.0.0.1:5202/?product=1`，Playwright + desktopShell 桩；模拟测试 ≠ 人工已验）

截图目录：`/workspace/retest-wave9c/`

- 修复前：`375x812-probe2-window-layout.png`（空白）、`768x1024-probe2-window-layout.png`、`1280x800-probe2-window-layout.png`
- 修复后：`375x812-post-window-layout.png`、`375x812-post-window-layout-after-click.png`、`375x812-post-window-layout-after-back.png`、`375x812-post-window-layout-reopen.png`、`768x1024-post-window-layout.png`、`1280x800-post-window-layout.png`

### 4 维度结论

1. **Bug**：375 Window 二级页不再空白，完整显示 Window 标题、Companion window、Sit fullscreen、说明与状态；点 Companion window 后状态由「Regular window」变为「Companion window」；`←` 返回 Sit options 列表，再次进入仍正常。768 / 1280 无回归。页面错误仅有指向 workers.dev 的 CORS/网络失败（环境性），无本刀相关报错。
2. **体验**：进入即可操作窗口布局；返回与重复进入顺畅。
3. **UI 排版**：375 二级页排版完整、无裁切；二级页标题仍显示「Sit options」（既有现象，范围外）。
4. **结论**：就本刀范围而言**可接受**，待 Armstrong 人工确认，未标已验。
