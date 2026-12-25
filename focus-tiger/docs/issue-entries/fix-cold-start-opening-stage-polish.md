---
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/cold-start-opening-stage-polish · 冷启动开场舞台宽屏底部浅色细边

基线：`origin/develop` `391963d6b`。来源：2026-12-25 batch6 四条核心链路走查 `1440×900` 截图 `01-cold-start-opening-stage.png`：开场舞台底部露出约 10px 浅色细边；右侧小老虎缎带边缘呈竖直硬切。未 push、未开 PR、未合，不标已验。

## 根因

- **底部 10px 浅色细边**：宽屏首页会给 `<body>` 加上 `ft-wide-home-ctas`（`WideIdleMoreMenu.js` 按 showHome 切换）。该类的样式 `.ft-wide-home-ctas { display: flex; flex-direction: column; gap: 10px; … }` 本意是给首页 CTA 容器用，但同名 class 也落在 `body` 上，于是 `body` 变成纵向 flex、gap 10px。`body` 的两个在流子元素是 `#app` 与 `#ft-home-v2-center`（高度 0），两者之间多出 10px flex gap，`#app`（`height: 100%`，可收缩）被压到 890px（视口 900）。深夜场景变暗（`html[data-ft-night-dim='1'] #app { filter: brightness(0.9) }`）只压暗 `#app`，且 `filter` 让 `#app` 成为 fixed 后代（含 `#sprite-overlay`）的包含块，所以 `#app` 以下 890–900px 露出未压暗的 `body` 底色 `#e8e6e1`，形成浅色细边。实测：`#app` 高 890、`body` gap 10px、底边像素 (232,230,225) 对舞台 (209,207,203)。
- **右侧缎带竖直硬切**：不是布局裁切。开场第一拍 `starlight-cloak-wake` 的 frame_001–frame_060 中，右侧披风/缎带本身就画到 PNG 右边界（1056px）并被素材边界截断，右边界像素 alpha 为 255；左侧缎带则自然收成尖角。页面上精灵完整显示（object-fit: contain，整帧右边界落在屏幕 x≈1070，右侧仍有约 370px 空白），没有任何容器裁掉它。历史版本（b144105a7 / f4084ca30 / a516223e8 / 75aeedf45）同样在右边界截断。CSS 无法补回素材里不存在的像素，本刀未改素材，留给 PO / 美术决定是否重出带完整右侧缎带的帧。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/ColdStartOpeningStageUI.js` | 注入样式新增 `body.ft-opening-stage-active.ft-wide-home-ctas { gap: 0; }`：仅在开场舞台激活期间去掉 body 上的 10px flex gap，`#app` 恢复铺满视口；舞台关闭移除 `ft-opening-stage-active` 后恢复原样。不改文案、不改三拍流程与 Skip/Esc 逻辑。 |
| `focus-tiger/src/ui/ColdStartOpeningStageUI.test.js` | 新增 1 条定向单测：源码与注入样式含上述规则，且 `WideIdleMoreMenu.js` 仍以 `ft-wide-home-ctas` 标记 body。 |
| `focus-tiger/docs/issue-entries/fix-cold-start-opening-stage-polish.md` | 本记录。 |

未改 `WideIdleMoreMenu.js`、精灵素材、`ColdStartGoalCardUI.js`、`WhySamatiaDeckUI.js`、`coldStartGoalGate.js`、`PathStepGuideDisclosure.js`、`ConfideToYinUI.js`、`customRitualShareReceive.js`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 浏览器复验（Vite dev，`/?product=1`，`1440×900`，深夜变暗开启，停在 starlight-cloak-wake frame_041 缎带展开帧）

- 修复后 `#app` 高度 900，body gap 0px；截图底边 y=884–899 全部为舞台色 (209,207,203)，10px 浅色细边消失。
- 右侧缎带仍为竖直硬切（素材本身截断），与修复前一致。
- 截图：`/workspace/review-shots/2026-12-25-opening-stage-polish/after-1440x900.png`。

## 遗留

- 右侧缎带裁切需美术补素材（或 PO 决定接受现状）。
- 同一 body gap 在开场结束后的首页同样存在：`02-after-opening-enter.png` 底边 890–899 也是 (232,230,225)。本刀按范围只在开场舞台期间处理，首页底边细边未动。
