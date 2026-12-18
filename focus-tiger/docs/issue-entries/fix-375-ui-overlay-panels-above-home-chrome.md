---
ledger: 375 窄屏 #ui-overlay 三块练习面板（Guided Meditation / Ground Exercise / A moment to notice）被首页卡片与底部 CTA 遮挡穿刺
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-ui-overlay-panels-above-home-chrome（Wave 6 - A）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `87faf838`。

## 现象
- 375×812 `/?product=1` 从顶栏 `⚙`（Sit options）分别打开 `Guided Meditation`、`Ground Exercise`、`A moment to notice`（Daily Noticing）时，三块暖米玻璃面板及背后遮罩整体被首页左栏卡片（`TODAY` / `Calm`）与底部 `Begin Practice` / 三球穿刺遮挡，点击易误触背后首页 CTA。

## 根因
- 三个组件均在 `main.js` 中挂载至 `#ui-overlay`（`z-index: Z.UI_OVERLAY = 10`），即使面板自身使用 `Z.GLASS_CARD`（18）、遮罩使用 `Z.OVERLAY_DIM`（17），也受限于 `#ui-overlay` 的 `z-index: 10` 层叠上下文。
- 在 375 手机档（`body.ft-home-layout-v2.ft-home-v2-phone`）下，`#ft-home-v2-left` 为 `Z.CLUSTER`（12），`#ft-narrow-home-begin-practice` / `#ft-narrow-home-ctas` / `#ft-narrow-home-idle-greeting` 为 `Z.DOCK`（16），`#ft-narrow-idle-shell` 为 `Z.NARROW_SHELL`（30），全部压在 `#ui-overlay`（10）之上。

## 改动（仅三块组件自身 + 单测 + 过程记录）
- `focus-tiger/src/ui/GuidedMeditationUI.js`
  - 新增 `guidedMeditationNarrowLayerCss()`：补齐 `.guided-meditation[hidden] { display: none !important; }`；在 `@media (max-width: 479px)` 且 `body.ft-home-layout-v2.ft-home-v2-phone:has(#guided-meditation:not([hidden]))` 时将 `#ui-overlay` 抬升至 `Z.JOURNEY_LOG_DIM`（31，高于左栏 12、首页 CTA 16 与窄屏壳 30，低于 48px 手机顶栏 `Z.NARROW_STAGE` 32），同时为 `#guided-meditation` 设置顶栏安全避让 `top: calc(env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px))` 与底部留白；关闭恢复 `hidden` 后 `:has()` 自动失配，`#ui-overlay` 回到 10。
- `focus-tiger/src/ui/GroundExerciseChoiceUI.js`
  - 新增 `groundExerciseChoiceNarrowLayerCss()`：补齐 `.ground-exercise-choice[hidden] { display: none !important; }`；在 `@media (max-width: 479px)` 且 `body.ft-home-layout-v2.ft-home-v2-phone:has(#ground-exercise-choice:not([hidden]))` 时将 `#ui-overlay` 抬升至 `Z.JOURNEY_LOG_DIM`（31），并补充 `max-height` 与 `overflow-y: auto` 防止小屏裁切。
- `focus-tiger/src/ui/DailyNoticingUI.js`
  - 新增 `dailyNoticingNarrowLayerCss()`：补齐 `.daily-noticing-card[hidden] { display: none !important; }`；在 `@media (max-width: 479px)` 且 `body.ft-home-layout-v2.ft-home-v2-phone:has(#daily-noticing-card:not([hidden]))` 时将 `#ui-overlay` 抬升至 `Z.JOURNEY_LOG_DIM`（31），并补充 `max-height` 与 `overflow-y: auto`。
- 三个组件均保留既有暖米玻璃材质（`createGlassCard` / `GLASS_FILL`）及全屏模糊遮罩（`createOverlayBackdrop`），全部使用 `Z.*` 规范 token，无硬编码 z-index 数字。
- 新增单测 `focus-tiger/src/ui/uiOverlayPanels375Stacking.test.js`（7 条断言）。
- 未触碰 `main.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`NarrowIdleShell.js`、`QuietTogetherPanelUI.js`、`FocusCirclePanelUI.js`、`ISSUE_LEDGER.md`。

## 闸门校验
- 相关单测 `node --test`：`uiOverlayPanels375Stacking.test.js` + `GuidedMeditationUI.test.js` + `GroundExerciseChoiceUI.test.js` + `DailyNoticingUI.test.js` + `DailyNoticingUI.m30.test.js` + `glassCardVisualGuardrail.test.js` = 18/18 通过。
- `npm run check:z-index` OK（82 fixed-layer files）；`npm run check:z-index-literals` OK（0 remaining raw hits，8/8）；`npm run check:z-index-tokens` OK（38 vars match Z，2/2）。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过（已立即删除 `focus-tiger/dist/`）。

## 双端模拟鼠标点击实测（小写 `/?product=1`，端口 5213）
截图目录 `/workspace/verify-375-ui-overlay-panels/`（均已亲眼 `Read` 核图）：
- `375-guided-meditation.png`、`375-ground-exercise.png`、`375-daily-noticing.png`、`375-closed-home.png`
- `1280-guided-meditation.png`、`1280-ground-exercise.png`、`1280-daily-noticing.png`

### 4 维度测试结论
1. **Bug**：未发现残余 bug。375 打开三块面板时 `#ui-overlay` 计算值均为 `31`，`elementFromPoint` 校验全部主按钮与 `Close`/`Skip for today` 命中自身，原被穿刺的 `#ft-narrow-home-begin-practice` 与 `#ft-home-v2-left` 坐标点均由面板或模糊遮罩拦截（`hitsSelf: false`）；点击关闭后三块面板均恢复 `hidden: true`、`#ui-overlay` 回到 `10`、`Begin Practice` 完整恢复可点（`hitsSelf: true`）。1280 打开三块面板时 `#ui-overlay` 保持 `10`、关闭恢复正常。无 Lab 调试面板，375 与 1280 核心路径 0 console/pageerror。
2. **体验**：三块练习面板在 375 均以清晰模态玻璃卡呈现，柔和模糊遮罩完全隔离背后首页卡片与按钮，不再有误触 `Begin Practice` 的风险，关闭后即时回到首页待机态。
3. **UI 排版与样式**：375 下 `Guided Meditation` 上沿起于 `y=56px` 完整避开 48px 顶栏，`Ground Exercise` 与 `A moment to notice` 居中留白舒适无裁切，原有暖米玻璃材质保持不变；1280 宽屏三块面板布局与视觉零回归。
4. **可接受性**：就目前模拟测试效果而言**可以接受**，可进入收包与人工验收（模拟测试 ≠ 人工已验，待 Armstrong 人工确认）。
