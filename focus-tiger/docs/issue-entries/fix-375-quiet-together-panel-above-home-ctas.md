---
ledger: 375 窄屏 Sit options 面板压盖修复（Wave 6 - B）：Quiet together worldwide & Focus Circle 抬升至首页 CTA 之上
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-quiet-together-panel-above-home-ctas

## 问题根因（基于 `origin/develop` `87faf838`）

- `focus-tiger/src/ui/QuietTogetherPanelUI.js`（`Z.DOCK = 16`）与 `focus-tiger/src/ui/FocusCirclePanelUI.js`（`Z.DOCK = 16`）均挂载在 `document.body` 且通过 `createGlassCard({ deck: true })` 接入 `glassCardDeck.js`（行内写入 `Z.GLASS_CARD = 18` / `Z.GLASS_CARD_FRONT = 19`），低于 375 窄屏首页 `#ft-narrow-idle-shell`（`Z.NARROW_SHELL = 30`）。
- 导致 `375×812` 下打开 `Quiet together worldwide` 时被首页底部 `Whenever you are ready.`、`Begin Practice` 及三球直接穿刺压盖；打开 `Focus Circle`（My circle）时在 `Sit options` 抽屉收起过渡帧也会闪穿 `Begin Practice`。

## 本刀改动（严格隔离）

- `focus-tiger/src/ui/QuietTogetherPanelUI.js`：在 `@media (max-width: 479px)` 下增加 `body.ft-home-layout-v2.ft-home-v2-phone .quiet-together-panel { z-index: ${Z.NARROW_STAGE} !important; }`（`32`，压过 `Z.NARROW_SHELL = 30` 与 `glassCardDeck.js` 行内 `18/19`）；桌面端基础层级保持 `Z.DOCK` 不变。该面板本身无 backdrop。
- `focus-tiger/src/ui/FocusCirclePanelUI.js`：在 `@media (max-width: 479px)` 下增加 `body.ft-home-layout-v2.ft-home-v2-phone .focus-circle-panel { z-index: ${Z.NARROW_STAGE} !important; }`；桌面端基础层级保持 `Z.DOCK` 不变。该面板本身无 backdrop。
- `focus-tiger/src/ui/quietTogetherFocusCircleZIndex.test.js`：新增回归单测，覆盖两面板 375 phone 抬升规则使用 `Z.NARROW_STAGE !important`（高于 `Z.NARROW_SHELL` / `Z.GLASS_CARD_FRONT` / `Z.DOCK`）、桌面端保持 `Z.DOCK` 且无裸数字 z-index。
- 未碰 `NarrowIdleShell.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`GuidedMeditationUI.js`、`GroundExerciseChoiceUI.js`、`DailyNoticingUI.js`、`ISSUE_LEDGER.md`。

## 小写 `/?product=1` 双端模拟点击核图结论（2026-12-18）

> 说明：以下为模拟人工鼠标点击浏览器测试结论，**不等于账本人工验收已通过**，本项保持「跟进中」。

核图路径（`/workspace/verify-375-quiet-together-panel/`）：
- `375×812`：`375-quiet-together-open.png`、`375-quiet-together-closed.png`、`375-focus-circle-transition.png`、`375-focus-circle-open.png`、`375-focus-circle-closed.png`
- `1280×800`：`1280-quiet-together-open.png`、`1280-focus-circle-open.png`

四维度结论：
1. **有没有 Bug**：未发现本刀相关 Bug。`375×812` 下 `Quiet together worldwide` 打开后完全覆盖在 `Whenever you are ready.`、`Begin Practice` 与三球之上，零穿刺；`Focus Circle`（My circle）在抽屉收起过渡帧与展开稳定态均完全压过抽屉与 `Begin Practice`，零闪穿；点击 `Close` 后两面板均干净关闭回首页，无残留遮罩。`1280×800` 宽屏两面板正常打开、层级无回归。
2. **体验问题**：无新增体验问题。375 下文案、勾选框、输入框与 `Close` 按钮均清晰可点，不再被首页 CTA 干扰。
3. **双端 UI 排版/样式**：`375×812` 毛玻璃卡片边缘干净，背景首页按钮仅以柔和磨砂透底而不穿刺前景；`1280×800` 宽屏居中卡片样式、留白与排版保持原样无异常。
4. **就目前效果是否可接受**：就本刀 375 面板层级修复目标而言**可接受**，待后续合入 develop 并由人工验收确认。
