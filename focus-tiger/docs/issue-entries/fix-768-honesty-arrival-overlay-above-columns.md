---
ledger: 768 窄平板 Honesty Check-in / Arrival Practice 面板被左右两栏（z12）夹切遮挡
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/768-honesty-arrival-overlay-above-columns（Wave 7 - A）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `87faf838b6a380f737643134c88e61434076db81`。

## 现象
- `768×1024` 窄平板（home v2 tablet 档，480–899px）打开 `#honesty-check-in` 或 `#arrival-practice` 时，面板左右边缘被左右两栏卡片（`TODAY` / `Practice log` 等）压住、截断。

## 根因
- 两块面板都挂在 `#ui-overlay`（`z-index: 10`）内，自身 `z-index: 15` 无法越出 overlay 的层叠上下文。
- tablet 档 `#ft-home-v2-left` / `#ft-home-v2-right` 是 body 直属、`z-index: 12`（`Z.CLUSTER`），因此压在整个 `#ui-overlay` 之上。
- 与 375 Honesty 面板已采用的做法同类（面板挂载期间抬升 `#ui-overlay`）。

## 改动（仅两块面板自身组件）
- `focus-tiger/src/ui/HonestyCheckInUI.js`
  - 在 `honestyNarrowLayerCss()` 追加 `@media (min-width: 480px) and (max-width: 899px)`：`body.ft-home-layout-v2.ft-home-v2-tablet:has(#honesty-check-in) #ui-overlay` 抬到 `Z.JOURNEY_LOG_DIM`（31，高于两栏 12 与 dock 16）；tablet 档显示 `#honesty-check-in-backdrop`（从顶栏下方 48px 起铺满，`Z.WITNESS` 14，低于面板 15），拦截背后首页控件误触；面板加 `max-height` + `overflow-y: auto`。
  - 既有 375 规则原样保留。
- `focus-tiger/src/ui/ArrivalPracticeUI.js`
  - 新增 `arrivalTabletLayerCss()`，在 `_ensureRoot()` 注入：同一 tablet 媒体查询与 `:has(#arrival-practice)` 下把 `#ui-overlay` 抬到 `Z.JOURNEY_LOG_DIM`（31）；面板加 `max-height` + `overflow-y: auto`。
- 面板关闭即从 DOM 移除，`:has()` 不再匹配，`#ui-overlay` 自动回落。
- 新增单测 `focus-tiger/src/ui/honestyArrival768Stacking.test.js`（4 条）。
- 全部使用 `Z.*` 常量；未碰 `GuidedMeditationUI.js`、`DailyNoticingUI.js`、`GroundExerciseChoiceUI.js`、`homeLayoutV2TopBar.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`main.js`、`ISSUE_LEDGER.md`。

## 闸门
- 相关单测 `node --test`：新增 4 条 + `narrowHonestyPanelZIndex375` + `honestyChoiceButtonChrome` + `ArrivalPracticeUI.f16` + `glassCardVisualGuardrail` + `core/ArrivalPractice` + `core/HonestyCheckInController` = 34/34 通过。
- `check:z-index` OK；`check:z-index-literals` OK（raw hits 0）；`check:z-index-tokens` OK。
- `audit:entry-signal-lint` OK；`docs:check` OK；`npm run build` 通过（随后删除 `dist/`）。

## 模拟鼠标点击实测（`/?product=1`，端口 5215；指标在 `vite preview` 构建产物上采集）
截图目录 `/workspace/verify-768-honesty-arrival/`：
- `768-honesty-open.png`、`768-arrival-open.png`、`768-closed-home.png`
- `375-honesty-open.png`、`375-arrival-open.png`
- `1280-honesty-open.png`、`1280-arrival-open.png`
- `metrics.json`

| 视口 | 面板 | 打开时 #ui-overlay | 面板 top | 左右边缘 / 按钮 elementFromPoint |
|---|---|---|---|---|
| 768×1024 | Honesty | 31（两栏 12） | 579 | 全部命中面板自身；3 个时长选项命中自身 |
| 768×1024 | Arrival | 31（两栏 12） | 681 | 全部命中面板自身；6 个 Notice 选项命中自身，点 `Okay` 正常进入下一步 |
| 375×812 | Honesty | 31 | 265 | 全部命中面板自身 |
| 375×812 | Arrival | 10（既有） | 374 | 全部命中面板自身，点 `Okay` 正常 |
| 1280×800 | Honesty | 10（既有） | 348 | 全部命中面板自身 |
| 1280×800 | Arrival | 10（既有） | 457 | 全部命中面板自身，点 `Okay` 正常 |

关闭后：面板从 DOM 移除；`#ui-overlay` 在「Today's direction options」提示条仍显示时为 15（该提示条自身既有规则 `Z.PANEL`），点掉提示条后回到 10；`Begin Practice` 命中自身、首页可正常点击。三端均无 Lab 面板。

### 4 维度结论
1. **Bug**：768 下两块面板打开时 `#ui-overlay` 抬到 31，左右边缘与全部主按钮 `elementFromPoint` 均命中面板自身，不再被左右两栏夹切；顶部远低于 48px 顶栏；关闭后恢复。375 Honesty 保持 31，375 Arrival 与 1280 保持既有层级且命中正常，无回归。768 有 1 条资源 404 的 console error（静态资源，非本刀改动引入的脚本错误），无 pageerror。
2. **体验**：768 下 Honesty 背后出现轻柔变暗遮罩，背后卡片不再可误触；Arrival 为轻量气泡，选项可直接点选；关闭后首页恢复可点。
3. **UI 排版与样式**：768 两块面板居中完整、暖米玻璃材质不变；关闭态首页左栏底部 `Practice Paper` 截断、`Begin Practice` 偏椭圆为扫盘已记录的既有 P1，非本刀范围。375 Arrival 截图中 `Stressed` 标签右侧略贴边，为既有窄屏排版，非本刀引入。
4. **结论**：**可接受**（就本刀两块面板目标而言）。模拟测试 ≠ 人工已验，待 Armstrong 人工验收。
