---
ledger: 触屏端（@media (hover: none)）面板标题栏悬停 ? 帮助按钮一直 opacity: 0 不可见、不可点
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/panel-hover-help-touch-visible

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `5835bb6b`（派单时写的 `b353c3a0` 之后 develop 又合入了 #2139、#2142，本刀基于 fetch 后的最新 `origin/develop`）。一 PR 一事：只改 `featurePanelHoverHelp` 共用样式里 `?` 在触屏下的可见性；未动 Sign in 层级、Reflection、顶栏、`ISSUE_LEDGER.md`。

## 根因

- `src/ui/featurePanelHoverHelp.js` 的共用样式把 `.ft-feature-panel-hover-help` 默认设为 `opacity: 0; pointer-events: none`，只有宿主 `:hover` 或 `?` 自身 `:focus-visible` 时才 `opacity: 1; pointer-events: auto`。
- 触屏设备没有悬停，`:hover` 不会稳定触发，所以面板打开后标题栏 `?` 一直透明且 `pointer-events: none`，用户看不到也点不到帮助入口。
- 所有面板（Practice marks、Yin's Collections、Quiet Together、My circle、Honesty、Contract、Email restore、My Practices、companion mode）和首页 Calm / Today 卡片共用这一份样式。

## 改动

- `src/ui/featurePanelHoverHelp.js`：在共用样式末尾追加
  ```css
  @media (hover: none) {
    .ft-feature-panel-hover-help { opacity: 1; pointer-events: auto; }
  }
  ```
  触屏下 `?` 不需悬停即清晰可见、可点。桌面（`hover: hover`）不命中该媒体查询，仍默认隐藏、宿主悬停或 `?` 键盘聚焦时淡入。
- 对照 Calm 卡片：Calm 卡片的 `?` 也是通过 `mountFeaturePanelHoverHelp` 挂载、用同一 class，仓库里原本**没有**单独的 Calm 触屏常显规则（Calm 的 `?` 在触屏下同样 `opacity: 0`）。因此本刀在共用样式上加触屏常显，Calm / Today 卡片与各面板的 `?` 行为一致。
- `src/ui/featurePanelHoverHelp.test.js`：新增 2 条回归单测——触屏媒体查询内 `?` 为 `opacity: 1; pointer-events: auto`；桌面默认 `opacity: 0; pointer-events: none` 与宿主 `:hover` / `:focus-visible` 淡入保留，且媒体查询之外没有无条件常显。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/featurePanelHoverHelp.test.js` | 21/21 通过（含新增 2 条） |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标 / 触屏点击测试（`http://127.0.0.1:5185/?product=1`，Playwright Chromium，CDP `Page.captureScreenshot`）

截图目录：`/workspace/verify-panel-hover-help-touch/`

打开路径：宽屏 `⋯` 菜单 → Records → Practice marks；375 点底部抓手打开 Sit options → 触屏上滑 → Practice marks。面板为 Practice marks（标题栏 `?`，文章 `HELP-BADGE-NOT-COIN`）。

| 截图 | 实测 |
|---|---|
| `01-touch-375-panel-open-help-visible.png` | 375×812，`hasTouch: true, isMobile: true`；`matchMedia('(hover: none)').matches === true`，`(pointer: coarse)` true。Practice marks 面板打开，标题栏右侧 `?` 不需悬停即清晰可见：computed `opacity: 1`、`pointer-events: auto`，rect x 310 / y 332.7 / 22×22，`elementFromPoint` 命中自身。首页 Calm `?`（opacity 1 / auto）、Today `?`（opacity 1 / auto）同样常显。无 Lab 面板。 |
| `02-touch-375-help-clicked.png` | 真实触屏轻触该 `?`：Help Center 打开（`#help-center` display block），显示文章 “Badges are not focus coins”（Practice marks 对应文章）。 |
| `03-desktop-1280-panel-before-hover.png` | 1280×800 鼠标端；`matchMedia('(hover: hover)').matches === true`，`(hover: none)` false。面板打开、鼠标未在面板上：`?` computed `opacity: 0`、`pointer-events: none`，截图中标题栏右侧看不到 `?`。 |
| `04-desktop-1280-panel-after-hover.png` | 鼠标移入面板标题栏：宿主 `:hover` true，`?` `opacity: 1`、`pointer-events: auto`，淡入可见，位置与标题同一行右侧，无重叠。 |
| `05-desktop-1280-help-clicked.png` | 鼠标点击 `?`：Help Center 打开，显示 “Badges are not focus coins”。 |

console error / pageerror：0。

## 4 维度结论

1. **Bug**：本刀目标已修复。触屏 375×812（`hover: none`）打开 Practice marks 面板后标题栏 `?` 常显且可轻触打开对应帮助文章；桌面 1280×800 仍默认隐藏、悬停淡入、点击正常。未发现本刀引入的新 bug。
2. **体验**：触屏用户现在能直接看到并点到面板帮助入口，不再需要“碰运气”触发悬停；桌面保持原来的干净外观。可接受。
3. **UI 排版/样式**：`?` 为 22×22 圆钮，位于标题行右端，触屏常显后未挤动标题、未与 Close 按钮重叠。375 顶栏品牌仍显示为 “Samat…”（既有问题，属顶栏修复线）；375 首页老虎形象与 “Whenever you are ready.” 重叠（既有，非本刀）。宽屏 Where 卡片底部同意行裁切属另一分支 `fix/wide-where-card-bottom-clip`。
4. **是否可接受**：就本刀范围（触屏下面板标题栏 `?` 可见可点、桌面悬停行为不变）而言，**可以接受**。模拟测试不等于账本人工验收已通过，未标已验。
