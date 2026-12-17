---
ledger: #2135 核图 旁路 · F-137 旅程小本子操作按钮未套用设计样式
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/f137-notebook-buttons-style · F-137 旅程小本子按钮样式与间距

本支基于 `origin/develop` `b353c3a0`，一 PR 一事：只修左栏 `Where you are` 里 F-137 旅程小本子（`Quiet adjustments on this device`）的操作按钮（`Stop adjusting this` / `Forget this line`，以及共用同一 class 的小本子其他操作按钮）呈浏览器原生默认样式、两颗按钮紧挨在一起的 UI 排版问题。
不改按钮文案与点击逻辑；不动顶栏、横屏提示卡或抽屉。不改 `ISSUE_LEDGER.md` 已有行。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。

## 根因

- `GrowthJourneyDetailUI._refreshNotebook()` 给操作区与按钮加上了 `growth-journey-detail__notebook-actions` / `growth-journey-detail__notebook-btn`，但组件样式表和 `homeLayoutV2DesignFreezeSkeleton.js` 都没有为这两个 class 写任何规则，按钮落到浏览器原生 `<button>` 样式。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/GrowthJourneyDetailUI.js` | 新增小本子样式：操作区 `display:flex; flex-wrap:wrap; gap:8px; margin-top:8px`；按钮暖中性胶囊（`rgba(255,248,238,0.7)` 底、`rgba(44,31,20,0.18)` 细边、`#2c1f14` 字、`0.78rem`、`padding:5px 11px`、`border-radius:999px`、`cursor:pointer`），含 hover / active / focus-visible；小本子行文字去掉浏览器默认 `<p>` 外边距并留行距 |
| `src/ui/fix-f137-notebook-buttons-style.test.js` | 新增回归单测 |

## 验证

- 相关单测、`npm run audit:entry-signal-lint`、`npm run docs:check`、`npm run build`

### `/?product=1` 模拟鼠标点击 4 维度结论（1280×800 与 375×812）

截图目录：`/workspace/retest-f137-notebook-buttons-style/`（`00-before-1280-f137-notebook.png` 为修复前，两颗按钮为浏览器原生样式且紧挨在一起）。测试地址 `http://127.0.0.1:5184/?product=1`；为让小本子出现，预置 `focus-tiger.focus-duration-pref.v1=10`。

- **1280×800**：左栏 `Where you are` 中显示 `Quiet adjustments on this device` 与 `Stop adjusting this` / `Forget this line`。按钮计算样式 `border-radius: 999px`、`padding: 5px 11px`、`cursor: pointer`；操作区 `display: flex`、`flex-wrap: wrap`、`gap: 8px`；两颗按钮同一行、间距 8px，均在卡片内。无横向溢出（小本子 244/244、卡片 278/278、文档 1280/1280）。真实点击 `Stop adjusting this` 写入 `suspendedRules.remember-duration`；重新加载后真实点击 `Forget this line` 写入 `hiddenLines.remember-duration` 并收起小本子。0 console error / 0 pageerror。截图 `01-after-1280-f137-notebook.png`、`01b-after-1280-f137-closeup.png`、`01c-after-1280-stop-adjusting-clicked.png`。
- **375×812**：手机壳下 `Where you are` 卡片收起为 96px，`.ft-home-v2-where-detail-scroll` 高度为 0，小本子在可视区域之外；点底部旅程条、点 `Where you are` 卡片、打开 Sit options 抽屉都不会展开它。小本子 DOM 已套用新样式（999px 圆角、5px 11px 内边距、8px 间距、同一行），无横向溢出，但按钮无法被真实点击（既有布局行为）。0 console error / 0 pageerror，无 Lab 调试面板。截图 `02-after-375-f137-notebook.png`、`02b-after-375-f137-closeup.png`。

1. **有无 Bug**：宽屏 `1280×800` 目标问题已修（`Stop adjusting this` / `Forget this line` 已套用暖中性胶囊样式且真点击生效：前者写入 `suspendedRules.remember-duration`，后者写入 `hiddenLines.remember-duration` 并收起小本子；0 console/pageerror）。另注：`375×812` 手机壳下 `Where you are` 卡片因既有布局收起为 96px（`.ft-home-v2-where-detail-scroll` 高度为 0），小本子 DOM 已套用新样式且无横向溢出，但手机端本来就点不到小本子（系既有布局行为、非本单引入）。
2. **体验问题**：无（文案与点击逻辑完全不变，宽屏下按钮可点击性与视觉层级清晰）。
3. **宽/窄屏 UI 排版与样式**：`1280×800`（`01-after-1280-f137-notebook.png`、`01b-after-1280-f137-closeup.png`）两颗按钮为暖米色圆角胶囊（`border-radius: 999px`、`padding: 5px 11px`、`gap: 8px`、`flex-wrap: wrap`），与同栏卡片风格一致、无横向溢出；`375×812`（`02-after-375-f137-notebook.png`）无新引入排版破坏（顶栏裁切与横屏提示卡属其他线范围，未碰）。
4. **目前效果是否可接受**：就本单「F-137 小本子操作按钮样式与间距」而言**可接受**（注：模拟测试不等于账本人工验收，待 Armstrong 人工确认）。

## 未做

- 未标已验、未 push、未开 PR。
