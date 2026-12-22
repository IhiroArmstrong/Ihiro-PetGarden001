---
ledger: U1 P2 宽屏时长选择面板（#focus-duration-picker）被底层首页问候语 / Begin Practice 叠压
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-duration-picker-home-cta-overlap · 时长选择面板打开时隐藏宽屏首页问候语与 Begin Practice

基线：`origin/develop` `4b851ed4a`。一分支一事。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md`。

## 根因

`#focus-duration-picker` 挂在 `#ui-overlay` 内。面板打开时，面板自己的样式只把宽屏/平板 v2 的 `#ui-overlay` 提到 `Z.PANEL`（15），仍低于 `#ft-wide-home-ctas` / `#session-start-dock` 的 z16。于是首页问候语 “Whenever you are ready.” 和 “Begin Practice” 直接画在半透明面板之上（U1 实测截图里问候语横穿面板中部、颜色与面板外一样深），Begin Practice 还可能接走面板下缘的点击。

这是层级压顶，不是毛玻璃 `rgba(255,252,245,.62)` 透底；毛玻璃属于正常设计，本刀不改透明度。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/homeLayoutV2ResponsiveZIndexFix.js` | 照宽屏 Reflection 先例（同一文件中 `body.ft-home-layout-v2:has(#tiger-reflection-moment) #ft-wide-home-ctas …` 规则），追加 `body.ft-home-layout-v2:has(#focus-duration-picker) #ft-wide-home-ctas #ft-home-begin-practice` 与 `… #ft-home-idle-greeting`，设 `visibility: hidden !important; pointer-events: none !important; opacity: 0 !important;`。面板关闭时从 DOM 移除，`:has()` 不再匹配，首页 CTA 自动恢复。不改 z-index 分配、不改毛玻璃、不加遮罩，不动 `FocusDurationPickerUI.js`。 |
| `focus-tiger/src/ui/homeLayoutV2DurationPickerOverlap.test.js` | 新增独立回归单测 3 条：新规则与两个精确选择器及三条声明在位；原 Reflection 规则不回退；面板关闭时移除 DOM、CTA 宿主 id 仍在。 |

未改任何其他源码文件。

## 范围说明

- 只针对宽屏 v2 首页 CTA（`#ft-wide-home-ctas`），与 Reflection 先例一致；窄屏未在本刀范围内。
- 三球在实测截图中位于面板下缘之外，本刀不动。
- 另有一项共享常量问题（`GLASS_BLUR_CSS` 写成无效声明，毛玻璃实际无模糊）会影响所有引用方，不在本刀内，需单独评估。

## 闸门

见本分支交付记录（定向单测 + `npm run check:bundle-prepush`）。
