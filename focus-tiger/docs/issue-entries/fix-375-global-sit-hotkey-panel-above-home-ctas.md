---
ledger: 375 窄屏「Sit from any app」（全局开坐快捷键）面板被首页 Begin Practice 与底部快捷图标压盖，捕获按钮点不到
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-global-sit-hotkey-panel-above-home-ctas（Wave 9 - F）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `87faf838`。未 push、未开 PR。

## 现象
- `375×812`（注入 desktopShell 桩）从窄屏抽屉 Sit options 打开「Sit from any app」时，首页 `Begin Practice` 按钮压在「Press a new shortcut」捕获按钮上，底部 3 个快捷图标（Breath practice / Sit with Yin / Five moments with Yin）压在说明文字与状态行上；`document.elementFromPoint` 在捕获按钮中心命中 `ft-narrow-home-begin-practice`，捕获按钮点不到。
- 修复前证据：`/workspace/retest-wave9c/375x812-pre3-global-sit-hotkey.png`、`/workspace/retest-375-global-sit-hotkey/375x812-pre-global-sit-hotkey.png`。

## 根因
- `#global-sit-hotkey-preference-panel` 直接挂在 `body` 下，`position: fixed; z-index: Z.GLASS_CARD`（18）。
- `#ft-narrow-idle-shell` 是 `position: fixed; z-index: 30`（NARROW_SHELL）的层叠上下文，内部承载 `Begin Practice`（`Z.DOCK` 16）与底部首页图标；其子层虽是 16，但整体以 30 与 body 直属的 18 比较，因此首页按钮与图标画在面板之上。
- 768 / 1280 下该面板没有被遮挡（控件均可命中），本次一并核实。

## 改动（仅本面板自身文件）
- `focus-tiger/src/ui/GlobalSitHotkeyPreferenceUI.js`
  - 面板 `z-index` 由 `Z.GLASS_CARD`（18）改为既有令牌 `Z.REMINDER_PANEL`（35），与同样挂在 `body` 的 reminder / work-end 偏好面板同层；高于窄屏壳 30 与 staged 首页 chrome 32，低于 TOAST 40。无裸数字、无 `!important`。
  - 补 `box-sizing: border-box`、`max-width: calc(100vw - 32px)`，防止横向溢出。
  - 面板底部锚定 `bottom: max(16px, safe-area)`，新增 `max-height: calc(100dvh - max(16px, env(safe-area-inset-bottom)) - 64px)` 与 `overflow-y: auto`，内容再长时上沿也 ≥ 80px，不压 48px 顶栏。
  - 外点关闭 `pointerdown` 判定补 `this.panel.contains(target)`：面板若被移出 `this.root`（例如被偏好 sheet 收纳）时，点面板内部不会被当成外点而关闭。
- 新增 `focus-tiger/src/ui/globalSitHotkeyPanelLayering.test.js`（4 条回归：令牌层级与无裸字面量、max-height / overflow / 顶栏间距、横向不溢出、外点判定包含面板）。
- 未碰 `NarrowIdleShell.js`、`WideIdleMoreMenu.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`zIndexLayers.js`、`main.js`、`ISSUE_LEDGER.md` 及其他在途文件。

## 闸门
- `node --test` 相关单测（新增 4 条 + `GlobalSitHotkeyPreferenceUI.test.js` + `core/globalSitHotkey*.test.js`）：13/13 通过。
- `npm run check:z-index` OK；`check:z-index-literals` OK；`check:z-index-tokens` OK。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过（随后已删 `dist/`）。

## 模拟鼠标点击实测（`/?product=1`，注入 desktopShell 桩，端口 5202，逐端单独运行）
截图目录 `/workspace/retest-375-global-sit-hotkey/`：
- `375x812-pre-global-sit-hotkey.png`（修复前）
- `375x812-post-global-sit-hotkey.png`、`375x812-post-global-sit-hotkey-after-click.png`、`375x812-post-global-sit-hotkey-after-close.png`
- `768x1024-pre-global-sit-hotkey.png`、`768x1024-post-global-sit-hotkey.png`、`768x1024-post-global-sit-hotkey-after-click.png`
- `1280x800-post-global-sit-hotkey.png`、`1280x800-post-global-sit-hotkey-after-click.png`

| 视口 | 面板 rect | z | 顶栏底 | 捕获按钮命中 | Close 命中 | 横向溢出 |
|---|---|---|---|---|---|---|
| 375×812 | 39,481,359,796 | 35 | 48 | 自身 | 自身 | 无 |
| 768×1024 | 432,693,752,1008 | 35 | 48 | 自身 | 自身 | 无 |
| 1280×800 | 944,469,1264,784 | 35 | 48 | 自身 | 自身 | 无 |

三端点击捕获按钮后按钮文案变为「Press the keys…」（进入捕获态），点击 Close 后面板关闭；无本页 pageerror（仅既有云端接口 CORS 报错，与本刀无关）。

## 四维结论
- **Bug**：375 面板被 `Begin Practice` 与底部图标压盖的问题已修复，捕获与关闭按钮均可直接点击；768 / 1280 无回归。
- **体验**：打开面板后可直接点「Press a new shortcut」进入捕获态，Close 正常关闭；未发现误关或卡死。
- **UI 排版**：三端面板完整、无横向截断，上沿远低于 48px 顶栏。面板为半透明玻璃，375 下左缘仍隐约透出背后底部图标的局部字样，属玻璃质感，不影响阅读与点击。另观察到 375 关闭面板回到首页后，首页问候语文字与 `Begin Practice` 按钮区域相互叠压，为首页既有排版现象，与本面板无关，未在本刀处理。
- **可接受度**：就本刀修复范围而言可接受；模拟测试 ≠ 人工已验，待人工验收。
