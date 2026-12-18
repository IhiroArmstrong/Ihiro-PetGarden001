---
ledger: 宽屏 1280×800 顶栏 ⚙ / ⋯ 打开的 Preferences / Samatia 菜单 top 16px 盖住顶栏右侧 6 颗按钮
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-more-menu-below-topbar

状态：**跟进中**（未标已验；模拟测试 ≠ 人工已验）。基线 `origin/develop` `87faf838`。一 PR 一事：只改 `src/ui/WideIdleMoreMenu.js`，新增 `src/ui/wideIdleMoreMenuBelowTopBar.test.js` 与本旁路记录；未动 `homeLayoutV2TopBar.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`NarrowIdleShell.js`、`PracticeMarksPanelUI.js`、`ISSUE_LEDGER.md`。

## 根因

- `#ft-wide-more-menu`（`.ft-wide-more__menu`）基础定位是 `top: max(16px, env(safe-area-inset-top, 0px))`，为没有顶栏的旧宽屏设计。首页 v2 宽屏顶部有 48px 固定顶栏，菜单仍从 16px 开始，盖住顶栏右侧 `‹` `?` `Sign in` `♪` `⚙` `⋯`。
- `#ft-wide-more-backdrop` 是 `inset: 0`、z-index `Z.SUPPORT_DIM`（25），高于顶栏（`Z.CLUSTER + 2` = 14），菜单打开时即使看得见，顶栏按钮的点击也会被遮罩吃掉。
- 侧栏分组小面板 `_positionGroupSheet` 的最小 top 也写死 16px，同样可能顶到顶栏下面。

## 改动

- 仅在 `body.ft-home-layout-v2.ft-home-v2-desktop` / `.ft-home-v2-tablet` 下：
  - `.ft-wide-more__menu`：`top: calc(var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px))`（= 56px）；`max-height: calc(100dvh - 48px - 8px - 16px)`（附 `100vh` 回退）。内部 `.ft-wide-more__list` 原本就是 `overflow-y: auto`，内容超出时在菜单内滚动。
  - `.ft-wide-more__backdrop`：`top: var(--ft-v2-topbar-height, 48px)`，遮罩从顶栏下方开始，顶栏按钮可直接点到；点顶栏下方任意处仍可关闭菜单。
- `_positionGroupSheet` 的 `safeTop` 改为 `_homeV2WideTopBarClearancePx()`：宽屏 v2 桌面/平板返回 56，其余返回原来的 16。
- 手机档（`ft-home-v2-phone`，375）与非 v2 页面保持原样（实测 375 菜单 top 仍 16px、遮罩 top 仍 0px）。
- 未新增 z-index 数值。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/wideIdleMoreMenuBelowTopBar.test.js src/ui/WideIdleMoreMenu.test.js src/ui/WideIdleMoreMenu.m33-m34.test.js src/ui/homeLayoutV2DesignFreezeSkeleton.test.js src/ui/homeLayoutV2ResponsiveZIndexFix.test.js` | 51/51 通过 |
| `npm run check:z-index` | OK |
| `npm run check:z-index-literals` | OK |
| `npm run check:z-index-tokens` | OK |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功（随后已删 `dist`） |

## 模拟鼠标点击测试（`http://127.0.0.1:5202/?product=1`，Playwright Chromium，`page.screenshot({ animations: 'allow' })`）

截图目录：`/workspace/retest-wide-more-menu-below-topbar/`

说明：首次进入约 13 秒后，首启 Why Samatia 引导卡的遮罩会以透明度 0 的状态打开并拦截点击（看不见但点不到顶栏）。测试时先点它的 Skip 关掉，再点顶栏按钮。这是既有首启行为，与本刀无关。

| 截图 | 结果 |
|---|---|
| `1280x800-00-home.png` | 1280×800 首页，顶栏 6 颗按钮 `elementFromPoint` 均命中自身。 |
| `1280x800-01-settings-menu.png` | 点顶栏 `⚙`：Preferences 面板 rect x 868 / y 56 / 400×728，top 56 ≥ 56，bottom 784 ≤ 800；6 颗顶栏按钮全部完整露出，`elementFromPoint` 全部命中各自按钮；遮罩 rect y 48 起。 |
| `1280x800-01b-settings-item-r5.png` | 点 Preferences 里的 `Language`：进入语言子页（English / 日本語），菜单项可点；子页仍在 top 56。 |
| `1280x800-01c-topbar-help-while-settings-r5.png` | Preferences 打开时点顶栏 `?`：`?` 收到点击，弹出 “What Samatia is”，同时 Preferences 关闭。证明顶栏按钮在菜单打开时可直接点击。 |
| `1280x800-02-more-menu.png` | 点顶栏 `⋯`：Samatia 菜单 rect y 56 / 高 728，bottom 784；6 颗顶栏按钮全部命中自身；可见菜单项均命中菜单自身。 |
| `1280x800-02b-more-scrolled-r5.png` | 在菜单上滚轮：列表 scrollTop 0 → 376（scrollHeight 1034 / clientHeight 658），可滚动，底部 PREFERENCES / RITUALS 分组可见，菜单底边不超出 800。 |
| `1280x800-03-closed.png` | 点菜单外（顶栏下方）关闭：菜单与遮罩 hidden，首页恢复。 |
| `375x812-01-home-check.png` | 375×812 首页：手机档菜单计算值 top 16px、遮罩 top 0px，未被本刀改动。 |
| `375x812-01-settings-menu.png` | 375 点顶栏 `⚙`：打开窄屏 “Sit options” 底部抽屉（不是 `#ft-wide-more-menu`），顶栏完整可见，无回归。 |

console error / pageerror：0；无 Lab 面板。

## 4 维度结论

1. **Bug**：本刀目标已修复。1280×800 下 `⚙` 打开的 Preferences 与 `⋯` 打开的 Samatia 菜单都从 top 56px 开始，位于 48px 顶栏下方 8px，顶栏右侧 6 颗按钮完整露出；遮罩从 48px 起，6 颗按钮 `elementFromPoint` 全部命中自身，实测点 `?` 能直接触发。菜单 bottom 784 ≤ 800，列表可滚。未发现本刀引入的新 bug。
2. **体验**：菜单与顶栏之间有清楚的 8px 留白，打开菜单后仍能直接切换顶栏其他按钮（如 `?`），不必先关菜单；点空白处关闭正常。可接受。
3. **UI 排版/样式**：宽屏菜单上沿圆角完整，标题与关闭 × 不压顶栏。375 窄屏：首屏有 “A wider view may feel easier here — you can turn your phone sideways.” 横屏提示气泡压在 Calm 卡片和 “Try touching or tapping Yin's head” 提示上（既有问题，非本刀）；375 打开 Sit options 后再点顶栏 `?`，“What Samatia is” 说明卡出现在抽屉后面、被抽屉压住一部分（既有窄屏层级现象，手机档本刀未改，建议另记）。
4. **是否可接受**：就本刀范围（1280 宽屏菜单不再盖住顶栏、顶栏按钮可点，375 无回归）而言，**可以接受**。模拟测试 ≠ 人工已验，未标已验。
