---
ledger: 375 窄屏 Honesty 完成后的桥接提示 HonestyBridgeCtaUI（Welcome back. Yin is awake…）顶部被 TODAY 左栏卡片压住
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-honesty-bridge-cta-zindex（Wave 3 - E）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `1e3c9abe`。

## 现象
- 375×812 走完 Honesty（`Five moments with Yin` → `A brief moment (~10m)` → 呼吸引导结束）后弹出桥接提示 `HonestyBridgeCtaUI`（`Welcome back. Yin is awake.` / `Want to sit for a bit now too?` / `Yes` `No`），其顶部被左栏 `TODAY` 卡片压住一点。
- 修复前证据：上一刀记录 `fix-375-honesty-panel-zindex.md` 中观察到的 `/workspace/retest-375-honesty-panel-zindex/375x812-05-after-honesty-complete.png`。

## 根因
- `#honesty-bridge-cta` 挂在 `#ui-overlay`（`z-index: 10`）内，自身 `Z.GLASS_CARD`（18）无法越出 overlay 的层叠上下文。
- 手机档 `#ft-home-v2-left` 是 body 直属、`z-index: 12`，高于整个 `#ui-overlay`，因此左栏 `TODAY` 卡片会盖住桥接卡片顶部；下方 `#ft-narrow-idle-shell` 为 `z-index: 30`，同样高于 overlay。
- 与 `HonestyCheckInUI` 面板（Wave 3 - C）同类根因。

## 改动（仅 HonestyBridgeCtaUI 自身组件）
- `focus-tiger/src/ui/HonestyBridgeCtaUI.js`
  - 新增 `honestyBridgeNarrowLayerCss()`：仅在 `@media (max-width: 479px)` 且 `body.ft-home-layout-v2.ft-home-v2-phone:has(#honesty-bridge-cta)` 时，把 `#ui-overlay` 抬到 `Z.JOURNEY_LOG_DIM`（31，高于左栏 12 与窄屏 idle shell 30，低于手机顶栏 32）；卡片移除后 `:has()` 不再匹配，overlay 自动回到 10。
  - 卡片创建时同时挂 `#honesty-bridge-cta-backdrop`（手机档全屏、`Z.WITNESS` 14，位于卡片 18 之下），轻微变暗背景并拦截下方首页按钮误触；卡片销毁时一并移除。宽屏下遮罩 `display: none`，宽屏 overlay 不抬升。
  - 全部使用 `Z.*` 常量。
- 新增 `focus-tiger/src/ui/narrowHonestyBridgeCtaZIndex375.test.js`（3 条回归）。
- 未碰 `HonestyCheckInUI.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`TigerReflectionMoment.js`、`ISSUE_LEDGER.md`。

## 闸门
- 相关单测 `node --test`：新增 3 条 + `HonestyBridgeCtaController` + `HonestyCheckInController` + `homeLayoutV2DesignFreezeSkeleton` + `homeLayoutV2ResponsiveZIndexFix` = 31/31 通过。
- `npm run check:z-index` OK；`check:z-index-literals` OK；`check:z-index-tokens` OK。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过（随后已删 `dist`）。

## 模拟鼠标点击实测（`/?product=1`，端口 5199）
截图目录 `/workspace/retest-375-honesty-bridge-cta-zindex/`：
- `375x812-01-bridge-cta-open.png`、`375x812-02-bridge-cta-closed.png`
- `1280x800-01-bridge-cta-open.png`、`1280x800-02-bridge-cta-closed.png`

流程：375 点 `Five moments with Yin` → `A brief moment (~10m)` → 等呼吸引导结束出现桥接卡片 → 点 `No` 关闭；1280 经顶栏 `⋯` → `Honesty Check-in` → `A brief moment (~10m)` → 桥接卡片 → `No`。

### 4 维度结论
1. **Bug**：375 桥接卡片出现时 `#ui-overlay` 为 31，卡片矩形 [24, 444, 327, 125]；`elementFromPoint` 在卡片上沿、`Welcome back. Yin is awake.` 文字行、左上/右上角、中部以及 `Yes` / `No` 按钮中心全部命中卡片自身，未被 `TODAY` 卡片遮挡，全部在 0..375 × 0..812 内。下方首页快捷按钮命中点为遮罩，不会误触。点 `No` 后卡片与遮罩移除，overlay 回到 10，首页快捷按钮恢复可点。1280 桥接卡片 overlay 保持 10、遮罩 `display: none`，各命中点均为卡片自身，点 `No` 正常关闭并恢复 `Begin Practice`。全程 0 console/page 错误，无 Lab 面板。
2. **体验**：375 桥接卡片以轻微变暗的背景呈现，文字与 `Yes` / `No` 清晰可读可点；`No` 可干净关闭回到首页。
3. **UI 排版**：375 卡片完整、圆角上沿清晰，无遮挡；背景变暗程度轻微，不影响阅读。范围外既有现象：375 顶部「A wider view…」横屏提示与「Try touching or tapping Yin's head」气泡叠在 `TODAY` 卡片一带；1280 关闭后顶部出现 Practice Study 提示卡；375 关闭后 `Whenever you are ready.` 仍与坐垫有少量交叠（前刀范围）。均未改。
4. **结论**：**可接受**（就本刀桥接卡片层级目标而言）。模拟测试 ≠ 人工已验，待 Armstrong 人工验收。
