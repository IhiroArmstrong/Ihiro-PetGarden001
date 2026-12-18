---
ledger: 宽屏与平板（1280×800 / 768×1024）点右栏 Thought Drop 后 ConfideToYinUI 面板缺 .is-visible 不可见且点击穿透
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/confide-thought-drop-panel-visible（Wave 9-A）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `87faf838`。

## 现象
- 在 `/?product=1` 的 `1280×800` 与 `768×1024` 点击右栏 `#ft-home-v2-skeleton-right-thought-drop` 打开 Thought Drop 时，`#confide-to-yin-card` 的 `hidden` 变为 `false` 并渲染了同意页内容，但根节点 `.confide-to-yin` 长时间缺少 `.is-visible` class，停留在 `opacity: 0`、`pointer-events: none`，导致用户完全看不到面板、所有按钮点击穿透至下方首页。

## 根因
- `ConfideToYinUI.open()` 同步执行了 `showOverlayBackdrop(this.backdrop)` 与 `this.root.hidden = false`，却将 `this.root.classList.add('is-visible')` 及焦点设置单独延迟在 `requestAnimationFrame` 回调中（且未校验 `this._open`）。
- 当首页渲染/合成帧在 WebGL / 软件光栅化或慢帧场景下停顿（实测 1.3s–4s+ 无 rAF 回调）时，面板持续处于 `hidden=false` 但无 `.is-visible` 的不可见且穿透态；且若在 rAF 触发前关闭，迟到的 rAF 还会将 `.is-visible` 误加回已关闭的面板。
- 同期核查布局：`.confide-to-yin` 的 `bottom` 为 `max(96px, env(safe-area-inset-bottom, 0px) + 72px)`，原 `max-height: calc(100dvh - 48px)` 在内容增高时有触碰 48px 顶栏的风险。

## 改动（仅 ConfideToYinUI 独立文件）
- `focus-tiger/src/ui/ConfideToYinUI.js`
  - 对齐 `overlayBackdrop.js` 与 `CustomRitualsLibraryPanelUI.js` 的既有实现，在 `open()` 中同步执行 `this.root.getBoundingClientRect?.()` 强制布局刷新后立刻 `this.root.classList.add('is-visible')` 并聚焦首项输入控件，消除 rAF 停顿导致的不可见穿透与关后误复活竞态。
  - 将 `.confide-to-yin` 的 `max-height` 收紧为 `calc(100dvh - max(96px, env(safe-area-inset-bottom, 0px) + 72px) - 56px)`，确保任何内容高度下均避开 48px 顶栏与底部留白。
- 新增单测 `focus-tiger/src/ui/confideToYinThoughtDropVisible.test.js`（3 条回归：rAF 未触发时同步获得 `.is-visible`、关闭后迟到 rAF 不误复活、`max-height` 约束）。
- 未碰任何禁碰文件，未改 `ISSUE_LEDGER.md`。

## 闸门
- `node --test src/ui/confideToYinThoughtDropVisible.test.js src/ui/ConfideToYinUI.consent.test.js src/ui/PaidPanelsBackdropDim.test.js src/ui/textEntryOverlayDismiss.test.js src/ui/homeLayoutV2RightWire.test.js`：22/22 通过。
- `npm run check:z-index` OK；`npm run check:z-index-literals` OK；`npm run check:z-index-tokens` OK。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过。

## 模拟鼠标点击实测（`/?product=1`，端口 4197）
截图目录 `/workspace/verify-wave9a-audit/`（均已 Read 肉眼核图）：
- `fix-1280-confide-open.png`（同意页：`rect=[460,95,820,704]`，`opacity: 1`，`pointer-events: auto`，5 控件全命中自身）
- `fix-1280-confide-main.png`（勾选 3 项同意并点 Agree and continue 进入主倾诉态：`rect=[460,307,820,704]`，4 控件全命中自身）
- `fix-1280-confide-closed.png`（点 Close 干净关闭回首页，`hidden: true`）
- `fix-768-confide-open.png`（同意页：`rect=[204,319,564,928]`，`opacity: 1`，`pointer-events: auto`，5 控件全命中自身）
- `fix-768-confide-closed.png`（点 Not now 干净关闭回首页，`hidden: true`）
- `375×812` 首页回归：0 console error / pageerror。

### 4 维度结论
1. **Bug**：1280×800 与 768×1024 点击右栏 Thought Drop 后面板立刻可见、不再出现缺 `.is-visible` 导致不可见与点击穿透；勾选同意进主界面、Cancel/Close/Not now 关闭均正常，三端全程 0 console/pageerror。
2. **体验**：打开、勾选同意、进入主倾诉输入、关闭的响应干脆利落，磨砂遮罩自然隔离背景误触。
3. **UI 排版**：1280×800（`top=95`、`bottom=704`）与 768×1024（`top=319`、`bottom=928`）均居中完整、无顶栏 48px 或底部遮挡、无左右栏碰撞、无滚动截断。
4. **结论**：**可接受**。模拟测试 ≠ 账本人工验收「已验」，待 Armstrong 人工验收。
