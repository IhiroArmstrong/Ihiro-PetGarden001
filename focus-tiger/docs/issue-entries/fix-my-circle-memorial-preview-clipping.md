---
ledger: My Circle 纪念卡预览底部 Close preview 按钮被面板底边裁切
kind: progress
status: 跟进中
updated: 2026-12-30
---

# fix/my-circle-memorial-preview-clipping

基线：`origin/develop` `67fdc231a2cbb3e584085e1be76f565dc7c6b745`。

## 原始问题

Testie 在 1440×900 宽屏发现，EN `My Circle` 面板展开纪念卡预览（`Preview a keepsake of our quiet time`）后，底部 `Close preview` 按钮被面板底边裁切。

## 根因

- `#focus-circle-panel` 高度限制为 `min(78vh, calc(100dvh - 120px))`（1440×900 下为 702px）。面板本身可滚动，但纪念卡预览位于概览下方。
- 只有成功生成纪念卡内容后才会执行一次 `scrollIntoView({ block: 'nearest' })`。空状态、不可用状态提前返回，打开时的聚焦又使用 `preventScroll: true`，因此 EN 空状态不会滚动。
- 有图片时，滚动发生在图片加载完成之前。图片加载后预览继续增高（原图显示为 280×350），没有再次调整位置，下载、复制和关闭按钮仍在面板可视区下方。

## 修复

- 纪念卡在打开、空状态、不可用、生成完成、图片加载或显示操作反馈时，只滚动 My Circle 面板，使整个预览及底部按钮进入可视区，并在上下保留间距。关闭后的预览不再触发滚动。
- 面板与预览区明确为纵向滚动、隐藏横向溢出；预览区限制最大高度并增加底部留白。
- 预览图最大高度收紧为 `min(240px, 28vh)`，宽高自动，保持原图比例。1440×900 下显示为 192×240。
- 保留原有暖宣纸毛玻璃和共享按钮样式，不新增文案、存储或 `position: fixed`。

## 验证

- Node 24 与 Node 20，默认时区与 `TZ=UTC`：`FocusCirclePanelUI*.test.js` 及英文宗教词、日文文案、玻璃卡片注册、本地存储键守卫测试，4 组均为 44/44 通过。`focusCircleMemorialShareMount*` 没有独立单测文件，相关行为由 `FocusCirclePanelUI.memorialShare.test.js` 覆盖。
- 1440×900 `/?product=1` 浏览器实测 EN/JA 空状态与图片预览：全部按钮完整可见，复制反馈后仍无裁切，无横向溢出，点击关闭按钮可关闭预览。

模拟测试不等于人工验收；未标已验。
