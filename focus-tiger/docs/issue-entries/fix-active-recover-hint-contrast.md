---
ledger: 坐禅中「Feeling stuck? Tap Yin to Recover」对比度优化
kind: fix
status: 待人工测试
updated: 2026-12-26
---

# 坐禅中 Recover 幽灵提示：补暖纸毛玻璃胶囊衬底

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支 `fix/active-recover-hint-contrast` 基于 `origin/develop` `beb3313ae45aabbf5a8da9f70ecd5aeb6e5fdae8`。

## 问题

2026-12-25 坐禅走查图中，Focusing 态的 `Feeling stuck? Tap Yin to Recover`（`src/ui/ActiveRecoverAnchorUI.js`，`[data-testid="active-recover-hint"]`）是深色裸字，直接叠在小老虎灰袍纹理上，对比度偏低、不易辨认。2026-08-23 已把提示抬到微光带并把 alpha 提到 0.78，但袍面纹理仍会干扰笔画。

## 修复

只改 `ActiveRecoverAnchorUI.js` 内注入的样式：

- 提示加一层克制的暖纸毛玻璃胶囊：背景 `rgba(255, 252, 245, 0.82)`，`backdrop-filter: blur(10px) saturate(1.05)`，圆角 `999px`，细边 `1px solid rgba(120, 96, 64, 0.16)`，轻阴影，内边距 `4px 12px`，`width: max-content` 让胶囊贴合文字。
- 文字由 `rgba(62, 46, 32, 0.78)` 加深到 `rgba(62, 46, 32, 0.9)`，保留原有柔和文字光晕。
- 文案、位置（`top: 50%`、水平居中）、`pointer-events: none` 均不变；提示仍点击穿透到下方 `__hit`，点击区域不变。
- 未新增 `position: fixed`，未改 `Z_INDEX.md`、`index.html`、语言文件。

## 验证

- 定向单测：`ActiveRecoverAnchorUI.test.js`（新增 2 例锁胶囊样式、点击穿透与 hit 几何）+ `activeRecoverAnchorExecutable.test.js`，全部通过。
- Playwright（Vite dev，端口 5193，1440×900，`/?product=1&sessionMinutes=5`）：Sit with Yin → Sit & Breath → Calm → Reading → Here & Now 进入 Focusing。计算样式：背景 `rgba(255, 252, 245, 0.82)`、`blur(10px) saturate(1.05)`、圆角 `999px`、`pointer-events: none`；提示矩形完全落在 hit 区域内，提示中心与 hit 中心的 `elementFromPoint` 都是 `active-recover-hit`；除自身 hit 外没有与相邻控件或文字重叠；页面 0 报错。截图：`/workspace/review-shots/2026-12-26-recover-hint-contrast/after-1440x900.png`。
- `test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 见交付回报。
- 不标已验，不替 Armstrong 拍板。
