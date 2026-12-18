---
ledger: 375-practice-marks-panel-visible
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-practice-marks-panel-visible

本支：修复 375×812 窄屏从 `Sit options` 打开 `Practice marks`（`#practice-marks-panel`）后面板不可见 / 层级偏低及缺少 Esc 关闭的问题。

## 根因

1. `PracticeMarksPanelUI.js` 原本把 backdrop 设为 `Z.PANEL`（15）、面板本体设为 `Z.PANEL + 1`（16，即使经 `glassCardDeck` 抬到 `Z.GLASS_CARD_FRONT` 19 仍低于 `Z.NARROW_SHELL` 30），在 375 窄屏下低于窄屏壳与多处首页层。
2. `.practice-marks-panel` 声明了 `display: flex` 但未覆盖 `[hidden] { display: none !important; }`，关闭态仍保留布局盒；且打开依赖 `opacity 0 -> 1` 的 220ms 过渡，叠加窄屏抽屉 `requestAnimationFrame` 关闭时序，在窄屏打开瞬间易呈现不可见或半透明残影。
3. 缺少 `Escape` 键关闭及快速重开时的关闭定时器清理。

## 改动

- `focus-tiger/src/ui/PracticeMarksPanelUI.js`：
  - backdrop 加上类名 `practice-marks-panel__backdrop`，默认层改用标准 `Z.OVERLAY_DIM`（17），面板默认层用 `Z.GLASS_CARD`（18），保持宽屏 `@media (min-width: 480px)` 布局与玻璃材质（`GLASS_FILL`）不变。
  - 增加 `.practice-marks-panel[hidden] { display: none !important; }` 与 `overflow-y: auto`。
  - 在 `@media (max-width: 479px)` 将 backdrop 抬至 `Z.JOURNEY_LOG_DIM`（31，高于 `Z.NARROW_SHELL` 30）、面板抬至 `Z.NARROW_STAGE`（32，带 `!important` 压过 `glassCardDeck` 内联 z-index 19），并关闭 phone 端打开过渡延迟（`transition: none`），确保点击后立即可见、不裁切。
  - 新增 `Escape` 键关闭与 `_closeTimer` 清理。
- `focus-tiger/src/ui/PracticeMarksPanelUI.375Visibility.test.js`：新增单测覆盖 375 phone band 层级、`[hidden]` 隐藏、宽屏布局保留与 `Escape`/定时器清理。

## 命令验证

- `node --test src/ui/PracticeMarksPanelUI.test.js src/ui/PracticeMarksPanelUI.375Visibility.test.js src/ui/practiceMarksHomeV2Records.test.js`：7/7 通过
- `npm run check:z-index` / `check:z-index-literals` / `check:z-index-tokens`：全绿
- `npm run audit:entry-signal-lint`：全绿
- `npm run docs:check`：全绿（含 `[glass-card-roots]`）
- `npm run build`：构建成功（测完已立即删除 `dist/`）

## 模拟鼠标点击浏览器测试（`/?product=1`，Headless Chromium + SwiftShader）

截图目录：`/workspace/verify-375-practice-marks-panel-visible/`（`375-open.png`、`375-closed.png`、`1280-open.png`、`1280-closed.png`），均已逐张目检；全程 0 console error、0 pageerror、无 Lab 调试面板。

- **Bug**：未发现残余 bug。375×812 从 `⚙` → `Practice marks` 打开后，`#practice-marks-panel` 立即完整可见（`rect: [24, 311, 327, 189]`, `opacity: 1`, `z-index: 32`, backdrop `z-index: 31`），`elementFromPoint` 命中面板与 `Close` 按钮；点 `Close`、按 `Escape`、点面板外背景均可关闭（`hidden: true, display: none`），关闭后首页卡片、`Begin Practice` 与底部三球完整恢复。1280×800 从 `⋯` → `Practice marks` 打开（`rect: [896, 96, 360, 189]`, `z-index: 19`, backdrop `z-index: 17`）及三种关闭路径均正常、无回归。
- **体验**：点击响应干脆无闪隐，关闭出口清晰（`Close` 按钮 / 点外背景 / `Escape`），窄屏无卡死或找不到退出入口问题。
- **UI 排版**：375 居中玻璃卡无裁切、背景柔和虚化且顶栏清晰保留在最上层，横屏提示卡被正常压在遮罩之下；1280 右上玻璃卡位置、圆角、文案换行与按钮对齐正常。
- **可接受性**：就模拟浏览器测试效果而言可以接受，建议纳入 Wave 5 交付待人工验收（模拟测试不等于账本人工验收，未标已验）。
