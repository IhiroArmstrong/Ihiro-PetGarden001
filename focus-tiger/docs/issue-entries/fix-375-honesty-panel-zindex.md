---
ledger: 375 窄屏「Share Your Quiet Moments」（Honesty 面板）顶部被 TODAY 0 min 左栏卡片压住
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-honesty-panel-zindex（Wave 3 - C）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `8e921635`。

## 现象
- 375×812 点 `Five moments with Yin` 打开「Share Your Quiet Moments」时，面板顶部（`HONESTY CHECK-IN` 小标题与面板上沿）被左栏 `TODAY 0 min` 卡片盖住；面板下方还露出孤立的 `Breath practice` 快捷按钮。
- 修复前证据：`/workspace/retest-375-home-cta-layout/375x812-04-click-honesty.png`、`/workspace/retest-375-honesty-panel-zindex/before-375-honesty.png`。

## 根因
- `#honesty-check-in` 挂在 `#ui-overlay`（`position: fixed; z-index: 10`）内，自身 `z-index: 15` 无法越出 overlay 的层叠上下文。
- 手机档 `#ft-home-v2-left` 是 body 直属、`z-index: 12`，因此压在整个 `#ui-overlay` 之上；左栏在 375 下可滚动，`TODAY` 卡片底边（y≈315）盖住面板顶部（y≈260–310）。
- 下方 `Breath practice` 所在 `#ft-narrow-idle-shell` 为 `z-index: 30`，同样高于 overlay。
- 与 FlowerBlow 欢迎气泡已采用的做法同类（面板挂载期间抬升 `#ui-overlay`）。

## 改动（仅 Honesty 自身组件）
- `focus-tiger/src/ui/HonestyCheckInUI.js`
  - 新增 `honestyNarrowLayerCss()`：仅在 `@media (max-width: 479px)` 且 `body.ft-home-layout-v2.ft-home-v2-phone:has(#honesty-check-in)` 时，把 `#ui-overlay` 抬到 `Z.JOURNEY_LOG_DIM`（31，高于左栏 12 与窄屏 idle shell 30，低于手机顶栏 32）；面板移除后 `:has()` 不再匹配，overlay 自动回到 10。
  - 面板创建时同时挂一个 `#honesty-check-in-backdrop`（手机档全屏、`Z.WITNESS` 14，位于面板 15 之下），遮住并拦截下方首页按钮的误触；点遮罩走既有「点框外收起」逻辑关闭面板；面板销毁时一并移除。宽屏下遮罩 `display: none`，宽屏 overlay 不抬升。
  - 全部使用 `Z.*` 常量。
- 新增 `focus-tiger/src/ui/narrowHonestyPanelZIndex375.test.js`（3 条回归）。
- 未碰 `homeLayoutV2ResponsiveZIndexFix.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`TigerReflectionMoment.js`、`ISSUE_LEDGER.md`。

## 闸门
- 相关单测 `node --test`：新增 3 条 + `honestyChoiceButtonChrome` + `featurePanelHoverHelp` + `homeLayoutV2DesignFreezeSkeleton` + `homeLayoutV2` + `FlowerBlowWelcomeBubbleUI.v2Layer` = 41/41 通过；另 `homeLayoutV2ResponsiveZIndexFix` + `HonestyCheckInController` 16/16 通过。
- `npm run check:z-index` OK；`check:z-index-literals` OK；`check:z-index-tokens` OK。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过。

## 模拟鼠标点击实测（`/?product=1`，端口 5197）
截图目录 `/workspace/retest-375-honesty-panel-zindex/`：
- `before-375-honesty.png`（修复前）
- `375x812-01-honesty-open.png`、`375x812-02-honesty-closed.png`
- `375x812-03-honesty-after-brief-moment.png`、`375x812-04-honesty-after-breath.png`、`375x812-05-after-honesty-complete.png`
- `1280x800-00-home.png`、`1280x800-01-honesty-open.png`、`1280x800-02-honesty-closed.png`

### 4 维度结论
1. **Bug**：375 打开后 `HONESTY CHECK-IN`、`Share Your Quiet Moments` 标题、面板上沿完整可见，`elementFromPoint` 在面板顶部与标题处命中面板本身而非 TODAY 卡片；3 个时长选项全部在视口内且命中自身。面板无独立关闭按钮（既有设计为点框外收起），点遮罩后正常关闭回首页，遮罩移除、overlay 回到 10。点 `A brief moment (~10m)` 正常进入 10 秒呼吸引导并记账 10 min。`Breath practice` 被遮罩盖住，命中点为遮罩。全程 0 console/page 错误，无 Lab 面板。
2. **体验**：面板以模态形式呈现，背景轻微变暗，背后首页按钮不再可误触；点遮罩即可收起，符合原有点框外关闭习惯。
3. **UI 排版**：375 面板居中完整、无遮挡；1280×800 面板样式与层级不变（遮罩不显示、overlay 保持 10），点框外正常关闭回首页，无回归。范围外既有现象：375 顶栏 `Samat` 裁切、顶部「A wider view…」横屏提示压住 Calm 卡片；另观察到 Honesty 完成后弹出的桥接提示「Welcome back. Yin is awake…」顶部同样被 TODAY 卡片压住一点（属 `HonestyBridgeCtaUI`，非本刀面板，未改）。
4. **结论**：**可接受**（就本刀 Honesty 面板目标而言）。模拟测试 ≠ 人工已验，待 Armstrong 人工验收。
